import { BrowserContext, Locator, Page } from '@playwright/test';
import { BasePage } from '../../core/BasePage';
import { ElementActions } from '../../utils/ElementActions';
import logger from '../../core/Logger';
import { ReservationCancelAvailabilityPage } from '../Availability/ReservationCancelAvailabilityPage';
import { CheckInResult, InHouseCancelAfterRoomTypeChangePage } from '../Availability/InHouseCancelAfterRoomTypeChangePage';

// ──────────────────────────────────────────────────────────────
//  Types
// ──────────────────────────────────────────────────────────────

/** Result of {@link GstReservationPage.createGuest}. */
export interface GstGuestReservation {
  /** Confirmation number from the booking confirmation page (`Guest Details <conf no>`). */
  confirmationNo: string;
  /** Guest last name used for the booking. */
  lastName: string;
  /** Room type actually booked (the booking flow switches to another one when the requested type is full). */
  roomType: string;
  /** AR account picked in Payment Details → Ar Id (its description, e.g. "2HUB PRIVATE LIMITED"). */
  arId: string;
}

export type { CheckInResult };

// ──────────────────────────────────────────────────────────────
//  Page Object – GST Invoice: create the guest and check him in
// ──────────────────────────────────────────────────────────────

/**
 * Guest reservation part of the GST invoice flow: book a one-night, one-room reservation arriving on the business date
 * with an AR account, and check the guest in. Booking and check-in reuse the existing, verified page objects:
 * - booking: `RecreateAvailabilityPage.startBookingUpToGuestDetails` → Ar Id → `clickConfirmAndContinue` →
 *   `handleConfirmationLetterNo` → confirmation page heading `Guest Details <conf no>`;
 * - check-in: {@link InHouseCancelAfterRoomTypeChangePage.checkInGuest} (Guest Management → open → Checkin → `…/DC/<id>` →
 *   Next → Assign Room (first IN/VA room) → Checkin → "Encoder No. is not set…" Yes → "Guest(s) checked in successfully.").
 *
 * Verified live on QC2 / WEBMI, 2026-11-17:
 * - Guest Details (Quick Reservation panel) → Payment Details: Payment Method (Cash), **Ar Id** `#ARID app-smart-dropdown`
 *   (custom dropdown, not ng-select): `.sdd-control` opens `.sdd-panel` with `input.sdd-search__input` and a virtual-scroll
 *   list of `[role="option"]` (~1077 AR accounts, label = description). The pick closes the panel and shows the label in
 *   `.sdd-value`. Saved as `aR_Id` = the AR code (e.g. "2HUB PRIVATE LIMITED" → `2HUBMP`).
 * - Reservation Details shows the same `#ARID` dropdown read-only (`sdd--readonly`) with the description.
 * - The temp room hold on Guest Details is ~3 min ("Availability release after: N seconds"): pick the AR Id and confirm
 *   without delay.
 * - A requested room type that is missing or full makes the booking flow switch to the first room type with availability.
 *   The check-in may then assign a room of another type code (BEAC); this is not an error.
 * - Clicking check-in Next right after the page opens can answer "Please Select atleast 1 guest to checkin." — handled by a
 *   retry in `InHouseCancelAfterRoomTypeChangePage`.
 */
export class GstReservationPage extends BasePage {
  private readonly elementActions: ElementActions;
  /** Booking, Guest Management search and open. */
  readonly reservations: ReservationCancelAvailabilityPage;
  /** Check-in (room assignment + submit). */
  readonly checkIn: InHouseCancelAfterRoomTypeChangePage;

  /* ── Payment Details (Guest Details) / Reservation Details ── */
  private readonly arIdField: Locator;
  private readonly arIdControl: Locator;
  private readonly arIdValue: Locator;
  private readonly arIdPanel: Locator;
  private readonly arIdSearchInput: Locator;
  private readonly arIdOptions: Locator;

  constructor(page: Page, context: BrowserContext) {
    super(page, context);
    this.elementActions = new ElementActions(page);
    this.reservations = new ReservationCancelAvailabilityPage(page, context);
    this.checkIn = new InHouseCancelAfterRoomTypeChangePage(page, context);

    // Ar Id (editable on Guest Details, read-only on Reservation Details)
    this.arIdField = this.page.locator('#ARID:visible').last();
    this.arIdControl = this.arIdField.locator('.sdd-control');
    this.arIdValue = this.arIdField.locator('.sdd-value');
    this.arIdPanel = this.page.locator('.sdd-panel').last();
    this.arIdSearchInput = this.arIdPanel.locator('input.sdd-search__input');
    this.arIdOptions = this.arIdPanel.locator('[role="option"]');
  }

  // ──────────────────────────────────────────────────────────────
  //  Property
  // ──────────────────────────────────────────────────────────────

  /**
   * Code of the property the app has open, read from the footer "Property Id: WEBMI, User Id: …".
   * (`LoginPage.loginWithPropertySelection` returns undefined when it selects by index and can't read the property list.)
   */
  async getOpenPropertyCode(): Promise<string> {
    const footer = this.page.getByText(/Property Id:\s*\S+/).first();
    await footer.waitFor({ state: 'visible', timeout: 60000 });
    const code = ((await footer.textContent()) ?? '').match(/Property Id:\s*([^,\s]+)/)?.[1] ?? '';
    if (!code) throw new Error('Could not read the property code from the footer');
    return code;
  }

  // ──────────────────────────────────────────────────────────────
  //  Ar Id
  // ──────────────────────────────────────────────────────────────

  /**
   * Pick the AR account in Payment Details → Ar Id on Guest Details.
   * @param arName AR account description (or part of it) to search for; omitted → the first account in the list
   * @returns the description shown after the pick
   */
  async selectArId(arName?: string): Promise<string> {
    await this.arIdField.scrollIntoViewIfNeeded();
    await this.elementActions.click(this.arIdControl, 'Ar Id dropdown');
    await this.arIdPanel.waitFor({ state: 'visible', timeout: 15000 });
    if (arName) await this.arIdSearchInput.fill(arName);

    const option = arName ? this.arIdOptions.filter({ hasText: arName }).first() : this.arIdOptions.first();
    await option.waitFor({ state: 'visible', timeout: 15000 });
    await this.elementActions.click(option, `Ar Id option "${arName ?? 'first'}"`);
    await this.arIdPanel.waitFor({ state: 'detached', timeout: 10000 }).catch(() => {});

    const selected = await this.getArId();
    if (!selected || (arName && !selected.includes(arName))) {
      throw new Error(`Ar Id shows "${selected}" after picking "${arName ?? 'the first option'}"`);
    }
    logger.info(`Ar Id selected: ${selected}`);
    return selected;
  }

  /** Ar Id description shown on Guest Details or (read-only) on the open Reservation Details ('' when empty). */
  async getArId(): Promise<string> {
    await this.arIdField.waitFor({ state: 'visible', timeout: 30000 });
    const label = this.arIdValue.locator('.sdd-single__label');
    if (!(await label.count())) return '';
    return ((await label.first().textContent()) ?? '').trim();
  }

  // ──────────────────────────────────────────────────────────────
  //  Reservation
  // ──────────────────────────────────────────────────────────────

  /**
   * Create a new guest reservation (1 room, 1 night from the business date) with an AR account.
   * @param preferredRoomType room type name on the Room Selection page; another type with availability is used when it
   *                          is missing or full
   * @param lastName guest last name (make it unique)
   * @param arName AR account to pick in Payment Details → Ar Id (omitted → the first one)
   */
  async createGuest(preferredRoomType: string, lastName: string, arName?: string): Promise<GstGuestReservation> {
    logger.info(`Creating guest reservation "${lastName}" (preferred room type "${preferredRoomType}", AR "${arName ?? 'first'}")`);
    const booking = this.reservations.availability;
    const { roomType } = await booking.startBookingUpToGuestDetails(preferredRoomType, lastName, 1);
    const arId = await this.selectArId(arName);
    await booking.clickConfirmAndContinue();
    await booking.handleConfirmationLetterNo();
    const confirmationNo = await this.reservations.readConfirmationNumber();
    logger.info(`✅ Guest "${lastName}" booked: reservation ${confirmationNo} (${roomType}, AR ${arId})`);
    return { confirmationNo, lastName, roomType, arId };
  }

  /** Check in reservation `confirmationNo` (arrival = business date): assign an inspected vacant room and check in. */
  async checkInGuest(confirmationNo: string): Promise<CheckInResult> {
    return this.checkIn.checkInGuest(confirmationNo);
  }

  /** Open reservation `confirmationNo` (Guest Management → All statuses → search → Open → `…/SE/<conf no>`). */
  async openReservation(confirmationNo: string): Promise<void> {
    await this.reservations.openReservation(confirmationNo);
  }

  /** Status badge of the single stay on the open reservation (e.g. "IN-HOUSE" / "IH-HOUSE"). */
  async getStayStatus(): Promise<string> {
    return this.checkIn.getStayStatus();
  }
}

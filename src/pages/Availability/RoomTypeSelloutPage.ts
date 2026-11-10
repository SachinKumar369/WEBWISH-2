import { BrowserContext, Locator, Page } from '@playwright/test';
import { BasePage } from '../../core/BasePage';
import logger from '../../core/Logger';
import { ElementActions } from '../../utils/ElementActions';
import { OverbookingAttemptResult, RecreateAvailabilityPage, ZeroAvailabilityAttemptResult } from './RecreateAvailabilityPage';
import { ReservationCancelAvailabilityPage } from './ReservationCancelAvailabilityPage';
import { FutureBookingResult, FutureReservationAvailabilityPage, FutureStay } from './FutureReservationAvailabilityPage';

export type { OverbookingAttemptResult, ZeroAvailabilityAttemptResult };

/** A booking made by {@link RoomTypeSelloutPage.bookRooms}, plus the text of every popup shown after the save. */
export interface BulkBookingResult extends FutureBookingResult {
  popups: string[];
}

// ──────────────────────────────────────────────────────────────
//  Page Object – Sell out a room type, then try to book past the limit
// ──────────────────────────────────────────────────────────────

/**
 * Booking-limit checks on the New Reservation room selection page for a given stay:
 * adding a room of a sold-out room type, and adding one room more than a type has left.
 * Neither attempt confirms a booking. Booking, the availability grid and cancelling are
 * delegated to {@link FutureReservationAvailabilityPage} / {@link ReservationCancelAvailabilityPage}.
 *
 * UI flow and quirks (verified on business-date stays for SU_AVAIL_004/005):
 * - Room selection rows are `table tbody tr`: td 0 holds the room type heading (h4/h5/h6), one td per date
 *   ("Rack Rate N Rooms ₹…"), and the last td the "+ N −" counter.
 * - "+" on a room type with 0 rooms → SweetAlert "Room not available." and the counter stays 0.
 * - "+" past the available count is ignored (counter stays at N), usually without a popup.
 * - Leaving the room selection page without Confirm & Continue creates no reservation.
 */
export class RoomTypeSelloutPage extends BasePage {
  private readonly elementActions: ElementActions;
  /** Stay date entry + booking + availability grid with header days. */
  readonly future: FutureReservationAvailabilityPage;
  /** Open / cancel a reservation. */
  readonly reservations: ReservationCancelAvailabilityPage;
  /** Shared Quick Access availability grid + room selection steps. */
  readonly availability: RecreateAvailabilityPage;

  /* ── Room selection ── */
  private readonly roomSelectionRows: Locator;
  private readonly nextButton: Locator;

  /* ── Booking confirmation ── */
  private readonly confirmationLetterNoButton: Locator;
  private readonly confirmationNoHeading: Locator;

  /* ── SweetAlert ── */
  private readonly swalPopup: Locator;
  private readonly swalMessage: Locator;
  private readonly swalConfirmButton: Locator;

  constructor(page: Page, context: BrowserContext) {
    super(page, context);
    this.elementActions = new ElementActions(page);
    this.future = new FutureReservationAvailabilityPage(page, context);
    this.reservations = this.future.reservations;
    this.availability = this.future.availability;

    // Room selection
    this.roomSelectionRows = this.page.locator('table tbody tr');
    this.nextButton = this.page.getByRole('button', { name: 'Next' });

    // Booking confirmation
    this.confirmationLetterNoButton = this.page.locator('.swal2-popup button').filter({ hasText: /^\s*No\s*$/ }).first();
    this.confirmationNoHeading = this.page.locator('app-guest-confirmation h5').filter({ hasText: /Guest Details\s+\d+/ }).first();

    // SweetAlert
    this.swalPopup = this.page.locator('.swal2-popup');
    this.swalMessage = this.page.locator('.swal2-popup .swal2-html-container');
    this.swalConfirmButton = this.page.locator('.swal2-popup .swal2-confirm');
  }

  // ──────────────────────────────────────────────────────────────
  //  Room selection
  // ──────────────────────────────────────────────────────────────

  /**
   * "N Rooms" shown for `roomType` on the stay's first night (sign-aware, so an overbooked "-1 Rooms" reads −1).
   * Throws when the room type has no row on the room selection page.
   */
  async getFirstNightAvailability(roomType: string): Promise<number> {
    const name = roomType.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const row = this.roomSelectionRows.filter({ has: this.page.locator('h5, h6, h4', { hasText: new RegExp(`^\\s*${name}\\s*$`) }) }).first();
    if ((await row.count()) === 0) {
      throw new Error(`Room type "${roomType}" not found on the room selection page`);
    }
    const firstNight = (await row.locator('td').nth(1).textContent()) ?? '';
    const match = firstNight.match(/(-?\d+)\s*Rooms/i);
    return match ? parseInt(match[1], 10) : 0;
  }

  /** Dismiss a SweetAlert if one is open and return its text (null when none was shown). */
  private async dismissSwalIfVisible(): Promise<string | null> {
    if (!(await this.swalPopup.isVisible({ timeout: 1500 }).catch(() => false))) return null;
    const text = ((await this.swalMessage.textContent()) ?? '').trim();
    await this.elementActions.click(this.swalConfirmButton, 'SweetAlert OK');
    await this.swalPopup.waitFor({ state: 'hidden', timeout: 10000 }).catch(() => {});
    return text;
  }

  /** Leave the room selection page without confirming anything. */
  private async abandonReservation(): Promise<void> {
    await this.dismissSwalIfVisible();
    await this.availability.navigateToGuestManagement();
    logger.info('Left the room selection page without booking');
  }

  // ──────────────────────────────────────────────────────────────
  //  Booking
  // ──────────────────────────────────────────────────────────────

  /**
   * Book `rooms` × `roomType` for `stay` in ONE reservation ("+" clicked `rooms` times) and read the confirmation number.
   * Unlike FutureReservationAvailabilityPage.bookFutureRooms, it doesn't depend on the post-save success alert: on a 99-room
   * booking the reservation was saved and the confirmation panel showed its number, but an error swal
   * "Please Enter Rate Code (236)" appeared instead of the success alert (verified 2026-10-21). Every swal shown after the save
   * is dismissed and returned in `popups` so the caller can report it.
   */
  async bookRooms(roomType: string, lastName: string, rooms: number, stay: FutureStay): Promise<BulkBookingResult> {
    logger.info(`Booking ${rooms} × "${roomType}" for ${stay.arrivalDate} → ${stay.departureDate}, guest "${lastName}"`);
    await this.future.openRoomSelectionForStay(stay);

    const selectionPageAvailability = await this.future.getStayNightAvailability(roomType, stay);
    logger.info(`Room selection "${roomType}" per night: ${selectionPageAvailability.join(', ')}`);
    if (selectionPageAvailability.length !== stay.nights || Math.min(...selectionPageAvailability) < rooms) {
      throw new Error(`"${roomType}" can't take ${rooms} room(s) on every night: ${selectionPageAvailability.join(', ')}`);
    }

    await this.availability.selectRoomsByType(roomType, rooms);
    const selected = await this.availability.getRoomCounterValue(roomType);
    if (selected !== rooms) {
      throw new Error(`Counter for "${roomType}" shows ${selected} after ${rooms} "+" click(s)`);
    }

    await this.availability.clickNextToGuestDetails();
    await this.availability.fillLastName(lastName);
    await this.availability.closeAvailabilityModal();
    await this.availability.clickConfirmAndContinue();

    // Confirmation-letter prompt → No
    await this.swalPopup.waitFor({ state: 'visible', timeout: 120000 });
    await this.elementActions.click(this.confirmationLetterNoButton, 'No (confirmation letter)');

    // The reservation is saved once the confirmation panel shows its number (large bookings take a while)
    await this.confirmationNoHeading.waitFor({ state: 'visible', timeout: 5 * 60 * 1000 });
    const headingText = (await this.confirmationNoHeading.textContent()) ?? '';
    const confirmationNo = headingText.match(/Guest Details\s+(\d+)/)?.[1] ?? '';
    if (!confirmationNo) {
      throw new Error(`Could not read the confirmation number from "${headingText.trim()}"`);
    }

    const popups: string[] = [];
    for (let popup = await this.dismissSwalIfVisible(); popup !== null; popup = await this.dismissSwalIfVisible()) {
      logger.info(`Popup after saving ${confirmationNo}: "${popup}"`);
      popups.push(popup);
    }

    logger.info(`✅ Reservation ${confirmationNo}: ${rooms} × ${roomType}, ${stay.arrivalDate} → ${stay.departureDate}`);
    return { roomType, roomsBooked: rooms, confirmationNo, lastName, stay, selectionPageAvailability, popups };
  }

  // ──────────────────────────────────────────────────────────────
  //  Booking-limit attempts
  // ──────────────────────────────────────────────────────────────

  /**
   * New Reservation for `stay` → click "+" on `roomType`, which must show 0 rooms on the first night →
   * read the popup and the counter → OK → Next, and check whether Guest Details opened.
   * Unlike RecreateAvailabilityPage.runZeroAvailabilityBookingAttempt it never switches to another room type.
   */
  async attemptZeroAvailabilityBooking(roomType: string, stay: FutureStay): Promise<ZeroAvailabilityAttemptResult> {
    logger.info(`Zero-availability attempt: "${roomType}" ${stay.arrivalDate} → ${stay.departureDate}`);
    await this.future.openRoomSelectionForStay(stay);

    const availableOnSelectionPage = await this.getFirstNightAvailability(roomType);
    logger.info(`Room selection "${roomType}" first night: ${availableOnSelectionPage} room(s)`);
    if (availableOnSelectionPage > 0) {
      throw new Error(`"${roomType}" still has ${availableOnSelectionPage} room(s) on ${stay.arrivalDate}; expected 0`);
    }

    await this.availability.attemptAddRoom(roomType);
    const popupText = await this.availability.waitForRoomNotAvailablePopup();
    const counterAfterAttempt = await this.availability.getRoomCounterValue(roomType);
    logger.info(`Counter for "${roomType}" after "+": ${counterAfterAttempt}`);
    await this.availability.dismissRoomNotAvailablePopup();

    logger.info('Clicking Next with no room selected');
    await this.elementActions.click(this.nextButton, 'Next button');
    await this.page.waitForTimeout(3000);
    const guestDetailsVisibleAfterNext = await this.availability.isGuestDetailsVisible();
    logger.info(`Guest Details visible after Next: ${guestDetailsVisibleAfterNext}`);

    await this.abandonReservation();
    return { roomType, availableOnSelectionPage, popupText, counterAfterAttempt, guestDetailsVisibleAfterNext };
  }

  /**
   * New Reservation for `stay` → click "+" N times on `roomType` (N = rooms left on the first night) →
   * click "+" once more → read the counter and any popup. Leaves without booking.
   */
  async attemptOverbooking(roomType: string, stay: FutureStay): Promise<OverbookingAttemptResult> {
    logger.info(`Overbooking attempt: "${roomType}" ${stay.arrivalDate} → ${stay.departureDate}`);
    await this.future.openRoomSelectionForStay(stay);

    const available = await this.getFirstNightAvailability(roomType);
    logger.info(`Room selection "${roomType}" first night: ${available} room(s)`);
    if (available <= 0) {
      throw new Error(`"${roomType}" has no rooms left on ${stay.arrivalDate} (${available})`);
    }

    await this.availability.selectRoomsByType(roomType, available);
    const counterAfterMaxSelection = await this.availability.getRoomCounterValue(roomType);
    logger.info(`Counter after ${available} "+" click(s): ${counterAfterMaxSelection}`);

    await this.availability.attemptAddRoom(roomType);
    await this.page.waitForTimeout(1500);
    const extraClickPopupText = await this.dismissSwalIfVisible();
    logger.info(`Popup on the extra click: ${extraClickPopupText ?? 'none'}`);
    const counterAfterExtraClick = await this.availability.getRoomCounterValue(roomType);
    logger.info(`Counter after the (N+1)th "+" click: ${counterAfterExtraClick}`);

    await this.abandonReservation();
    return { roomType, availableOnSelectionPage: available, counterAfterMaxSelection, counterAfterExtraClick, extraClickPopupText };
  }
}

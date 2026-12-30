import * as fs from 'fs';
import * as path from 'path';
import logger from '../../core/Logger';
import type { GstBillingDetails } from './GstBillingDetailsPage';

/** Charge to post on Cashiering. */
export interface GstChargeData {
  /** Charge code or description to search for in Add Charge; '' → the first regular (non-red) charge tile. */
  code: string;
  amount: number;
  quantity: number;
  reference: string;
  remarks: string;
}

/** GST invoice values for one property. Every value must exist on that property (they differ between properties). */
export interface GstPropertyData {
  /** Preferred room type name on Room Selection ('' → the first type with availability). */
  roomType: string;
  /** AR account (description) picked in Payment Details → Ar Id ('' → the first account). */
  arAccount: string;
  billingDetails: GstBillingDetails;
  charge: GstChargeData;
  /** Cash settlement before check-out (Reference is mandatory). */
  settlement: { reference: string; remarks: string };
  /** Reference of the late-checkout postings box on the check-out page (mandatory). */
  checkout: { reference: string };
  /** Cashiering → Invoice/Credit Voucher: charge line of the invoice to credit in full ('' → the first creditable line). */
  creditVoucher: { chargeCode: string };
  /** Group invoice (tests/GSTInvoice/gst-group-invoice.spec.ts). Billing details come from `billingDetails`. */
  groupInvoice: GstGroupInvoiceData;
}

/** Group invoice values for one property. */
export interface GstGroupInvoiceData {
  /** Room type blocked and picked up with the rooming list (must have availability on the business date). */
  roomType: string;
  rooms: number;
  /** Mandatory New Group dropdowns, by option label (they differ per property). */
  rateCode: string;
  marketSegment: string;
  businessSource: string;
  domicile: string;
  /** Charge posted on the group folio. A Room Charge (RMCH) is posted now, not at night audit. */
  charge: GstChargeData;
}

/** Shape of `test-data/gst-invoice.json`. */
export interface GstInvoiceConfig {
  loginUserIndex: number;
  loginPropertyIndex: number;
  /** Keyed by property code as shown in the app footer ("Property Id: WEBMI"). */
  properties: Record<string, GstPropertyData>;
}

const DATA_FILE = path.join(process.cwd(), 'test-data', 'gst-invoice.json');
let cached: GstInvoiceConfig | null = null;

/**
 * Read `test-data/gst-invoice.json` (cached). `GST_USER_INDEX` / `GST_PROPERTY_INDEX` override the login indexes.
 */
export function getGstInvoiceConfig(): GstInvoiceConfig {
  if (!cached) {
    if (!fs.existsSync(DATA_FILE)) throw new Error(`GST invoice test data not found: ${DATA_FILE}`);
    cached = JSON.parse(fs.readFileSync(DATA_FILE, 'utf-8')) as GstInvoiceConfig;
  }
  const envUser = process.env.GST_USER_INDEX;
  const envProperty = process.env.GST_PROPERTY_INDEX;
  return {
    ...cached,
    loginUserIndex: envUser ? Number(envUser) : cached.loginUserIndex,
    loginPropertyIndex: envProperty ? Number(envProperty) : cached.loginPropertyIndex,
  };
}

/**
 * GST invoice values for `propertyCode` (case-insensitive). Throws, listing the configured codes, when the property has
 * no block in `test-data/gst-invoice.json`.
 */
export function getGstPropertyData(propertyCode: string): GstPropertyData {
  const { properties } = getGstInvoiceConfig();
  const key = Object.keys(properties).find(k => k.toUpperCase() === propertyCode.trim().toUpperCase());
  if (!key) {
    throw new Error(
      `No GST invoice data for property "${propertyCode}" in ${DATA_FILE}. Configured: ${Object.keys(properties).join(', ')}`
    );
  }
  logger.info(`GST invoice data loaded for property ${key}`);
  return properties[key];
}

import { percentOf } from "./money.js";
export const TAX_PERCENT = 8;
// Tax is rounded down, as the tax office asks.
export const taxFor = (taxableCents) => percentOf(taxableCents, TAX_PERCENT);

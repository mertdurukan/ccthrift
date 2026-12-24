import { LedgerError } from "./errors.js";
export function amount(cents) {
  if (!Number.isInteger(cents) || cents <= 0) throw new LedgerError("amount must be a positive number of cents");
  return cents;
}
export function day(date) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(Date.parse(date))) throw new LedgerError(`bad date: ${date}`);
  return date;
}

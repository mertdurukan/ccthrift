import { product } from "./catalog.js";
import { discountFor } from "./discounts.js";
import { taxFor } from "./tax.js";
/** Discounts are rounded to the nearest cent; tax is rounded down. */
export function invoice(lines, code) {
  const items = lines.map(({ id, quantity }) => ({ ...product(id), id, quantity, total: product(id).cents * quantity }));
  const subtotal = items.reduce((sum, item) => sum + item.total, 0);
  const taxable = items.filter((item) => item.taxable).reduce((sum, item) => sum + item.total, 0);
  const discount = discountFor(code, subtotal);
  const tax = taxFor(taxable);
  return { items, subtotal, discount, tax, total: subtotal - discount + tax };
}

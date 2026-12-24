export const products = {
  pen: { name: "Pen", cents: 199, taxable: true },
  book: { name: "Book", cents: 1295, taxable: false },
  lamp: { name: "Lamp", cents: 4550, taxable: true },
  desk: { name: "Desk", cents: 18999, taxable: true },
};
export function product(id) {
  const found = products[id];
  if (!found) throw new Error(`unknown product: ${id}`);
  return found;
}

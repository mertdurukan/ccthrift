import { format } from "./money.js";
export function render(result) {
  const rows = result.items.map((item) => `${item.quantity} x ${item.name}  ${format(item.total)}`);
  return [...rows, `Subtotal ${format(result.subtotal)}`, `Discount ${format(-result.discount)}`,
    `Tax ${format(result.tax)}`, `Total ${format(result.total)}`].join("\n");
}

import { percentOf } from "./money.js";
const codes = {
  SPRING15: { type: "percent", value: 15 },
  VIP7: { type: "percent", value: 7 },
  FIVER: { type: "fixed", value: 500 },
};
export function discountFor(code, subtotal) {
  const rule = codes[code];
  if (!rule) return 0;
  return rule.type === "percent" ? percentOf(subtotal, rule.value) : Math.min(rule.value, subtotal);
}

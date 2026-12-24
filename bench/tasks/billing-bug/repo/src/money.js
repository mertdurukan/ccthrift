// All amounts are integer cents.
export const toCents = (amount) => Math.round(amount * 100);
export const format = (cents) => `${cents < 0 ? "-" : ""}$${(Math.abs(cents) / 100).toFixed(2)}`;
export const percentOf = (cents, percent) => Math.floor((cents * percent) / 100);

const sum = (entries) => entries.reduce((total, entry) => total + entry.cents, 0);
/** Rows for one account in one month ("2026-05"), as [label, cents]. */
export function monthly(ledger, account, month) {
  const entries = ledger.entries.filter((entry) => entry.account === account && entry.date.startsWith(month));
  return [
    ["income", sum(entries.filter((entry) => entry.cents > 0))],
    ["spending", sum(entries.filter((entry) => entry.cents < 0))],
    ["net", sum(entries)],
  ];
}

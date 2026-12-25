// Usage: node bench/report.mjs RUNS.ndjson
// Prints each arm against stock: medians per task, sums over all runs that have a stock partner, and the mean paired cost change with a 95% bootstrap interval.
import { readFileSync } from "node:fs";

const runs = readFileSync(process.argv[2], "utf8").trim().split("\n").map((line) => JSON.parse(line));
const KEYS = ["cost", "tokens", "seconds"];
const sum = (list) => list.reduce((a, b) => a + b, 0);
const mean = (list) => sum(list) / list.length;
const median = (list) => {
  const sorted = list.toSorted((a, b) => a - b);
  const middle = sorted.length >> 1;
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
};
const percent = (ratio) => {
  const value = Math.round(ratio * 100);
  return `${value > 0 ? "+" : value < 0 ? "−" : ""}${Math.abs(value)}%`;
};
const arms = ["stock", ...new Set(runs.map((run) => run.arm).filter((arm) => arm !== "stock"))];

function row(label, arm, chosen, measure, money) {
  const mine = chosen(arm);
  if (!mine.length) return;
  const cells = KEYS.map((key) => (arm === "stock" ? "–" : percent(measure(mine, key) / measure(chosen("stock"), key) - 1)));
  const passed = `${sum(mine.map((run) => run.passed))}/${sum(mine.map((run) => run.of))}`;
  console.log(`| ${label} | ${arm} | ${passed} | ${money(measure(mine, "cost"))} | ${cells.join(" | ")} |`);
}

console.log("| Task | Setup | Passed | Cost | Cost change | Token change | Time change |\n|---|---|---|---|---|---|---|");
for (const task of [...new Set(runs.map((run) => run.task))].sort()) {
  const chosen = (arm) => runs.filter((run) => run.task === task && run.arm === arm);
  for (const arm of arms) row(task, arm, chosen, (list, key) => median(list.map((run) => run[key])), (cost) => `$${cost.toFixed(3)} median`);
}
for (const arm of arms) {
  const both = (run) => runs.some((other) => other.arm === arm && other.task === run.task && other.pair === run.pair) && runs.some((other) => other.arm === "stock" && other.task === run.task && other.pair === run.pair);
  row("**all tasks**", arm, (name) => runs.filter((run) => run.arm === name && both(run)), (list, key) => sum(list.map((run) => run[key])), (cost) => `$${cost.toFixed(2)} sum`);
}

console.log("\n| Setup | Cheaper than stock | Mean paired cost change | 95% interval |\n|---|---|---|---|");
for (const arm of arms.slice(1)) {
  const changes = runs.filter((run) => run.arm === arm).flatMap((run) => {
    const stock = runs.find((other) => other.arm === "stock" && other.task === run.task && other.pair === run.pair);
    return stock ? [run.cost / stock.cost - 1] : [];
  });
  if (!changes.length) continue;
  const draws = Array.from({ length: 10_000 }, () => mean(changes.map(() => changes[Math.floor(Math.random() * changes.length)]))).sort((a, b) => a - b);
  console.log(`| ${arm} | ${changes.filter((change) => change < 0).length}/${changes.length} | ${percent(mean(changes))} | ${percent(draws[250])} to ${percent(draws[9750])} |`);
}

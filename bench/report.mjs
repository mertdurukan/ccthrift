// Usage: node bench/report.mjs RUNS.ndjson
// Prints the README table: each arm's median against stock per task, then the sums over all tasks.
import { readFileSync } from "node:fs";

const runs = readFileSync(process.argv[2], "utf8").trim().split("\n").map((line) => JSON.parse(line));
const KEYS = ["cost", "tokens", "seconds"];
const sum = (list) => list.reduce((a, b) => a + b, 0);
const median = (list) => {
  const sorted = list.toSorted((a, b) => a - b);
  const middle = sorted.length >> 1;
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
};
const change = (now, before) => {
  const percent = Math.round((now / before - 1) * 100);
  return `${percent > 0 ? "+" : percent < 0 ? "−" : ""}${Math.abs(percent)}%`;
};
const arms = ["stock", "keep", "all"].filter((arm) => runs.some((run) => run.arm === arm));

function row(label, arm, chosen, measure, money) {
  const mine = chosen(arm);
  const cells = KEYS.map((key) => (arm === "stock" ? "–" : change(measure(mine, key), measure(chosen("stock"), key))));
  const passed = mine.filter((run) => run.accepted).length;
  console.log(`| ${label} | ${arm} | ${passed}/${mine.length} | ${money(measure(mine, "cost"))} | ${cells.join(" | ")} |`);
}

console.log("| Task | Setup | Passed | Cost | Cost change | Token change | Time change |\n|---|---|---|---|---|---|---|");
for (const task of [...new Set(runs.map((run) => run.task))].sort()) {
  const chosen = (arm) => runs.filter((run) => run.task === task && run.arm === arm);
  for (const arm of arms) row(task, arm, chosen, (list, key) => median(list.map((run) => run[key])), (cost) => `$${cost.toFixed(3)} median`);
}
for (const arm of arms) {
  row("**all tasks**", arm, (name) => runs.filter((run) => run.arm === name), (list, key) => sum(list.map((run) => run[key])), (cost) => `$${cost.toFixed(2)} sum`);
}

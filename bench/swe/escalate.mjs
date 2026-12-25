// Usage: node bench/swe/escalate.mjs [BENCH_DIR]
// Prices "cheap first, rerun only the failures with HalfToken" task by task from separate runs:
//   first attempt  swe-cheap.ndjson
//   rerun          swe-streams.ndjson, HalfToken (slimskills), first round
//   compared with  swe-control.ndjson, one HalfToken run on the day of the first attempts
// The rerun and the comparison are different runs, so the comparison's luck does not leak into the policy.
// The hidden tests decide what failed, so this is the best case: your own tests may let a bad fix through.
// A rerun starts from a clean checkout and pays in full. "slimskills" as first attempt shows what a second attempt alone is worth.
// Rule set before the runs: a cheap start is worth offering if it is cheaper than one HalfToken run (whole interval below zero)
// and does not solve fewer tasks (interval of the difference not below −5 points).
import { readFileSync } from "node:fs";
import { join } from "node:path";

const dir = process.argv[2] ?? join(import.meta.dirname, "..");
const read = (name) => readFileSync(join(dir, name), "utf8").trim().split("\n").map((line) => JSON.parse(line));
const index = (runs) => new Map(runs.map((run) => [run.task, run]));
const control = index(read("swe-control.ndjson"));
const rerun = index(read("swe-streams.ndjson").filter((run) => run.arm === "slimskills" && run.pair === 1));
const cheap = read("swe-cheap.ndjson");
const first = { slimskills: control };
for (const arm of new Set(cheap.map((run) => run.arm))) first[arm] = index(cheap.filter((run) => run.arm === arm));

const sum = (list) => list.reduce((a, b) => a + b, 0);
/** 95% bootstrap interval, resampled by task. */
const interval = (rows, measure) => {
  const draws = Array.from({ length: 10_000 }, () => measure(rows.map(() => rows[Math.floor(Math.random() * rows.length)]))).sort((a, b) => a - b);
  return [draws[250], draws[9750]];
};
const signed = (value, digits = 0) => `${value > 0 ? "+" : value < 0 ? "−" : ""}${Math.abs(value).toFixed(digits)}`;

console.log("| First attempt | Tasks | Alone: cost per task, solved | Reruns | With reruns: cost per task | Against one HalfToken run | 95% interval | Solved, one HalfToken run | Points | 95% interval |\n|---|---|---|---|---|---|---|---|---|---|");
for (const [arm, runs] of Object.entries(first)) {
  const rows = [...runs.values()].filter((run) => control.has(run.task) && rerun.has(run.task)).map((run) => {
    const base = control.get(run.task), again = rerun.get(run.task);
    return { alone: run.cost, ok: run.passed, cost: run.cost + (run.passed ? 0 : again.cost), solved: run.passed || again.passed, base: base.cost, baseSolved: base.passed };
  });
  const total = (list, key) => sum(list.map((row) => row[key]));
  const change = (list) => (total(list, "cost") / total(list, "base") - 1) * 100;
  const points = (list) => ((total(list, "solved") - total(list, "baseSolved")) / list.length) * 100;
  const [a, b] = interval(rows, change), [c, d] = interval(rows, points);
  console.log(`| ${arm} | ${rows.length} | $${(total(rows, "alone") / rows.length).toFixed(3)}, ${total(rows, "ok")} | ${rows.length - total(rows, "ok")} | $${(total(rows, "cost") / rows.length).toFixed(3)} | ${signed(change(rows))}% | ${signed(a)}% to ${signed(b)}% | ${total(rows, "solved")}, ${total(rows, "baseSolved")} | ${signed(points(rows), 1)} | ${signed(c, 1)} to ${signed(d, 1)} |`);
}

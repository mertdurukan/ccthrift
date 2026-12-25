// Usage: node bench/chart.mjs   Draws assets/results-*.svg from the first round of bench/swe-streams.ndjson.
import { readFileSync, writeFileSync } from "node:fs";

const runs = readFileSync(new URL("swe-streams.ndjson", import.meta.url), "utf8").trim().split("\n").map((line) => JSON.parse(line)).filter((run) => run.pair === 1);
const ROWS = [["slimskills", "HalfToken"], ["te", "TokenEconomizer"], ["stock", "Stock Claude Code"]];
const mean = (arm, key) => { const list = runs.filter((run) => run.arm === arm); return list.reduce((sum, run) => sum + run[key], 0) / list.length; };
const PANELS = [["Cost per task", "cost", (value) => `$${value.toFixed(3)}`], ["Tokens per task", "tokens", (value) => `${Math.round(value / 1000)}K`]];
const THEMES = {
  light: { ink: "#191919", soft: "#666666", bar: "#257de0", rest: "#c4c4c4", line: "#e7e7e7" },
  dark: { ink: "#efefef", soft: "#9c9c9c", bar: "#338ced", rest: "#5a5a5a", line: "#303030" },
};
const LEFT = 150, WIDTH = 200, STEP = 34, GAP = 300;

for (const [theme, color] of Object.entries(THEMES)) {
  const text = (x, y, value, fill, more = "") => `<text x="${x}" y="${y}" fill="${fill}" ${more}>${value}</text>`;
  const body = ROWS.map(([arm, label], row) => text(LEFT - 12, 71 + row * STEP, label, row ? color.soft : color.ink, `text-anchor="end"${row ? "" : ' font-weight="600"'}`));
  PANELS.forEach(([title, key, show], panel) => {
    const left = LEFT + panel * GAP, top = Math.max(...ROWS.map(([arm]) => mean(arm, key)));
    body.push(text(left, 36, title, color.ink, 'font-weight="600"'), `<path d="M${left} 50v${ROWS.length * STEP}" stroke="${color.line}"/>`);
    ROWS.forEach(([arm], row) => {
      const width = (mean(arm, key) / top) * WIDTH, y = 57 + row * STEP;
      body.push(`<path d="M${left} ${y}h${(width - 4).toFixed(1)}a4 4 0 0 1 4 4v12a4 4 0 0 1-4 4H${left}z" fill="${row ? color.rest : color.bar}"/>`,
        text((left + width + 8).toFixed(1), y + 14.5, show(mean(arm, key)), row ? color.soft : color.ink, row ? "" : 'font-weight="600"'));
    });
  });
  body.push(text(LEFT, 180, "Mean of 94 SWE-bench tasks (Django, SymPy), claude-sonnet-5-6, list price", color.soft, 'font-size="12"'));
  writeFileSync(new URL(`../assets/results-${theme}.svg`, import.meta.url),
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 720 196" font-family="-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif" font-size="14">\n${body.join("\n")}\n</svg>\n`);
}
console.log(PANELS.map(([title, key, show]) => `${title}: ${ROWS.map(([arm, label]) => `${label} ${show(mean(arm, key))}`).join(", ")}`).join(". "));

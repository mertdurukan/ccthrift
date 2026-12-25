// Usage: node bench/chart.mjs
// Draws the README images from the data in this folder: assets/context-*.svg from context/*.md, assets/savings-*.svg from the runs of the default, and assets/logo.svg.
import { readFileSync, writeFileSync } from "node:fs";

const read = (name) => readFileSync(new URL(name, import.meta.url), "utf8");
const THEMES = {
  light: { ink: "#191919", soft: "#666666", bar: "#257de0", gone: "#c4c4c4", line: "#d9d9d9" },
  dark: { ink: "#efefef", soft: "#9c9c9c", bar: "#338ced", gone: "#4a4a4a", line: "#3a3a3a" },
};
const text = (x, y, value, fill, more = "") => `<text x="${x}" y="${y}" fill="${fill}" ${more}>${value}</text>`;
const BOLD = 'font-weight="600"', END = 'text-anchor="end"';
const save = (name, width, height, body, style = "") => writeFileSync(new URL(`../assets/${name}.svg`, import.meta.url),
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" font-family="-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif" font-size="14">\n${style && `<style>${style}</style>\n`}${body.join("\n")}\n</svg>\n`);

// What a new session loads, from `/context` in an empty folder. One square is 250 tokens.
const PARTS = [["System tools", "Tools"], ["System prompt", "System prompt"], ["Skills", "Skills"], ["Messages", "Messages"]];
const context = (setup) => {
  const file = read(`context/${setup}.md`);
  const number = (value) => (value.endsWith("k") ? parseFloat(value) * 1000 : Number(value));
  return { total: number(file.match(/\*\*Tokens:\*\* (\S+)/)[1]), parts: PARTS.map(([name]) => number(file.match(new RegExp(`\\| ${name} \\| (\\S+) \\|`))[1])) };
};
const before = context("stock"), after = context("halftoken");
const k = (value) => `${(value / 1000).toFixed(1).replace(".0", "")}K`;

// The runs of the default against stock, paired by task and round.
const WORK = [["swe-streams", "94 SWE-bench tasks", "Sonnet 5.6", 1], ["default-small", "Small projects", "Sonnet 5.6"], ["default-session", "One long session", "Sonnet 5.6"], ["swe-opus", "93 SWE-bench tasks", "Opus 5.6"]];
const mean = (list) => list.reduce((a, b) => a + b, 0) / list.length;
function savings([file, label, model, round]) {
  const runs = read(`${file}.ndjson`).trim().split("\n").map((line) => JSON.parse(line)).filter((run) => !round || run.pair === round);
  const changes = runs.filter((run) => run.arm === "slimskills").flatMap((run) => {
    const stock = runs.find((other) => other.arm === "stock" && other.task === run.task && other.pair === run.pair);
    return stock ? [1 - run.cost / stock.cost] : [];
  });
  let seed = 1; // fixed, so the same runs always draw the same image
  const random = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  const draws = Array.from({ length: 10_000 }, () => mean(changes.map(() => changes[Math.floor(random() * changes.length)]))).sort((a, b) => a - b);
  return { label, model, count: changes.length, value: mean(changes), low: draws[250], high: draws[9750] };
}
const results = WORK.map(savings);

for (const [theme, color] of Object.entries(THEMES)) {
  const LEFT = 128, STEP = 13, COLUMNS = 40;
  const body = [
    text(LEFT, 34, `${k(before.total)} tokens`, color.soft, 'font-size="22" text-decoration="line-through"'),
    text(LEFT + 146, 34, `${k(after.total)} tokens`, color.ink, `font-size="22" ${BOLD}`),
    text(LEFT + COLUMNS * STEP - 3, 34, "loaded before you type a word", color.soft, END),
  ];
  let y = 58;
  PARTS.forEach(([, label], part) => {
    const all = Math.round(before.parts[part] / 250), kept = Math.round(after.parts[part] / 250);
    body.push(text(LEFT - 14, y + 10, label, color.ink, END));
    for (let i = 0; i < all; i++) {
      const at = `x="${LEFT + (i % COLUMNS) * STEP}" y="${y + Math.floor(i / COLUMNS) * STEP}" width="10" height="10" rx="2"`;
      if (i >= kept) body.push(`<rect ${at} fill="none" stroke="${color.gone}"/>`);
      body.push(`<rect ${at} fill="${color.bar}"${i < kept ? "" : ` class="cut" style="animation-delay:${(1.2 + (i - kept) * 0.018).toFixed(2)}s"`}/>`);
    }
    body.push(text(LEFT + (all % COLUMNS) * STEP + 8, y + 10 + Math.floor(all / COLUMNS) * STEP, `${k(before.parts[part])} → ${k(after.parts[part])}`, color.soft, 'font-size="12"'));
    y += Math.ceil(all / COLUMNS) * STEP + 10;
  });
  body.push(`<rect x="${LEFT}" y="${y + 6}" width="10" height="10" rx="2" fill="${color.bar}"/>`, text(LEFT + 17, y + 15.5, "still loaded", color.soft, 'font-size="12"'),
    `<rect x="${LEFT + 104}" y="${y + 6}" width="10" height="10" rx="2" fill="none" stroke="${color.gone}"/>`, text(LEFT + 121, y + 15.5, "removed by HalfToken", color.soft, 'font-size="12"'),
    text(LEFT + COLUMNS * STEP - 3, y + 15.5, "1 square = 250 tokens", color.soft, `font-size="12" ${END}`));
  // Plays once. Without animation the removed squares are simply hollow.
  save(`context-${theme}`, 664, y + 28, body, ".cut{opacity:0}@media(prefers-reduced-motion:no-preference){.cut{animation:cut .4s both}}@keyframes cut{from{opacity:1}to{opacity:0}}");

  const START = 178, SCALE = 900, ROW = 46;
  const chart = [`<path d="M${START} 14v${results.length * ROW}" stroke="${color.line}"/>`];
  results.forEach(({ label, model, value, low, high }, row) => {
    const top = 14 + row * ROW + 13, width = value * SCALE, middle = top + 10;
    chart.push(text(START - 14, middle - 2, label, color.ink, `${END} ${BOLD}`), text(START - 14, middle + 14, model, color.soft, `${END} font-size="12"`),
      `<path d="M${START} ${top}h${(width - 4).toFixed(1)}a4 4 0 0 1 4 4v12a4 4 0 0 1-4 4H${START}z" fill="${color.bar}"/>`,
      `<path d="M${(START + low * SCALE).toFixed(1)} ${middle}H${(START + high * SCALE).toFixed(1)}m0-5v10M${(START + low * SCALE).toFixed(1)} ${middle - 5}v10" stroke="${color.ink}" stroke-width="1.5" fill="none"/>`,
      text((START + high * SCALE + 12).toFixed(1), middle + 6, `−${Math.round(value * 100)}%`, color.ink, `font-size="18" ${BOLD}`));
  });
  chart.push(text(START, 14 + results.length * ROW + 24, "Cost against stock Claude Code on the same task. Line: 95% interval.", color.soft, 'font-size="12"'));
  save(`savings-${theme}`, 664, 14 + results.length * ROW + 36, chart);
}

// A coin, half of it gone.
const pixels = [];
for (let column = 0; column < 5; column++) for (let row = 0; row < 10; row++) {
  const x = 52 + column * 9.6, top = 2.5 + row * 9.6;
  if (Math.hypot(x + 3.8 - 50, top + 3.8 - 50) < 46) pixels.push(`<rect x="${x.toFixed(1)}" y="${top.toFixed(1)}" width="7.6" height="7.6" rx="1.6" fill="#338ced" opacity="${[0.75, 0.55, 0.38, 0.24, 0.14][column]}"/>`);
}
writeFileSync(new URL("../assets/logo.svg", import.meta.url), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><path d="M49 2a48 48 0 0 0 0 96z" fill="#338ced"/>${pixels.join("")}</svg>\n`);

console.log(`/context: ${k(before.total)} to ${k(after.total)}`);
for (const { label, model, count, value, low, high } of results) console.log(`${label}, ${model}: −${Math.round(value * 100)}% (−${Math.round(high * 100)}% to −${Math.round(low * 100)}%), ${count} pairs`);

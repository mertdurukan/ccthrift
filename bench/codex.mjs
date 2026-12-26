// Usage: CODEX_HOME=DIR node bench/codex.mjs OUT.ndjson [--arms stock,account,lean,leanmax] [--pairs 2] [--jobs 5] [--model gpt-6.2-sol] [--only ID,ID]
// Does loading less also make Codex cheaper? The ten Django bugs of bench/run.mjs, one `codex exec` session each, judged by the same hidden tests.
// CODEX_HOME must be a clean folder with nothing but your auth.json, so your own config, skills and AGENTS.md stay out. HOME is set to an empty folder for the same reason.
// Rule set before the runs: a setup goes on to the SWE-bench tasks if its whole 95% interval is below stock and it solves no more than one task fewer.
// Cost is list price for gpt-6.2-sol, prompts under the long-context limit. Codex reports no cache writes, so new input counts as plain input.
import { spawn } from "node:child_process";
import { appendFileSync, constants, cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";
import { parseArgs } from "node:util";
import { CACHE, env, judge } from "./django/judge.mjs";

const PRICE = { "gpt-6.2-sol": { input: 2, cached: 0.1, output: 10 } }; // dollars per million tokens, 26 December 2026
const off = (...features) => features.flatMap((name) => ["--disable", name]);
const clean = off("apps", "plugins");
const lean = [...clean, ...off("multi_agent", "goals", "image_generation", "browser_use", "computer_use", "in_app_browser", "tool_suggest", "sleep_tool"),
  "-c", "skills.bundled.enabled=false", "-c", "skills.include_instructions=false"];
const ARMS = {
  stock: clean, // Codex as it ships, without the plugins and apps that a ChatGPT account adds
  account: [], // with the plugins and apps of my own account
  lean,
  leanmax: [...lean, "-c", 'web_search="disabled"', "-c", 'model_verbosity="low"'],
};
const { values, positionals: [out] } = parseArgs({
  allowPositionals: true,
  options: { arms: { type: "string", default: "stock,account,lean,leanmax" }, pairs: { type: "string", default: "2" }, jobs: { type: "string", default: "5" }, model: { type: "string", default: "gpt-6.2-sol" }, only: { type: "string" } },
});
const arms = values.arms.split(",");
if (!out || !process.env.CODEX_HOME || !PRICE[values.model] || arms.some((arm) => !ARMS[arm])) throw new Error("see the usage lines in bench/codex.mjs");
const raw = join(import.meta.dirname, "raw", basename(out, ".ndjson"));
mkdirSync(raw, { recursive: true });
const home = mkdtempSync(join(tmpdir(), "codex-home-"));
const issues = JSON.parse(readFileSync(join(import.meta.dirname, "django/issues.json"), "utf8")).filter((issue) => !values.only || values.only.split(",").includes(issue.id));

function codex(cwd, args, prompt) {
  return new Promise((resolve) => {
    const child = spawn("codex", args, { cwd, env: { ...env(cwd), HOME: home }, timeout: 1_800_000 });
    let stdout = "", stderr = "";
    child.stdout.setEncoding("utf8").on("data", (part) => (stdout += part));
    child.stderr.on("data", (part) => (stderr += part));
    child.on("close", () => resolve({ stdout, stderr }));
    child.stdin.end(prompt);
  });
}

async function attempt({ issue, arm, pair }) {
  const repo = join(realpathSync(mkdtempSync(join(tmpdir(), "cct-"))), "repo");
  cpSync(join(CACHE, "base"), repo, { recursive: true, mode: constants.COPYFILE_FICLONE });
  const prompt = `${issue.report}\n\nFind the cause in this Django checkout, fix it and add a test. Run the tests with \`cd tests && python runtests.py ${issue.labels[0]}\`.`;
  const started = Date.now();
  const { stdout, stderr } = await codex(repo, ["exec", "--json", "--ephemeral", "--skip-git-repo-check", "-s", "workspace-write", "-m", values.model, ...ARMS[arm], "-"], prompt);
  const seconds = (Date.now() - started) / 1000;
  writeFileSync(join(raw, `${issue.id}-${arm}-${pair}.jsonl`), stdout);
  const events = stdout.split("\n").filter((line) => line.startsWith("{")).map((line) => JSON.parse(line));
  const usage = events.findLast((event) => event.type === "turn.completed")?.usage;
  if (!usage) {
    console.error(`${issue.id} ${arm} ${pair}: no answer: ${stderr.slice(-300)} ${events.findLast((event) => /fail|error/.test(event.type))?.error?.message ?? ""}`);
    process.exitCode = 1;
    return;
  }
  const check = await judge(repo, issue);
  const cacheRead = usage.cached_input_tokens, input = usage.input_tokens - cacheRead, output = usage.output_tokens, price = PRICE[values.model];
  const items = events.filter((event) => event.type === "item.completed").map((event) => event.item);
  appendFileSync(out, JSON.stringify({
    suite: "django", task: issue.id, arm, pair, passed: check.accepted ? 1 : 0, of: 1, cost: (input * price.input + cacheRead * price.cached + output * price.output) / 1e6,
    input, output, cacheRead, cacheWrite: usage.cache_write_input_tokens ?? 0, tokens: input + cacheRead + output, seconds,
    calls: Object.fromEntries(Object.entries(Object.groupBy(items, (item) => item.type)).map(([type, list]) => [type, list.length])),
    finalChars: items.findLast((item) => item.type === "agent_message")?.text.length, models: [values.model], failed: check.accepted ? [] : [`${issue.id}: ${check.why}`],
  }) + "\n");
}

const done = new Set((existsSync(out) ? readFileSync(out, "utf8").split("\n").filter(Boolean) : []).map((line) => JSON.parse(line)).map((run) => `${run.task} ${run.arm} ${run.pair}`));
const queue = [];
for (let pair = 1; pair <= Number(values.pairs); pair++) for (const issue of issues) for (let index = 0; index < arms.length; index++) {
  const arm = arms[(index + pair) % arms.length]; // no arm always goes first
  if (!done.has(`${issue.id} ${arm} ${pair}`)) queue.push({ issue, arm, pair });
}
await Promise.all(Array.from({ length: Number(values.jobs) }, async () => { while (queue.length) await attempt(queue.shift()); }));

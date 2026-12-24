// Usage: node bench/run.mjs OUT.ndjson --ponytail DIR [--pairs 10] [--jobs 3] [--model claude-sonnet-5-6] [--arms stock,keep,all]
// Runs every task in a fresh copy with `claude -p`, once per arm, and lets check.mjs (never shown to the model) judge the result.
// Your own settings, plugins and MCP servers are left out of every arm. This spends real usage.
// The copies stay in the system's temporary folder.
import { spawn, spawnSync } from "node:child_process";
import { appendFileSync, cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";
import { parseArgs } from "node:util";
import { apply, METHODS } from "../ccthrift.mjs";

const { values, positionals: [out] } = parseArgs({
  allowPositionals: true,
  options: {
    pairs: { type: "string", default: "10" },
    jobs: { type: "string", default: "3" },
    model: { type: "string", default: "claude-sonnet-5-6" },
    arms: { type: "string", default: "stock,keep,all" },
    ponytail: { type: "string" },
  },
});
const ARMS = {
  stock: [],
  keep: Object.keys(METHODS).filter((name) => !["skills", "subagents"].includes(name)), // --keep skills,subagents
  all: Object.keys(METHODS),
};
const arms = values.arms.split(",");
if (!out || arms.some((arm) => !ARMS[arm])) throw new Error("see the usage line in bench/run.mjs");
if (spawnSync("rtk", ["--version"]).status !== 0) throw new Error("rtk is not on PATH");
if (!existsSync(join(values.ponytail ?? "", ".claude-plugin"))) throw new Error("--ponytail must be a clone of DietrichGebert/ponytail");
const TASKS = join(import.meta.dirname, "tasks");
const raw = join(import.meta.dirname, "raw", basename(out, ".ndjson"));
mkdirSync(raw, { recursive: true });

function claude(cwd, args, prompt) {
  return new Promise((resolve) => {
    const child = spawn("claude", args, { cwd, timeout: 900_000 });
    let text = "";
    let errors = "";
    child.stdout.on("data", (part) => (text += part));
    child.stderr.on("data", (part) => (errors += part));
    child.on("close", () => resolve({ text, errors }));
    child.stdin.end(prompt);
  });
}

async function attempt({ task, arm, pair }) {
  const repo = join(realpathSync(mkdtempSync(join(tmpdir(), "cct-"))), "repo");
  cpSync(join(TASKS, task, "repo"), repo, { recursive: true });
  for (const args of [["init", "-q"], ["add", "."], ["-c", "user.name=b", "-c", "user.email=b@b", "commit", "-qm", "start"]]) {
    spawnSync("git", args, { cwd: repo });
  }
  const settings = {};
  apply(settings, ARMS[arm]);
  const args = ["-p", "--model", values.model, "--output-format", "stream-json", "--verbose", "--setting-sources", "",
    "--strict-mcp-config", "--settings", JSON.stringify(settings), "--allowedTools", "Bash", "Read", "Edit", "Write", "Glob", "Grep"];
  if (ARMS[arm].includes("ponytail")) args.push("--plugin-dir", values.ponytail);
  const started = Date.now();
  const { text, errors } = await claude(repo, args, readFileSync(join(TASKS, task, "prompt.txt"), "utf8"));
  const seconds = (Date.now() - started) / 1000;
  writeFileSync(join(raw, `${task}-${arm}-${pair}.jsonl`), text);
  const events = text.split("\n").filter((line) => line.startsWith("{")).map((line) => JSON.parse(line));
  const result = events.findLast((event) => event.type === "result");
  const start = events.find((event) => event.type === "system" && event.subtype === "init");
  const verdict = spawnSync(process.execPath, [join(TASKS, task, "check.mjs"), repo], { encoding: "utf8", timeout: 30_000 });
  if (!result || result.is_error) {
    console.error(`${task} ${arm} ${pair}: no result: ${errors.slice(0, 300)}${result?.result ?? ""}`);
    process.exitCode = 1;
    return;
  }
  const usage = Object.values(result.modelUsage ?? {});
  const total = (key) => usage.reduce((sum, item) => sum + (item[key] ?? 0), 0);
  const tokens = {
    input: total("inputTokens"), output: total("outputTokens"),
    cacheRead: total("cacheReadInputTokens"), cacheWrite: total("cacheCreationInputTokens"),
  };
  appendFileSync(out, JSON.stringify({
    task, arm, pair, accepted: verdict.status === 0, cost: result.total_cost_usd, ...tokens,
    tokens: Object.values(tokens).reduce((a, b) => a + b), seconds, turns: result.num_turns,
    models: Object.keys(result.modelUsage ?? {}), denials: (result.permission_denials ?? []).map((item) => item.tool_name),
    claude: start?.claude_code_version, tools: start?.tools?.length, plugins: start?.plugins?.map((item) => item.name),
    why: verdict.status === 0 ? undefined : verdict.stderr.split("\n").find((line) => /Error/.test(line)),
  }) + "\n");
}

const lines = existsSync(out) ? readFileSync(out, "utf8").split("\n").filter(Boolean) : [];
const done = new Set(lines.map((line) => JSON.parse(line)).map((run) => `${run.task} ${run.arm} ${run.pair}`));
const queue = [];
for (let pair = 1; pair <= Number(values.pairs); pair++) {
  for (const task of readdirSync(TASKS)) {
    for (let index = 0; index < arms.length; index++) {
      const arm = arms[(index + pair) % arms.length]; // no arm always goes first
      if (!done.has(`${task} ${arm} ${pair}`)) queue.push({ task, arm, pair });
    }
  }
}
await Promise.all(Array.from({ length: Number(values.jobs) }, async () => {
  while (queue.length) await attempt(queue.shift());
}));

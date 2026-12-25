// Usage: node bench/swe/stream.mjs OUT.ndjson --arms stock,slim [--repos django,sympy] [--seeds 1] [--limit 20] [--tasks ID,ID] [--jobs 8] [--shards 1] [--te DIR] [--model claude-sonnet-5-6]
// The way the TokenEconomizer paper measures: SWE-bench issues of one repository, oldest first, each in its own session in the same folder,
// so a tool that learns from earlier sessions can use what it learned. High effort unless the setup says otherwise, no web tools, its own model calls are part of its cost.
// --shards N splits each stream over N folders, for setups that learn nothing between sessions; compare only pass rates there, since every folder starts with a cold cache.
// Run bench/swe/setup.py first. A second call with the same OUT continues each stream where it stopped. This spends real usage.
import { execFile, spawn, spawnSync } from "node:child_process";
import { appendFileSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";
import { parseArgs } from "node:util";
import { ARMS, install } from "../arms.mjs";
import { CACHE } from "../django/judge.mjs";

const { values, positionals: [out] } = parseArgs({
  allowPositionals: true,
  options: {
    arms: { type: "string", default: "stock" }, repos: { type: "string", default: "django,sympy" }, seeds: { type: "string", default: "1" },
    limit: { type: "string", default: "1000" }, tasks: { type: "string" }, jobs: { type: "string", default: "8" }, shards: { type: "string", default: "1" }, te: { type: "string" }, model: { type: "string", default: "claude-sonnet-5-6" },
  },
});
const arms = values.arms.split(",");
if (!out || arms.some((arm) => !ARMS[arm])) throw new Error("see the usage lines in bench/swe/stream.mjs");
if (arms.some((arm) => ARMS[arm].te) && !existsSync(join(values.te ?? "", "plugin/.claude-plugin"))) throw new Error("--te must be a clone of microsoft/TokenEconomizer");
const SHARDS = Number(values.shards);
if (SHARDS > 1 && arms.some((arm) => ARMS[arm].te)) throw new Error("TokenEconomizer learns from session to session, so its stream cannot be split");
const TASKS = JSON.parse(readFileSync(join(CACHE, "swe-tasks.json"), "utf8")).filter((task) => task.good && (!values.tasks || values.tasks.split(",").includes(task.id)));
const STATE = join(CACHE, "streams", basename(out, ".ndjson"));
const raw = join(import.meta.dirname, "../raw", basename(out, ".ndjson"));
mkdirSync(raw, { recursive: true });
const CLAUDE = process.env.CLAUDE_BIN ?? "claude";
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const git = (cwd, ...args) => spawnSync("git", ["-c", "user.name=b", "-c", "user.email=b@b", "-c", "maintenance.auto=false", ...args], { cwd, encoding: "utf8", maxBuffer: 1e9 });
const lines = (file) => (existsSync(file) ? readFileSync(file, "utf8").split("\n").filter(Boolean).map((line) => JSON.parse(line)) : []);

/** Puts the files of `task` into `dir`; .git and Claude's local settings stay. */
function checkout(task, dir) {
  mkdirSync(dir, { recursive: true });
  for (const name of readdirSync(dir)) if (name !== ".git" && name !== ".claude") rmSync(join(dir, name), { recursive: true });
  const tar = spawnSync("git", ["archive", task.base], { cwd: join(CACHE, task.repo), maxBuffer: 1e9 });
  if (spawnSync("tar", ["x", "-C", dir], { input: tar.stdout }).status !== 0) throw new Error(`${task.id}: checkout failed`);
}
const environment = (task, dir) => ({ ...process.env, PATH: `${join(CACHE, task.venv, "bin")}:${process.env.PATH}`, PYTHONPATH: dir, PYTHONWARNINGS: "ignore" });
const prompt = (task, dir) => `You are working in the repository checked out at ${dir}.

Resolve the following issue. Modify the SOURCE code so the described behavior is fixed.

<issue>
${task.problem}
</issue>

Rules:
- Work only inside ${dir}; the repo is already at the right commit and its environment
  is installed (\`python\` on the PATH runs it).
- Do NOT modify test files: the grader resets them and applies its own tests.
- Do not commit; leaving the fix in the working tree is what gets graded.
- When you believe the fix is complete, stop.`;

/** Every fail-to-pass and pass-to-pass test must pass with the model's source and the hidden tests. */
async function judge(task, dir) {
  const clean = realpathSync(mkdtempSync(join(tmpdir(), "swe-judge-")));
  checkout(task, clean);
  const files = [...task.test_patch.matchAll(/^diff --git a\/(\S+)/gm)].map((match) => match[1]);
  const diff = git(dir, "diff", "--binary", "HEAD", "--", ".", ":!.claude", ...files.map((file) => `:!${file}`)).stdout;
  if (diff) spawnSync("patch", ["-p1", "-s", "-f"], { cwd: clean, input: diff });
  if (spawnSync("patch", ["-p1", "-s", "-f"], { cwd: clean, input: task.test_patch }).status !== 0) return { accepted: false, why: "hidden tests do not apply" };
  const tests = files.filter((file) => file.endsWith(".py"));
  const [cwd, args] = task.repo === "django"
    ? [join(clean, "tests"), ["runtests.py", "--parallel=1", "-v2", ...new Set(tests.filter((file) => !file.endsWith("__init__.py")).map((file) => file.slice(6, -3).replaceAll("/", ".")))]]
    : [clean, ["-m", "pytest", "-q", "-rA", "--tb=no", "-p", "no:cacheprovider", "-W", "ignore", ...tests.filter((file) => file.includes("/tests/"))]];
  const text = await new Promise((resolve) => execFile("python", args, { cwd, env: environment(task, clean), timeout: 600_000, maxBuffer: 1e9 }, (_, stdout, stderr) => resolve(stdout + "\n" + stderr)));
  rmSync(clean, { recursive: true });
  const passed = new Set(task.repo === "django"
    ? [...text.matchAll(/^(.*) \.\.\. (?:ok|expected failure|skipped.*)$/gm)].map((match) => match[1])
    : [...text.matchAll(/^PASSED \S+::(\S+)/gm)].map((match) => match[1]));
  const missing = [...task.f2p, ...task.p2p].filter((name) => !passed.has(name));
  return { accepted: !missing.length, why: missing.length ? `${missing.length} tests, first ${missing[0]}` : undefined };
}

function claude(cwd, env, args, text) {
  return new Promise((resolve) => {
    const child = spawn(CLAUDE, args, { cwd, env, timeout: 1_800_000 });
    let stdout = "", stderr = "";
    child.stdout.setEncoding("utf8").on("data", (part) => (stdout += part));
    child.stderr.on("data", (part) => (stderr += part));
    child.on("close", () => resolve({ stdout, stderr }));
    child.stdin.end(text);
  });
}

async function stream({ arm, repo, seed, shard }) {
  const name = `${arm}-${repo}-${seed}${SHARDS > 1 ? `-s${shard}` : ""}`;
  const dir = join(realpathSync(CACHE), "streams", basename(out, ".ndjson"), name, repo);
  const te = ARMS[arm].te && join(STATE, name, "te");
  mkdirSync(dir, { recursive: true });
  if (!existsSync(join(dir, ".git"))) git(dir, "init", "-q");
  install(dir, ARMS[arm].files);
  // A claude on the PATH of the same version, for the model calls that a plugin makes itself.
  const bin = join(STATE, name, "bin");
  mkdirSync(bin, { recursive: true });
  spawnSync("ln", ["-sf", CLAUDE, join(bin, "claude")]);
  const extra = te ? { TOKENECONOMIZER_HOME: te, TE_PYTHON: process.env.TE_PYTHON ?? "/opt/homebrew/bin/python3", ...ARMS[arm].te } : {};
  const done = new Set(lines(out).filter((run) => run.arm === arm && run.repo === repo && run.pair === seed).map((run) => run.task));
  const tasks = TASKS.filter((task) => task.repo === repo).slice(0, Number(values.limit));
  for (const [index, task] of tasks.entries()) {
    if (index % SHARDS !== shard || done.has(task.id)) continue;
    checkout(task, dir);
    git(dir, "add", "-A", "--", ".", ":!.claude");
    git(dir, "commit", "-qm", `snapshot ${index + 1}`, "--allow-empty");
    const env = { ...environment(task, dir), ...extra };
    env.PATH = `${bin}:${env.PATH}`;
    if (te && !existsSync(join(te, "hosts/claude/catalog.json"))) spawnSync(join(values.te, "plugin/scripts/te"), ["--host", "claude", "toolprune", "refresh-catalog"], { cwd: dir, env });
    const args = ["-p", "--model", ARMS[arm].model ?? values.model, "--effort", ARMS[arm].effort ?? "high", "--max-turns", "80", "--output-format", "stream-json", "--verbose", "--setting-sources", ARMS[arm].files ? "project,local" : "local", "--strict-mcp-config",
      "--settings", JSON.stringify(ARMS[arm].settings), "--disallowed-tools", "WebSearch,WebFetch", "--allowedTools", "Bash", "Read", "Edit", "Write", "Glob", "Grep", "Agent", "Task", "Skill"];
    if (te) args.push("--plugin-dir", join(values.te, "plugin"));
    const started = Date.now();
    const before = te ? ledger(te).length : 0;
    const { stdout, stderr } = await claude(dir, env, args, prompt(task, dir));
    const seconds = (Date.now() - started) / 1000;
    writeFileSync(join(raw, `${name}-${task.id}.jsonl`), stdout);
    const events = stdout.split("\n").filter((line) => line.startsWith("{")).map((line) => JSON.parse(line));
    const last = events.findLast((event) => event.type === "result");
    if (!last || (last.is_error && last.subtype !== "error_max_turns")) {
      console.error(`${name} ${task.id}: no answer, stream stopped: ${stderr.slice(0, 300)} ${last?.result ?? ""}`);
      process.exitCode = 1;
      return;
    }
    // The plugin learns after the session, in the background; the next session must not start before that.
    for (let wait = 0; te && wait < 180 && ledger(te).length === before; wait++) await sleep(1000);
    const record = te ? ledger(te).slice(before).at(-1) : undefined;
    const check = await judge(task, dir);
    const usage = Object.values(last.modelUsage ?? {});
    const total = (key) => usage.reduce((sum, item) => sum + (item[key] ?? 0), 0);
    const tokens = { input: total("inputTokens"), output: total("outputTokens"), cacheRead: total("cacheReadInputTokens"), cacheWrite: total("cacheCreationInputTokens") };
    // Its own calls run on Haiku 5.5 and are counted in that model's fresh-input tokens, $0.10 per million.
    const overhead = Object.values(record?.overhead ?? {}).reduce((a, b) => a + b, 0) * 1e-7;
    const calls = events.filter((event) => event.type === "assistant").flatMap((event) => event.message.content).filter((part) => part.type === "tool_use");
    const start = events.find((event) => event.subtype === "init");
    appendFileSync(out, JSON.stringify({
      suite: "swe", task: task.id, repo, order: index + 1, arm, pair: seed, ...(SHARDS > 1 && { shard }), passed: check.accepted ? 1 : 0, of: 1, cost: last.total_cost_usd + overhead, overhead, ...tokens,
      tokens: Object.values(tokens).reduce((a, b) => a + b), seconds, turns: last.num_turns, calls: Object.fromEntries(Object.entries(Object.groupBy(calls, (call) => call.name)).map(([key, list]) => [key, list.length])),
      models: Object.keys(last.modelUsage ?? {}), claude: start?.claude_code_version, tools: start?.tools?.length, denied: record?.untool_applied?.length, facts: record?.injected_chars, failed: check.why,
    }) + "\n");
  }
}
const ledger = (te) => (existsSync(te) ? readdirSync(te, { recursive: true }).filter((file) => basename(file) === "ledger.jsonl").flatMap((file) => lines(join(te, file))) : []);

const queue = Array.from({ length: Number(values.seeds) }, (_, seed) => values.repos.split(",").flatMap((repo) => arms.flatMap((arm) => Array.from({ length: SHARDS }, (_, shard) => ({ arm, repo, seed: seed + 1, shard }))))).flat();
await Promise.all(Array.from({ length: Number(values.jobs) }, async () => { while (queue.length) await stream(queue.shift()); }));

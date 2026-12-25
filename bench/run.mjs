// Usage: node bench/run.mjs OUT.ndjson --suite small|django|session|breaks --arms stock,all --ponytail DIR [--pairs 10] [--jobs 3] [--model claude-sonnet-5-6] [--only ID,ID]
//   small    three small projects (bench/tasks), one session each
//   django   real bugs in Django, one session each (run bench/django/setup.mjs first)
//   session  the ten Django bugs one after another in a single session
//   breaks   the first four Django bugs in a single session, with a six-minute break before each next one
// The model never sees the checks that judge it. Your own settings, plugins and MCP servers are left out of every arm.
// This spends real usage. A second call with the same OUT continues where it stopped. The copies stay in the temporary folder.
// CLAUDE_BIN picks another claude binary.
import { spawn, spawnSync } from "node:child_process";
import { appendFileSync, constants, cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { basename, join } from "node:path";
import { parseArgs } from "node:util";
import { ARMS, install } from "./arms.mjs";
import { REPORTS } from "./django/reports.mjs";
import { CACHE, env as djangoEnv, judge } from "./django/judge.mjs";

const { values, positionals: [out] } = parseArgs({
  allowPositionals: true,
  options: {
    suite: { type: "string", default: "small" },
    pairs: { type: "string", default: "10" },
    jobs: { type: "string", default: "3" },
    model: { type: "string", default: "claude-sonnet-5-6" },
    arms: { type: "string", default: "stock,all" },
    only: { type: "string" },
    ponytail: { type: "string" },
  },
});
const arms = values.arms.split(",");
if (!out || arms.some((arm) => !ARMS[arm])) throw new Error("see the usage lines in bench/run.mjs");
if (arms.some((arm) => ARMS[arm].settings.hooks) && spawnSync("rtk", ["--version"]).status !== 0) throw new Error("rtk is not on PATH");
if (arms.some((arm) => ARMS[arm].ponytail) && !existsSync(join(values.ponytail ?? "", ".claude-plugin"))) {
  throw new Error("--ponytail must be a clone of DietrichGebert/ponytail");
}
const TASKS = join(import.meta.dirname, "tasks");
const raw = join(import.meta.dirname, "raw", basename(out, ".ndjson"));
mkdirSync(raw, { recursive: true });

const issues = JSON.parse(readFileSync(join(import.meta.dirname, "django/issues.json"), "utf8"));
const ask = (issue, arm) => {
  const other = REPORTS[arm.language];
  const text = other ? other.ask(other[issue.id], issue.labels[0]) : english(issue);
  return arm.suffix ? `${text}\n\n${arm.suffix}` : text;
};
const english = (issue) => `${issue.report}\n\nFind the cause in this Django checkout, fix it and add a test. Run the tests with \`cd tests && python runtests.py ${issue.labels[0]}\`.`;
const django = (id, list) => ({ id, from: join(CACHE, "base"), env: djangoEnv, prompts: (arm) => list.map((issue) => ask(issue, arm)),
  judge: (repo) => Promise.all(list.map(async (issue) => ({ id: issue.id, ...(await judge(repo, issue)) }))) });
const small = (id) => ({
  id, from: join(TASKS, id, "repo"), env: () => process.env, prompts: () => [readFileSync(join(TASKS, id, "prompt.txt"), "utf8")],
  judge: async (repo) => {
    const verdict = spawnSync(process.execPath, [join(TASKS, id, "check.mjs"), repo], { encoding: "utf8", timeout: 30_000 });
    return [{ id, accepted: verdict.status === 0, why: verdict.status === 0 ? undefined : verdict.stderr.split("\n").find((line) => /Error/.test(line)) }];
  },
});
const suites = {
  small: () => readdirSync(TASKS).map(small),
  django: () => issues.map((issue) => django(issue.id, [issue])),
  session: () => [django("session", issues)],
  breaks: () => [{ ...django("breaks", issues.slice(0, 4)), pause: 360_000 }],
};
const tasks = suites[values.suite]().filter((task) => !values.only || values.only.split(",").includes(task.id));

/** One session; the next prompt goes in when the previous one is answered. */
function claude(cwd, env, args, prompts, pause = 0) {
  return new Promise((resolve) => {
    const child = spawn(process.env.CLAUDE_BIN ?? "claude", args, { cwd, env, timeout: 3_600_000 });
    const events = [];
    const waiting = [...prompts];
    let rest = "";
    let errors = "";
    const next = () => {
      if (!waiting.length) return child.stdin.end();
      child.stdin.write(JSON.stringify({ type: "user", message: { role: "user", content: waiting.shift() } }) + "\n");
    };
    child.stdout.setEncoding("utf8").on("data", (part) => {
      const lines = (rest + part).split("\n");
      rest = lines.pop();
      for (const line of lines.filter((text) => text.startsWith("{"))) {
        const event = JSON.parse(line);
        events.push(event);
        if (event.type === "result") setTimeout(next, waiting.length ? pause : 0);
      }
    });
    child.stderr.on("data", (part) => (errors += part));
    child.on("close", () => resolve({ events, errors }));
    next();
  });
}

async function attempt({ task, arm, pair }) {
  const repo = join(realpathSync(mkdtempSync(join(tmpdir(), "cct-"))), "repo");
  cpSync(task.from, repo, { recursive: true, mode: constants.COPYFILE_FICLONE });
  if (!existsSync(join(repo, ".git"))) {
    for (const args of [["init", "-q"], ["add", "."], ["-c", "maintenance.auto=false", "-c", "user.name=b", "-c", "user.email=b@b", "commit", "-qm", "start"]]) {
      spawnSync("git", args, { cwd: repo });
    }
  }
  install(repo, ARMS[arm].files);
  const prompts = task.prompts(ARMS[arm]);
  const args = ["-p", "--model", values.model, "--input-format", "stream-json", "--output-format", "stream-json", "--verbose",
    "--setting-sources", ARMS[arm].files ? "project" : "", "--strict-mcp-config", "--settings", JSON.stringify(ARMS[arm].settings),
    "--allowedTools", "Bash", "Read", "Edit", "Write", "Glob", "Grep", "Agent", "Task", "Skill"];
  if (ARMS[arm].ponytail) args.push("--plugin-dir", values.ponytail);
  const started = Date.now();
  const { events, errors } = await claude(repo, task.env(repo), args, prompts, task.pause);
  const seconds = (Date.now() - started) / 1000;
  // Claude Code keeps a session folder per working directory; this one is used once, and its events are in `raw`.
  rmSync(join(process.env.CLAUDE_CONFIG_DIR ?? join(homedir(), ".claude"), "projects", repo.replace(/[^A-Za-z0-9]/g, "-")), { recursive: true, force: true });
  writeFileSync(join(raw, `${task.id}-${arm}-${pair}.jsonl`), events.map((event) => JSON.stringify(event)).join("\n"));
  const results = events.filter((event) => event.type === "result");
  const last = results.at(-1);
  if (results.length < prompts.length || results.some((result) => result.is_error)) {
    console.error(`${task.id} ${arm} ${pair}: ${results.length}/${prompts.length} answers: ${errors.slice(0, 300)} ${last?.result ?? ""}`);
    process.exitCode = 1;
    return;
  }
  const checks = await task.judge(repo);
  const usage = Object.values(last.modelUsage ?? {});
  const total = (key) => usage.reduce((sum, item) => sum + (item[key] ?? 0), 0);
  const tokens = {
    input: total("inputTokens"), output: total("outputTokens"),
    cacheRead: total("cacheReadInputTokens"), cacheWrite: total("cacheCreationInputTokens"),
  };
  const calls = events.filter((event) => event.type === "assistant").flatMap((event) => event.message.content).filter((part) => part.type === "tool_use");
  const texts = events.filter((event) => event.type === "assistant").flatMap((event) => event.message.content).filter((part) => part.type === "text");
  const start = events.find((event) => event.type === "system" && event.subtype === "init");
  appendFileSync(out, JSON.stringify({
    suite: values.suite, task: task.id, arm, pair, passed: checks.filter((check) => check.accepted).length, of: checks.length,
    cost: last.total_cost_usd, ...tokens, tokens: Object.values(tokens).reduce((a, b) => a + b), seconds,
    turns: results.reduce((sum, result) => sum + result.num_turns, 0), costs: results.map((result) => result.total_cost_usd),
    calls: Object.fromEntries(Object.entries(Object.groupBy(calls, (call) => call.name)).map(([name, list]) => [name, list.length])),
    finalChars: texts.at(-1)?.text.length, interimChars: texts.slice(0, -1).reduce((sum, part) => sum + part.text.length, 0),
    compactions: events.filter((event) => event.subtype === "compact_boundary").length,
    models: Object.keys(last.modelUsage ?? {}), claude: start?.claude_code_version, tools: start?.tools?.length,
    failed: checks.filter((check) => !check.accepted).map((check) => `${check.id}: ${check.why}`),
  }) + "\n");
}

const lines = existsSync(out) ? readFileSync(out, "utf8").split("\n").filter(Boolean) : [];
const done = new Set(lines.map((line) => JSON.parse(line)).map((run) => `${run.task} ${run.arm} ${run.pair}`));
const queue = [];
for (let pair = 1; pair <= Number(values.pairs); pair++) {
  for (const task of tasks) {
    for (let index = 0; index < arms.length; index++) {
      const arm = arms[(index + pair) % arms.length]; // no arm always goes first
      if (!done.has(`${task.id} ${arm} ${pair}`)) queue.push({ task, arm, pair });
    }
  }
}
await Promise.all(Array.from({ length: Number(values.jobs) }, async () => {
  while (queue.length) await attempt(queue.shift());
}));

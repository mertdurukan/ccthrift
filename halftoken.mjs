#!/usr/bin/env node
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, realpathSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const RTK_HOOK = { matcher: "Bash", hooks: [{ type: "command", command: "rtk hook claude" }] };
const PLUGIN = "ponytail@ponytail";
// Tools a coding session rarely calls; their descriptions are still sent with every request.
const RARE = ["Artifact", "ArtifactComments", "ArtifactData", "CronCreate", "CronDelete", "CronList", "EnterWorktree", "ExitWorktree", "ListAgents", "McpTaskCheck", "Monitor",
  "NotebookEdit", "PushNotification", "RemoteTrigger", "ReportFindings", "SavePlugin", "ScheduleWakeup", "SendMessage", "TaskStop", "Workflow"];

/** `extra` methods are applied only when named with --with. */
export const METHODS = {
  concise: { set: { outputStyle: "Concise" }, cost: "shorter answers" },
  raretools: { deny: RARE, cost: "no artifacts, scheduled tasks, /loop, worktree switching, workflows, notebook edits, background monitors, stopping background tasks, or messages to running subagents" },
  bundledskills: { env: { CLAUDE_CODE_DISABLE_BUNDLED_SKILLS: "1" }, cost: "most built-in skills are gone, such as /code-review, /simplify and /loop; your own skills stay" },
  cache5m: { extra: true, env: { CLAUDE_CODE_PROMPT_CACHE_TTL: "5m" }, cost: "cheaper only while you work without breaks: each message after a break of more than 5 minutes costs more" },
  memory: { extra: true, env: { CLAUDE_CODE_DISABLE_AUTO_MEMORY: "1" }, cost: "auto memory is not loaded or written; CLAUDE.md still is" },
  skills: { extra: true, deny: ["Skill"], cost: "Claude no longer starts skills by itself; typing /skill-name still works" },
  subagents: { extra: true, deny: ["Agent", "Task"], cost: "Claude no longer starts subagents" },
  suggestions: { extra: true, env: { CLAUDE_CODE_ENABLE_PROMPT_SUGGESTION: "false" }, cost: "no grayed-out next-prompt suggestions" },
  rtk: { extra: true, hook: RTK_HOOK, cost: "shell output reaches Claude compressed", needs: "rtk (https://github.com/rtk-ai/rtk)" },
  ponytail: { extra: true, plugin: PLUGIN, cost: "third-party plugin that makes Claude write less code", needs: "the claude command" },
};

/** Adds the methods to `settings` in place; returns only what was not there before, which is all `undo` removes. */
export function apply(settings, names) {
  const added = { deny: [], env: {}, set: {}, hook: false };
  for (const name of names) {
    const { deny = [], env = {}, set = {}, hook } = METHODS[name];
    for (const tool of deny) {
      const list = ((settings.permissions ??= {}).deny ??= []);
      if (!list.includes(tool)) added.deny.push(tool), list.push(tool);
    }
    for (const [key, value] of Object.entries(env)) {
      if (settings.env?.[key] === value) continue;
      added.env[key] = settings.env?.[key] ?? null;
      (settings.env ??= {})[key] = value;
    }
    for (const [key, value] of Object.entries(set)) {
      if (settings[key] === value) continue;
      added.set[key] = settings[key] ?? null;
      settings[key] = value;
    }
    if (hook && !JSON.stringify(settings.hooks?.PreToolUse ?? []).includes("rtk hook claude")) {
      ((settings.hooks ??= {}).PreToolUse ??= []).push(hook);
      added.hook = true;
    }
  }
  return added;
}

/** Takes back what `apply` added; a value the user has changed since then stays. */
export function revert(settings, added) {
  const ours = (field) => Object.assign({}, ...Object.values(METHODS).map((method) => method[field]));
  const drop = (object, key) => { if (object?.[key] && !Object.keys(object[key]).length) delete object[key]; };
  if (settings.permissions?.deny) {
    settings.permissions.deny = settings.permissions.deny.filter((tool) => !added.deny.includes(tool));
    if (added.deny.length) drop(settings.permissions, "deny"), drop(settings, "permissions");
  }
  for (const [key, before] of Object.entries(added.env)) {
    if (settings.env?.[key] !== ours("env")[key]) continue;
    if (before === null) delete settings.env[key];
    else settings.env[key] = before;
    drop(settings, "env");
  }
  for (const [key, before] of Object.entries(added.set)) {
    if (settings[key] !== ours("set")[key]) continue;
    if (before === null) delete settings[key];
    else settings[key] = before;
  }
  if (added.hook && settings.hooks?.PreToolUse) {
    const ours = JSON.stringify(RTK_HOOK);
    settings.hooks.PreToolUse = settings.hooks.PreToolUse.filter((group) => JSON.stringify(group) !== ours);
    drop(settings.hooks, "PreToolUse"), drop(settings, "hooks");
  }
}

const has = (command) => spawnSync(command, ["--version"], { shell: process.platform === "win32" }).status === 0;
const claude = (...args) => spawnSync("claude", ["plugin", ...args], { encoding: "utf8", shell: process.platform === "win32" });

function main(argv) {
  const dir = process.env.CLAUDE_CONFIG_DIR ?? join(homedir(), ".claude");
  const file = join(dir, "settings.json");
  const old = join(dir, "ccthrift.json"); // the name until 0.3.0; its changes can still be undone
  const record = existsSync(old) ? old : join(dir, "halftoken.json");
  const load = () => {
    if (!existsSync(file)) return {};
    try { return JSON.parse(readFileSync(file, "utf8")); }
    catch (error) { throw new Error(`${file} is not valid JSON, nothing was changed: ${error.message}`); }
  };
  const save = (settings) => {
    mkdirSync(dir, { recursive: true });
    const target = existsSync(file) ? realpathSync(file) : file; // settings.json is often a dotfiles symlink
    writeFileSync(`${target}.halftoken-tmp`, JSON.stringify(settings, null, 2) + "\n", { mode: 0o600 });
    renameSync(`${target}.halftoken-tmp`, target);
  };

  const [command = "apply", ...rest] = argv[0]?.startsWith("--") ? ["apply", ...argv] : argv;
  if (command === "undo") {
    if (!existsSync(record)) return console.log("Nothing to undo.");
    const added = JSON.parse(readFileSync(record, "utf8"));
    const settings = load();
    revert(settings, added);
    save(settings);
    if (added.plugin && claude("uninstall", PLUGIN).status !== 0) {
      throw new Error(`Settings are restored, but the plugin is still there. Run: claude plugin uninstall ${PLUGIN}`);
    }
    if (added.marketplace) claude("marketplace", "remove", "ponytail");
    rmSync(record);
    return console.log("Undone. Restart Claude Code.");
  }

  const usage = `Usage: halftoken [apply] [--keep NAME,NAME] [--with NAME,NAME] | halftoken undo\nNames: ${Object.keys(METHODS).join(", ")}`;
  const picked = { "--keep": [], "--with": [] };
  if (command !== "apply" || rest.length % 2) throw new Error(usage);
  for (let i = 0; i < rest.length; i += 2) {
    const names = rest[i + 1].split(",");
    if (!picked[rest[i]] || names.some((name) => !METHODS[name])) throw new Error(usage);
    picked[rest[i]].push(...names);
  }
  if (existsSync(record)) throw new Error("Already applied. Run `halftoken undo` first to change the choice.");

  const settings = load();
  const missing = { rtk: !has("rtk"), ponytail: !has("claude") };
  const chosen = Object.keys(METHODS).filter((name) => (!METHODS[name].extra || picked["--with"].includes(name)) && !picked["--keep"].includes(name));
  const names = chosen.filter((name) => !missing[name]);
  const added = apply(settings, names);
  const write = () => writeFileSync(record, JSON.stringify(added, null, 2) + "\n");
  mkdirSync(dir, { recursive: true });
  write(); // before settings.json, so an interrupted run can still be undone
  save(settings);
  if (names.includes("ponytail") && !settings.enabledPlugins?.[PLUGIN]) {
    if (!settings.extraKnownMarketplaces?.ponytail && claude("marketplace", "add", "DietrichGebert/ponytail").status === 0) added.marketplace = true, write();
    const installed = claude("install", PLUGIN);
    if (installed.status === 0) added.plugin = true, write();
    else missing.ponytail = true, console.error(`ponytail was not installed: ${(installed.stderr || installed.stdout).trim()}`);
  }

  for (const name of chosen) {
    console.log(missing[name] ? `skipped  ${name}: needs ${METHODS[name].needs}` : `applied  ${name}: ${METHODS[name].cost}`);
  }
  console.log(`\nChanged ${file}. Restart Claude Code. To go back: npx --allow-git=all github:mertdurukan/halftoken undo`);
}

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try { main(process.argv.slice(2)); }
  catch (error) { console.error(error.message); process.exitCode = 1; }
}

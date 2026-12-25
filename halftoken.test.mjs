import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { chmodSync, existsSync, mkdtempSync, readFileSync, renameSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const CLI = fileURLToPath(new URL("halftoken.mjs", import.meta.url));

function setup(settings, commands = ["rtk", "claude"]) {
  const dir = mkdtempSync(join(tmpdir(), "halftoken-"));
  for (const name of commands) {
    writeFileSync(join(dir, name), `#!/bin/sh\necho "${name} $*" >> "${dir}/calls"\n`);
    chmodSync(join(dir, name), 0o755);
  }
  const file = join(dir, "settings.json");
  if (settings !== undefined) writeFileSync(file, typeof settings === "string" ? settings : JSON.stringify(settings));
  const run = (...args) => spawnSync(process.execPath, [CLI, ...args], {
    encoding: "utf8", env: { CLAUDE_CONFIG_DIR: dir, PATH: `${dir}:/usr/bin:/bin`, HOME: dir },
  });
  return { dir, file, run, read: () => JSON.parse(readFileSync(file, "utf8")) };
}

const EVERYTHING = ["--with", "cache5m,memory,skills,subagents,suggestions,rtk,ponytail"];

const MINE = {
  model: "opus",
  outputStyle: "Explanatory",
  permissions: { deny: ["Agent", "WebFetch"], allow: ["Bash(ls)"] },
  env: { CLAUDE_CODE_DISABLE_AUTO_MEMORY: "0", FOO: "1" },
  hooks: { PreToolUse: [{ matcher: "Edit", hooks: [{ type: "command", command: "mine" }] }] },
};

test("apply then undo gives back the user's own settings", () => {
  const { run, read, dir } = setup(MINE);
  assert.equal(run(...EVERYTHING).status, 0);
  const now = read();
  assert.equal(now.outputStyle, "Concise");
  assert.equal(now.env.CLAUDE_CODE_PROMPT_CACHE_TTL, "5m");
  assert.deepEqual(now.permissions.deny.slice(0, 3), ["Agent", "WebFetch", "Artifact"]);
  assert.deepEqual(now.permissions.deny.slice(-2), ["Skill", "Task"]);
  assert.equal(now.env.CLAUDE_CODE_DISABLE_BUNDLED_SKILLS, "1");
  assert.equal(now.env.CLAUDE_CODE_DISABLE_AUTO_MEMORY, "1");
  assert.equal(now.hooks.PreToolUse.length, 2);
  assert.match(readFileSync(join(dir, "calls"), "utf8"), /plugin install ponytail@ponytail/);
  assert.equal(run("undo").status, 0);
  assert.deepEqual(read(), MINE);
  assert.match(readFileSync(join(dir, "calls"), "utf8"), /plugin uninstall ponytail@ponytail[^]*marketplace remove ponytail/);
});

test("undo takes back what the tool applied under its old name", () => {
  const { run, read, dir } = setup({});
  run();
  renameSync(join(dir, "halftoken.json"), join(dir, "ccthrift.json"));
  assert.equal(run().status, 1);
  assert.equal(run("undo").status, 0);
  assert.deepEqual(read(), {});
});

test("undo keeps what the user changed in between", () => {
  const { run, read, file } = setup({});
  run();
  writeFileSync(file, JSON.stringify({ ...read(), model: "sonnet" }));
  run("undo");
  assert.deepEqual(read(), { model: "sonnet" });
  run("--with", "cache5m");
  const now = read();
  writeFileSync(file, JSON.stringify({ ...now, outputStyle: "Explanatory", env: { ...now.env, CLAUDE_CODE_PROMPT_CACHE_TTL: "1h" } }));
  run("undo");
  assert.deepEqual(read(), { model: "sonnet", outputStyle: "Explanatory", env: { CLAUDE_CODE_PROMPT_CACHE_TTL: "1h" } });
});

test("a plugin and hook the user already had are neither added nor removed", () => {
  const own = {
    enabledPlugins: { "ponytail@ponytail": true },
    hooks: { PreToolUse: [{ matcher: "Bash", hooks: [{ type: "command", command: "rtk hook claude" }] }] },
  };
  const { run, read, dir } = setup(own);
  run(...EVERYTHING);
  assert.equal(read().hooks.PreToolUse.length, 1);
  run("undo");
  assert.deepEqual(read(), own);
  assert.doesNotMatch(readFileSync(join(dir, "calls"), "utf8"), /install/);
});

test("the default is the proven settings only", () => {
  const { run, read, dir } = setup({});
  run();
  const { permissions, ...rest } = read();
  assert.deepEqual(rest, { outputStyle: "Concise", env: { CLAUDE_CODE_DISABLE_BUNDLED_SKILLS: "1" } });
  assert.equal(permissions.deny.length, 20);
  for (const tool of ["Agent", "Task", "Skill", "WebSearch", "WebFetch", "Bash"]) assert.ok(!permissions.deny.includes(tool));
  assert.equal(existsSync(join(dir, "calls")) && /install/.test(readFileSync(join(dir, "calls"), "utf8")), false);
});

test("the README shows exactly what the default adds", () => {
  const { run, read } = setup({});
  run();
  const readme = readFileSync(new URL("README.md", import.meta.url), "utf8");
  assert.deepEqual(JSON.parse(readme.match(/```json\n([^]*?)```/)[1]), read());
});

test("--keep leaves the named methods alone, missing tools are skipped", () => {
  const { run, read } = setup(undefined, []);
  const { stdout } = run("--keep", "concise,raretools,bundledskills", "--with", "memory,rtk,ponytail");
  assert.match(stdout, /skipped {2}rtk/);
  assert.match(stdout, /skipped {2}ponytail/);
  assert.deepEqual(Object.keys(read()), ["env"]);
});

test("a repeated option adds up", () => {
  const { run, read } = setup({});
  run("--keep", "concise", "--keep", "raretools,bundledskills", "--with", "memory", "--with", "cache5m");
  assert.deepEqual(read(), { env: { CLAUDE_CODE_PROMPT_CACHE_TTL: "5m", CLAUDE_CODE_DISABLE_AUTO_MEMORY: "1" } });
});

test("invalid JSON, a second apply and a typo change nothing", () => {
  const broken = setup("{ nope");
  assert.equal(broken.run().status, 1);
  assert.equal(readFileSync(broken.file, "utf8"), "{ nope");
  assert.equal(existsSync(join(broken.dir, "halftoken.json")), false);
  const twice = setup({});
  twice.run();
  const before = readFileSync(twice.file, "utf8");
  assert.equal(twice.run().status, 1);
  assert.equal(readFileSync(twice.file, "utf8"), before);
  const typo = setup({});
  for (const args of [["--keep", "memry"], ["--with"], ["--wiht", "rtk"]]) assert.match(typo.run(...args).stderr, /Usage/);
  assert.deepEqual(typo.read(), {});
});

test("runs through the symlink npx makes", () => {
  const { dir, file } = setup({});
  symlinkSync(CLI, join(dir, "link"));
  const env = { CLAUDE_CONFIG_DIR: dir, PATH: `${dir}:${dirname(process.execPath)}`, HOME: dir };
  assert.equal(spawnSync(process.execPath, [join(dir, "link")], { env }).status, 0);
  assert.match(readFileSync(file, "utf8"), /Concise/);
});

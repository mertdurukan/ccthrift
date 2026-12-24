import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { chmodSync, existsSync, mkdtempSync, readFileSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const CLI = fileURLToPath(new URL("ccthrift.mjs", import.meta.url));

function setup(settings, commands = ["rtk", "claude"]) {
  const dir = mkdtempSync(join(tmpdir(), "ccthrift-"));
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

const MINE = {
  model: "opus",
  permissions: { deny: ["Agent", "WebFetch"], allow: ["Bash(ls)"] },
  env: { CLAUDE_CODE_DISABLE_AUTO_MEMORY: "0", FOO: "1" },
  hooks: { PreToolUse: [{ matcher: "Edit", hooks: [{ type: "command", command: "mine" }] }] },
};

test("apply then undo gives back the user's own settings", () => {
  const { run, read, dir } = setup(MINE);
  assert.equal(run().status, 0);
  const now = read();
  assert.deepEqual(now.permissions.deny, ["Agent", "WebFetch", "Skill", "Task"]);
  assert.equal(now.env.CLAUDE_CODE_DISABLE_AUTO_MEMORY, "1");
  assert.equal(now.hooks.PreToolUse.length, 2);
  assert.match(readFileSync(join(dir, "calls"), "utf8"), /plugin install ponytail@ponytail/);
  assert.equal(run("undo").status, 0);
  assert.deepEqual(read(), MINE);
  assert.match(readFileSync(join(dir, "calls"), "utf8"), /plugin uninstall ponytail@ponytail[^]*marketplace remove ponytail/);
});

test("undo keeps what the user changed in between", () => {
  const { run, read, file } = setup({});
  run();
  writeFileSync(file, JSON.stringify({ ...read(), model: "sonnet" }));
  run("undo");
  assert.deepEqual(read(), { model: "sonnet" });
});

test("a plugin and hook the user already had are neither added nor removed", () => {
  const own = {
    enabledPlugins: { "ponytail@ponytail": true },
    hooks: { PreToolUse: [{ matcher: "Bash", hooks: [{ type: "command", command: "rtk hook claude" }] }] },
  };
  const { run, read, dir } = setup(own);
  run();
  assert.equal(read().hooks.PreToolUse.length, 1);
  run("undo");
  assert.deepEqual(read(), own);
  assert.doesNotMatch(readFileSync(join(dir, "calls"), "utf8"), /install/);
});

test("--keep leaves the named methods alone, missing tools are skipped", () => {
  const { run, read } = setup(undefined, []);
  const { stdout } = run("--keep", "skills,subagents");
  assert.match(stdout, /skipped {2}rtk/);
  assert.match(stdout, /skipped {2}ponytail/);
  assert.deepEqual(Object.keys(read()), ["env"]);
});

test("invalid JSON, a second apply and a typo change nothing", () => {
  const broken = setup("{ nope");
  assert.equal(broken.run().status, 1);
  assert.equal(readFileSync(broken.file, "utf8"), "{ nope");
  assert.equal(existsSync(join(broken.dir, "ccthrift.json")), false);
  const twice = setup({});
  twice.run();
  const before = readFileSync(twice.file, "utf8");
  assert.equal(twice.run().status, 1);
  assert.equal(twice.run("--keep", "skils").status, 1);
  assert.equal(readFileSync(twice.file, "utf8"), before);
});

test("runs through the symlink npx makes", () => {
  const { dir, file } = setup({});
  symlinkSync(CLI, join(dir, "link"));
  const env = { CLAUDE_CONFIG_DIR: dir, PATH: `${dir}:${dirname(process.execPath)}`, HOME: dir };
  assert.equal(spawnSync(process.execPath, [join(dir, "link")], { env }).status, 0);
  assert.match(readFileSync(file, "utf8"), /Skill/);
});

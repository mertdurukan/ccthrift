// Usage: node bench/django/setup.mjs
// Prepares the large-repository tasks: Django as it was before ten real fixes, without any later history.
// Checks that every hidden test fails before its fix and passes with it.
import { execFileSync, spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { BASE, CACHE, judge, patch } from "./judge.mjs";

const run = (command, args, options) => execFileSync(command, args, { stdio: ["ignore", "ignore", "inherit"], ...options });
mkdirSync(CACHE, { recursive: true });
const git = join(CACHE, "django");
if (!existsSync(git)) run("git", ["clone", "-q", "--filter=blob:none", "https://github.com/django/django.git", git]);
if (!existsSync(join(CACHE, "venv"))) {
  run("python3", ["-m", "venv", join(CACHE, "venv")]);
  run(join(CACHE, "venv/bin/pip"), ["install", "-q", "asgiref", "sqlparse", "tblib"]);
}
if (!existsSync(join(CACHE, "base/.git"))) {
  mkdirSync(join(CACHE, "base"), { recursive: true });
  run("git", ["archive", "-o", join(CACHE, "base.tar"), BASE], { cwd: git });
  run("tar", ["xf", join(CACHE, "base.tar"), "-C", join(CACHE, "base")]);
  for (const args of [["init", "-q"], ["add", "-A"], ["-c", "maintenance.auto=false", "-c", "user.name=b", "-c", "user.email=b@b", "commit", "-qm", "start"]]) {
    run("git", args, { cwd: join(CACHE, "base") });
  }
}
for (const issue of JSON.parse(readFileSync(join(import.meta.dirname, "issues.json"), "utf8"))) {
  const fixed = join(mkdtempSync(join(tmpdir(), "cct-gold-")), "repo");
  cpSync(join(CACHE, "base"), fixed, { recursive: true });
  spawnSync("patch", ["-p1", "-s", "-f"], { cwd: fixed, input: patch(issue.commit, "django") });
  const before = await judge(join(CACHE, "base"), issue);
  const after = await judge(fixed, issue);
  console.log(`${!before.accepted && after.accepted ? "ok " : "BAD"} ${issue.id}: before: ${before.why}; after: ${after.why ?? "passes"}`);
  if (before.accepted || !after.accepted) process.exitCode = 1;
}

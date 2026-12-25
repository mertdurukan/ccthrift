import { execFile, execFileSync, spawnSync } from "node:child_process";
import { cpSync, mkdtempSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { join } from "node:path";

export const BASE = "2fff3e9f493a9c85fb8a2294358c6751575ee4bf"; // 20 October 2026
export const CACHE = process.env.HALFTOKEN_CACHE ?? join(homedir(), ".cache/halftoken");
export const env = (repo) => ({ ...process.env, PATH: `${join(CACHE, "venv/bin")}:${process.env.PATH}`, PYTHONPATH: repo });

export function patch(commit, side) {
  const git = (...args) => execFileSync("git", args, { cwd: join(CACHE, "django"), encoding: "utf8" });
  const files = git("show", "--name-only", "--format=", commit).split("\n").filter((file) => file.startsWith(`${side}/`));
  return git("show", "--format=", commit, "--", ...files);
}

/** Runs the tests of the real fix against the django/ folder that the model left behind; its own tests do not count. */
export async function judge(repo, issue) {
  const clean = join(mkdtempSync(join(tmpdir(), "cct-judge-")), "repo");
  cpSync(join(CACHE, "base/tests"), join(clean, "tests"), { recursive: true });
  cpSync(join(repo, "django"), join(clean, "django"), { recursive: true });
  const patched = spawnSync("patch", ["-p1", "-s", "-f"], { cwd: clean, input: patch(issue.commit, "tests"), encoding: "utf8" });
  if (patched.status !== 0) throw new Error(`${issue.id}: the hidden tests do not apply: ${patched.stdout}`);
  return new Promise((resolve) => {
    execFile("python", ["runtests.py", "--parallel=2", "-v0", ...issue.labels], { cwd: join(clean, "tests"), env: env(clean), timeout: 600_000 },
      (error, _, stderr) => resolve({ accepted: !error, why: error ? stderr.trim().split("\n").at(-1) : undefined }));
  });
}

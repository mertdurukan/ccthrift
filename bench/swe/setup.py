#!/usr/bin/env python3
"""Usage: python3 bench/swe/setup.py   (needs git, patch and uv; downloads about 1 GB)

Prepares the Django and SymPy streams of the TokenEconomizer paper in ~/.cache/halftoken: clones, Python environments, issues.
Every hidden test is run before and after the real fix on this machine. A task counts only if a listed failing test then passes.
"""
import concurrent.futures as cf
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import time
import urllib.parse
import urllib.request

CACHE = os.environ.get("HALFTOKEN_CACHE") or os.path.expanduser("~/.cache/halftoken")
TE_COMMIT = "7cdeb264383e9600445b1d86a6d5a4304a540ead"
REPOS = {
    "django/django": ("django", "venv38", "3.8", "asgiref==3.7.2 sqlparse==0.5.5 pytz==2026.6 jinja2==3.1.6 numpy==1.24.4 Pillow==10.4.0 PyYAML==6.0.3 bcrypt==5.0.0 docutils==0.20.1 argon2-cffi==25.1.0 tblib==3.0.0 geoip2==4.8.1"),
    "sympy/sympy": ("sympy", "venv39", "3.9", "mpmath==1.3.0 pytest==8.4.2 flake8==7.3.0 setuptools==69.5.1"),
}


def run(*args, **options):
    return subprocess.run(args, check=True, **options)


def clone(url, name, *options):
    if not os.path.exists(f"{CACHE}/{name}"):
        run("git", "clone", "-q", *options, url, f"{CACHE}/{name}")


def retry(action):
    """Runs a step that needs the network, again after a failure; the last failure stops the setup."""
    for attempt in range(6):
        try:
            return action()
        except (OSError, subprocess.CalledProcessError):
            if attempt == 5:
                raise
            time.sleep(10)


def rows(offset):
    query = urllib.parse.urlencode({"dataset": "SWE-bench/SWE-bench", "config": "default", "split": "test", "offset": offset, "length": 100})
    with urllib.request.urlopen(f"https://datasets-server.huggingface.co/rows?{query}", timeout=60) as answer:
        return json.load(answer)


def issues():
    first = retry(lambda: rows(0))
    with cf.ThreadPoolExecutor(4) as pool:
        pages = [first, *pool.map(lambda offset: retry(lambda: rows(offset)), range(100, first["num_rows_total"], 100))]
    return {item["row"]["instance_id"]: item["row"] for page in pages for item in page["rows"]}


def passing(issue, name, venv, fixed, tar):
    """The hidden tests that pass at the issue's commit, with or without the real fix."""
    folder = tempfile.mkdtemp(prefix="swe-")
    try:
        run("tar", "x", "-C", folder, input=tar)
        for change in ([issue["patch"]] if fixed else []) + [issue["test_patch"]]:
            run("patch", "-p1", "-s", "-f", cwd=folder, input=change, text=True, stdout=subprocess.DEVNULL)
        env = {**os.environ, "PATH": f"{CACHE}/{venv}/bin:{os.environ['PATH']}", "PYTHONPATH": folder, "PYTHONWARNINGS": "ignore"}
        files = [file for file in re.findall(r"^diff --git a/(\S+)", issue["test_patch"], re.M) if file.endswith(".py")]
        if name == "django":
            labels = sorted({file[len("tests/"):-3].replace("/", ".") for file in files if not file.endswith("__init__.py")})
            command, cwd = ["python", "runtests.py", "--parallel=1", "-v2", *labels], f"{folder}/tests"
            pattern = r"^(.*) \.\.\. (?:ok|expected failure|skipped.*)$"
        else:
            command = ["python", "-m", "pytest", "-q", "-rA", "--tb=no", "-p", "no:cacheprovider", "-W", "ignore", *[file for file in files if "/tests/" in file]]
            cwd, pattern = folder, r"^PASSED \S+::(\S+)"
        done = subprocess.run(command, cwd=cwd, env=env, capture_output=True, text=True, timeout=300)
        return set(re.findall(pattern, f"{done.stdout}\n{done.stderr}", re.M))
    finally:
        shutil.rmtree(folder, ignore_errors=True)


def check(issue, name, venv):
    task = {"id": issue["instance_id"], "repo": name, "venv": venv, "base": issue["base_commit"], "problem": issue["problem_statement"], "test_patch": issue["test_patch"], "good": False}
    # git downloads missing files here, so a failure is the network's and must not count as an unusable task.
    tar = retry(lambda: run("git", "archive", issue["base_commit"], cwd=f"{CACHE}/{name}", stdout=subprocess.PIPE).stdout)
    try:
        before, after = (passing(issue, name, venv, fixed, tar) for fixed in (False, True))
    except (subprocess.SubprocessError, OSError) as error:
        return {**task, "why": str(error)[-200:]}
    listed = issue["FAIL_TO_PASS"]
    listed = set(json.loads(listed) if isinstance(listed, str) else listed)
    f2p = after - before
    return {**task, "f2p": sorted(f2p), "p2p": sorted(after & before), "good": bool(f2p & listed)}


def main():
    os.makedirs(CACHE, exist_ok=True)
    clone("https://github.com/microsoft/TokenEconomizer.git", "tokeneconomizer")
    run("git", "checkout", "-q", TE_COMMIT, cwd=f"{CACHE}/tokeneconomizer")
    for repo, (name, venv, python, packages) in REPOS.items():
        clone(f"https://github.com/{repo}.git", name, "--filter=blob:none")
        if not os.path.exists(f"{CACHE}/{venv}"):
            run("uv", "venv", "-q", "--python", python, f"{CACHE}/{venv}")
            run("uv", "pip", "install", "-q", "--python", f"{CACHE}/{venv}", *packages.split())
    with open(f"{CACHE}/tokeneconomizer/experiments/workloads/swebench.json") as file:
        groups = json.load(file)["groups"]
    data = issues()
    todo = [(data[id], *REPOS[repo][:2]) for repo in REPOS for id in groups[repo]]
    with cf.ThreadPoolExecutor(int(os.environ.get("JOBS", "6"))) as pool:
        tasks = list(pool.map(lambda item: check(*item), todo))
    for task in tasks:
        if not task["good"]:
            print("left out", task["id"], task.get("why", "no listed test starts to pass"))
    with open(f"{CACHE}/swe-tasks.json", "w") as file:
        json.dump(tasks, file, indent=1)
    print(sum(task["good"] for task in tasks), "of", len(tasks), "tasks usable")


if __name__ == "__main__":
    sys.exit(main())

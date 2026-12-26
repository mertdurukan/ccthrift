<p align="center"><img src="assets/logo.svg" width="96" alt=""></p>

<h1 align="center">HalfToken</h1>

<p align="center"><strong>Cut Claude Code costs by 20 to 39%.</strong><br>One command in, one command out. Every run published.</p>

<p align="center">
  <a href="https://github.com/mertdurukan/halftoken/actions/workflows/test.yml"><img src="https://github.com/mertdurukan/halftoken/actions/workflows/test.yml/badge.svg" alt="Tests"></a>
  <a href="https://www.npmjs.com/package/halftoken"><img src="https://img.shields.io/npm/v/halftoken" alt="npm"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-blue.svg" alt="MIT license"></a>
</p>

<p align="center">
  <a href="#install">Install</a> ·
  <a href="#results">Results</a> ·
  <a href="#what-you-give-up">What you give up</a> ·
  <a href="#options">Options</a> ·
  <a href="docs/BENCHMARKS.md">Benchmarks</a>
</p>

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/context-dark.svg">
    <img src="assets/context-light.svg" width="760" alt="What Claude Code loads before you type a word: 31.8K tokens, 11K with HalfToken. Tools go from 23.5K to 6.1K, skills from 3K to 0.1K.">
  </picture>
</p>

Claude Code loads 31.8K tokens before you type a word and carries them through every step. Most describe tools and skills a coding session rarely uses. HalfToken switches those off and asks for shorter answers.

## Install

```bash
npx halftoken
```

Restart Claude Code. That is all: no proxy, no plugin, no account, no telemetry. Changed your mind?

```bash
npx halftoken undo
```

To see the difference, type `/context` in a new session, before and after.

## Results

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/savings-dark.svg">
    <img src="assets/savings-light.svg" width="760" alt="Cost against stock Claude Code: 94 SWE-bench tasks on Sonnet 5.6 −39%, small projects on Sonnet 5.6 −26%, one long session on Sonnet 5.6 −22%, 93 SWE-bench tasks on Opus 5.6 −20%.">
  </picture>
</p>

How much you save depends on the work and the model:

| Work | Model | Cost | 95% interval | Tokens | Solved, HalfToken / stock |
|---|---|---|---|---|---|
| 94 SWE-bench tasks | Sonnet&nbsp;5.6 | **−39%** | −42% to −36% | −62% | 69 / 73 of 94 |
| Three small projects, 10 runs each | Sonnet&nbsp;5.6 | **−26%** | −32% to −21% | −55% | 30 / 30 of 30 |
| Ten Django bugs in one long session, 8 runs | Sonnet&nbsp;5.6 | **−22%** | −31% to −13% | −30% | 72 / 72 of 80 |
| 93 SWE-bench tasks | Opus&nbsp;5.6 | **−20%** | −25% to −15% | −46% | 75 / 76 of 93 |

Every run is a real Claude Code session, judged by hidden tests. No MCP servers, plugins or personal settings were loaded; the more you load, the smaller the percentage.

**Does quality suffer?** Close, but not proven equal. Over two Sonnet rounds HalfToken solved 138 of 188 SWE-bench tasks and stock 142 (−5 to +1 points). On nine tasks picked because their results kept changing, it solved 29 of 90 and stock 37 (−20 to +3 points). Failures included, each solved task still cost 35% less.

**Against [TokenEconomizer](https://github.com/microsoft/TokenEconomizer)?** On the same 94 tasks it came out at +3% cost (−3% to +9%) and −26% tokens, and solved 69, as HalfToken did. <sub>One round on Claude Code 2.1.358 (it lists support up to 2.1.329), with its one-hour wait before pruning set to zero. By total spend it was 1% below stock.</sub>

**Can it go lower?** If your tests tell you when a fix failed, start on Haiku 5.5 and rerun only the failures on Sonnet: [another 54% off in the best case](docs/BENCHMARKS.md#cheap-first-then-rerun-what-fails), with as many tasks solved in one round. It is not in HalfToken, because equal quality is not proven.

**What did not clearly save anything?** Lower effort, capped output, RTK and Ponytail, [among others](docs/BENCHMARKS.md#each-setting-on-its-own). 2,791 runs, all in this repo: [method, limits and every table →](docs/BENCHMARKS.md) · [How a 22% saving vanished →](docs/small-tests.md)

## What you give up

| What changes | What you give up |
|---|---|
| 20 rarely used tools off | artifacts, scheduled tasks, `/loop`, worktree switching, workflows, notebook edits, background monitors, stopping background tasks, messages to running subagents |
| Bundled skills off | most built-in skills, such as `/code-review` and `/simplify` |
| `Concise` answers | longer explanations |

Subagents, web tools, memory, MCP servers and your own skills stay. Need something from the right column? [Keep it](#options).

## Options

`--keep NAME,NAME` leaves a default alone, `--with NAME,NAME` adds an extra. For example, to keep `/code-review`, which gives back [part of the saving](docs/BENCHMARKS.md#the-default-on-other-work-and-on-opus):

```bash
npx halftoken --keep bundledskills
```

| Default | Change |
|---|---|
| `concise` | `outputStyle: "Concise"` |
| `raretools` | denies 20 rarely used tools |
| `bundledskills` | `CLAUDE_CODE_DISABLE_BUNDLED_SKILLS=1` |

| Extra | Change | Know before you add it |
|---|---|---|
| `cache5m` | `CLAUDE_CODE_PROMPT_CACHE_TTL=5m` | [cheaper only if you never pause](docs/BENCHMARKS.md#if-you-work-without-breaks); with six-minute breaks cost rose 35% |
| `memory` | `CLAUDE_CODE_DISABLE_AUTO_MEMORY=1` | auto memory is not loaded or written; `CLAUDE.md` still is |
| `skills` | denies the `Skill` tool | Claude no longer starts skills by itself; `/skill-name` still works |
| `subagents` | denies `Agent` and `Task` | Claude no longer starts subagents |
| `suggestions` | `CLAUDE_CODE_ENABLE_PROMPT_SUGGESTION=false` | no grayed-out next prompt; its saving is not measured |
| `rtk` | adds the [RTK](https://github.com/rtk-ai/rtk) hook, if `rtk` is installed | shell output reaches Claude compressed; no saving on Django |
| `ponytail` | installs the [Ponytail](https://github.com/DietrichGebert/ponytail) plugin | Claude writes less code; no saving on Django |

<details>
<summary>Prefer to do it by hand? This is everything HalfToken adds to <code>~/.claude/settings.json</code></summary>

```json
{
  "outputStyle": "Concise",
  "env": { "CLAUDE_CODE_DISABLE_BUNDLED_SKILLS": "1" },
  "permissions": {
    "deny": [
      "Artifact", "ArtifactComments", "ArtifactData", "CronCreate", "CronDelete", "CronList",
      "EnterWorktree", "ExitWorktree", "ListAgents", "McpTaskCheck", "Monitor", "NotebookEdit",
      "PushNotification", "RemoteTrigger", "ReportFindings", "SavePlugin", "ScheduleWakeup",
      "SendMessage", "TaskStop", "Workflow"
    ]
  }
}
```

</details>

## Good to know

- **It edits one file:** `settings.json` in your Claude Code folder. What it added is noted in `halftoken.json` next to it, and `undo` takes back exactly that. Your own settings stay.
- **On a subscription** the saving is usage, so your limits should last longer. **With an API key** it is money.
- **Measured on** `claude-sonnet-5-6`, `claude-opus-5-6` and Claude Code 2.1.358, on Python and small JavaScript projects. Yours may differ.
- This was `ccthrift` until 0.3.0. `undo` still takes back what that version changed.

## Your numbers

Got a different result, or know a setting I missed? [Open an issue](https://github.com/mertdurukan/halftoken/issues/new/choose) with your runs; the [benchmark](docs/BENCHMARKS.md#check-it-yourself) is one command per step. If HalfToken saved you something, a star helps others find it.

## License

[MIT](LICENSE)

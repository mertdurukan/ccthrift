<h1 align="center">HalfToken</h1>

<p align="center"><strong>Claude Code for 39% less. One command in, one command out.</strong></p>

<p align="center">
  <a href="https://github.com/mertdurukan/halftoken/actions/workflows/test.yml"><img src="https://github.com/mertdurukan/halftoken/actions/workflows/test.yml/badge.svg" alt="Tests"></a>
  <a href="https://github.com/mertdurukan/halftoken/releases"><img src="https://img.shields.io/github/v/release/mertdurukan/halftoken" alt="Release"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-blue.svg" alt="MIT license"></a>
</p>

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/results-dark.svg">
    <img src="assets/results-light.svg" width="760" alt="Mean per task over 94 SWE-bench tasks. Cost: HalfToken $0.114, TokenEconomizer $0.184, stock Claude Code $0.186. Tokens: HalfToken 126K, TokenEconomizer 244K, stock 330K.">
  </picture>
</p>

```bash
npx --allow-git=all github:mertdurukan/halftoken
```

Restart Claude Code. That is all: no proxy, no plugin, no account, no telemetry. Changed your mind?

```bash
npx --allow-git=all github:mertdurukan/halftoken undo
```

## Why it works

Claude Code sends about 35,000 tokens before it reads a line of your code, and carries them through every step. Most of them describe tools and skills a coding session rarely uses. HalfToken switches those off and asks for shorter answers. The first request drops from 35,556 to 13,709 tokens.

| What changes | What you give up |
|---|---|
| 20 rarely used tools off | artifacts, scheduled tasks, `/loop`, worktree switching, workflows, notebook edits, background monitors, stopping background tasks, messages to running subagents |
| Bundled skills off | most built-in skills, such as `/code-review` and `/simplify` |
| `Concise` answers | longer explanations |

Subagents, web tools, memory, MCP servers and your own skills stay. Need something from the right column? [Keep it](#options).

## See it yourself

Start a new session in an empty folder and type `/context`, before and after. On a clean setup I get **31.8K tokens before and 11K after**. That difference no longer rides along with every request.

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

## Proof

94 real Django and SymPy issues from SWE-bench, one headless session each, judged by hidden tests. No MCP servers, plugins or personal settings were loaded; the more you load, the smaller the percentage.

| Setup | Cost | 95% interval | Tokens | Solved |
|---|---|---|---|---|
| **HalfToken** | **−39%** | −42% to −36% | **−62%** | 69 of 94 |
| [TokenEconomizer](https://github.com/microsoft/TokenEconomizer) | +3% | −3% to +9% | −26% | 69 of 94 |
| Stock Claude Code | – | – | – | 73 of 94 |

<sub>TokenEconomizer ran one round on Claude Code 2.1.358 (it lists support up to 2.1.329), with its one-hour wait before pruning set to zero. By total spend it was 1% below stock; +3% is the mean of the per-task changes.</sub>

**What about quality?** Close, but not proven equal. Over two rounds HalfToken solved 138 of 188 tasks and stock 142 (−5 to +1 points). On nine tasks picked because their results kept changing, run ten more times each, it solved 29 of 90 and stock 37 (−20 to +3 points). Failures included, each solved task still cost 35% less.

1,972 runs, all in this repo, including [what did not clearly save anything](docs/BENCHMARKS.md#each-setting-on-its-own): lower effort, capped output, RTK and Ponytail among them. [Method, limits and every table →](docs/BENCHMARKS.md)

## Options

`--keep NAME,NAME` leaves a default alone, `--with NAME,NAME` adds an extra. For example, to keep `/code-review`:

```bash
npx --allow-git=all github:mertdurukan/halftoken --keep bundledskills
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

## Good to know

- **It edits one file:** `settings.json` in your Claude Code folder. What it added is noted in `halftoken.json` next to it, and `undo` takes back exactly that. Your own settings stay.
- **On a subscription** the saving is usage, so your limits should last longer. **With an API key** it is money.
- **Measured on** `claude-sonnet-5-6` and Claude Code 2.1.358, on Python projects. Other models and projects may differ.
- npm 12 runs packages from GitHub only with `--allow-git=all`.
- This was `ccthrift` until 0.3.0. `undo` still takes back what that version changed.

## Your numbers

Got a different result, or know a setting I missed? [Open an issue](https://github.com/mertdurukan/halftoken/issues/new/choose) with your runs; the [benchmark](docs/BENCHMARKS.md#check-it-yourself) is one command per step. If HalfToken saved you something, a star helps others find it.

## License

[MIT](LICENSE)

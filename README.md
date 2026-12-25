# ccthrift

Which Claude Code settings really lower the cost? I measured ten of them on real Django bugs. Most saved nothing. One command applies what held up, one command undoes it, and every run is in this repo.

```bash
npx --allow-git=all github:mertdurukan/ccthrift
```

This turns on one setting: the built-in `Concise` answer style.

| Work | Cost with ccthrift | 95% interval | Matched runs |
|---|---|---|---|
| Django bugs, one session each | **−13%** | −18% to −8% | 50 |
| Ten Django bugs in one long session | −10% | −26% to +7% | 3 |
| Four bugs with six-minute breaks | −12% | −26% to +1% | 4 |
| Three small projects | −4% | −7% to −1% | 30 |

It solved as many tasks as stock Claude Code in every row. The long-session and break rows have few runs, so their intervals include zero.

## If you work without breaks

```bash
npx --allow-git=all github:mertdurukan/ccthrift --with cache5m,memory
```

| Work | Cost | 95% interval | Matched runs |
|---|---|---|---|
| Three small projects | **−29%** | −33% to −23% | 30 |
| Ten Django bugs in one long session | **−28%** | −40% to −8% | 3 |

Most of this comes from `cache5m`, and it can turn against you. On a Claude subscription the prompt cache lives for an hour; `cache5m` makes it five minutes, which is cheaper to write. If you pause for longer than five minutes, everything is written again: **with six-minute breaks the cost rose by 35%** (+26% to +47%, 4 runs). That is why it is off by default. With an API key five minutes is already the default, so `cache5m` changes nothing there.

## What saved nothing

Each setting alone, against stock Claude Code on ten Django bugs, two runs per bug:

| Setting | Cost | 95% interval |
|---|---|---|
| 5-minute cache, no breaks (`cache5m`) | −18% | −23% to −12% |
| `Concise` answers (`concise`) | −10% | −15% to −4% |
| Auto memory off (`memory`) | −5% | −12% to +1% |
| Low effort | −2% | −11% to +9% |
| Skills and subagents off (`skills`, `subagents`) | −1% | −11% to +12% |
| [Ponytail](https://github.com/DietrichGebert/ponytail) (`ponytail`) | +1% | −6% to +8% |
| *Stock again, to show the noise* | +1% | −5% to +7% |
| Bash output capped at 8,000 characters | +4% | −5% to +15% |
| [RTK](https://github.com/rtk-ai/rtk) (`rtk`) | +5% | 0% to +11% |
| Medium effort | +6% | −1% to +14% |

In the long session:

| Setting | Cost | 95% interval | Matched runs |
|---|---|---|---|
| Compacting early, at 100,000 tokens | +22% | +1% to +42% | 3 |
| Auto memory off | +3% | 0% to +6% | 3 |

**Small projects are different.** There, skills, subagents, memory and suggestions off plus RTK and Ponytail together cost 23% less (−32% to −11%, 30 runs). On Django the parts of that bundle showed no clear gain. RTK and Ponytail may still be worth using for reasons other than cost.

## Does your language matter?

Text in other languages takes more tokens. The same bug report:

| Language | Tokens | Against English |
|---|---|---|
| English | 129 | – |
| Chinese | 143 | +11% |
| Spanish | 175 | +36% |
| Japanese | 176 | +36% |
| Turkish | 230 | +78% |
| German | 230 | +78% |

In real work the difference mostly disappears, because what you and Claude write to each other is a small part of the cost. Ten Django bugs, three runs each:

| Request and answer | Cost against English | 95% interval |
|---|---|---|
| Chinese | +4% | −1% to +10% |
| Turkish | +7% | −2% to +15% |
| Turkish, but told to work in English | +14% | +5% to +25% |

So write in your own language. Asking Claude to work in English in between made it more expensive, not cheaper.

## Options

| Name | On by default | Change | What you give up |
|---|---|---|---|
| `concise` | yes | `outputStyle: "Concise"` | longer answers |
| `raretools` | no | denies 20 rarely used tools | artifacts, scheduled tasks, `/loop`, worktree switching, workflows, notebook edits, background monitors, messages to running subagents |
| `bundledskills` | no | `CLAUDE_CODE_DISABLE_BUNDLED_SKILLS=1` | most built-in skills, such as `/code-review` and `/simplify`; your own skills stay |
| `cache5m` | no | `CLAUDE_CODE_PROMPT_CACHE_TTL=5m` | cheap breaks, see above |
| `memory` | no | `CLAUDE_CODE_DISABLE_AUTO_MEMORY=1` | auto memory is not loaded or written; `CLAUDE.md` still is |
| `skills` | no | denies the `Skill` tool | Claude no longer starts skills by itself; `/skill-name` still works |
| `subagents` | no | denies `Agent` and `Task` | Claude no longer starts subagents |
| `suggestions` | no | `CLAUDE_CODE_ENABLE_PROMPT_SUGGESTION=false` | the grayed-out next prompt; its saving is not measured |
| `rtk` | no | adds the RTK hook, if `rtk` is installed | shell output reaches Claude compressed |
| `ponytail` | no | installs the Ponytail plugin | Claude writes less code, in that plugin's style |

`--with NAME,NAME` adds, `--keep NAME,NAME` leaves one alone. Go back with:

```bash
npx --allow-git=all github:mertdurukan/ccthrift undo
```

It edits only `settings.json` in your Claude Code folder and notes what it added in `ccthrift.json` next to it. Undo takes exactly that back, and the plugin if this tool installed it. npm 12 refuses to run packages from GitHub without `--allow-git=all`.

## How it was measured

- Each run is a real `claude -p` session on a fresh copy of the project. Hidden tests judge the result; Claude never sees them. For Django these are the tests of the real fix, on ten bugs fixed after 20 October 2026.
- Every setup runs next to a stock run of the same task. The percentage is the mean of those pairs, with a bootstrap interval.
- 633 runs on 24 and 25 December 2026, `claude-sonnet-5-6`, Claude Code 2.1.358, on a subscription. At list price they come to $152. On a subscription, cost stands for usage, not money.

**Limits**

- One model and two kinds of project. Your work may differ.
- `concise` was picked from the single-setting test and then measured again in new runs; the first table shows only the new runs.
- One Django bug (`xor-joins`) was never solved in any setup.
- I do not report time: up to 14 sessions ran at once.
- An earlier round on Claude Code 2.1.206 ([runs.ndjson](bench/runs.ndjson)) gave the small-project bundle 37%. The newer version gives 23%, so expect these numbers to move with releases.

## Check it yourself

This spends real usage.

```bash
git clone https://github.com/mertdurukan/ccthrift && cd ccthrift
```

```bash
node bench/django/setup.mjs
```

```bash
node bench/run.mjs my-runs.ndjson --suite django --arms stock,concise --pairs 2
```

```bash
node bench/report.mjs my-runs.ndjson
```

| Runs | File |
|---|---|
| Single settings on Django | [screen-django.ndjson](bench/screen-django.ndjson) |
| Long session | [session.ndjson](bench/session.ndjson), [final-session.ndjson](bench/final-session.ndjson) |
| Session with breaks | [breaks.ndjson](bench/breaks.ndjson), [final-breaks.ndjson](bench/final-breaks.ndjson) |
| Language | [language.ndjson](bench/language.ndjson), token counts: `node bench/language.mjs` |
| Final test | [final-django.ndjson](bench/final-django.ndjson), [final-small.ndjson](bench/final-small.ndjson) |

All setups are in [bench/arms.mjs](bench/arms.mjs). Measured a setting I missed, or got another result? Open an issue with your `.ndjson` file.

## License

MIT

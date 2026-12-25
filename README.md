# HalfToken

**Less than half the tokens. 39% off your Claude Code bill. One command.**

Claude Code sends over 30,000 tokens before it reads a line of your code. HalfToken cuts that by 61%.

```bash
npx --allow-git=all github:mertdurukan/halftoken
```

- **62% fewer tokens, 39% lower cost** on 94 real Django and SymPy issues (95% interval for cost 36–42%). Most saved tokens are cheap cache reads, so cost falls less.
- **138 vs 142** of 188 tasks solved, against stock Claude Code: within noise; on borderline tasks it probably solves [somewhat fewer](#against-tokeneconomizer)
- **No proxy, no plugin, no account:** three settings, one command to undo
- **1,567 runs**, all in this repo

The three settings: `Concise` answers, 20 rarely used tools off, bundled skills off.

**You give up** artifacts, scheduled tasks, `/loop`, worktree switching, workflows, notebook edits, background monitors, messages to running subagents, and most built-in skills such as `/code-review` and `/simplify`. Subagents, web tools, memory and your own skills stay. If you need any of these, [keep it](#options).

## Against TokenEconomizer

94 SWE-bench tasks, one session each, oldest issue first in the same folder. This is how the [TokenEconomizer](https://github.com/microsoft/TokenEconomizer) paper measures. Cost against stock Claude Code:

| Setup | Cost | 95% interval | Django (36) | SymPy (58) | Solved |
|---|---|---|---|---|---|
| **HalfToken** | **−39%** | −42% to −36% | −39% | −39% | 69 of 94 |
| Strictest settings (`max`) | −38% | −42% to −34% | −43% | −35% | 71 of 94 |
| TokenEconomizer | +3% | −3% to +9% | +1% | +4% | 69 of 94 |
| Stock | – | – | – | – | 73 of 94 |

**Does it solve fewer tasks?** I repeated stock and HalfToken to find out. In the second round both solved 69 of 94. Over both rounds stock solved 142 of 188 and HalfToken 138: a difference of −2 points, with an interval from −5 to +1. A small loss is possible; these runs cannot rule it out.

Ten tasks came out differently from run to run. I ran nine of them ten more times per setup; the tenth keeps hitting the 30-minute limit:

| Setup | Solved | Against stock | Cost against stock |
|---|---|---|---|
| Stock | 37 of 90 | – | – |
| **HalfToken** | 29 of 90 | −9 points (−20 to +3) | **−24%** (−28% to −20%) |
| HalfToken without `Concise` | 28 of 90 | −10 points (−21 to +1) | −2% (−7% to +2%) |

On these borderline tasks HalfToken probably solves somewhat fewer, though the interval still includes zero. Short answers are not the reason: leaving `Concise` out solved no more and cost 33% more.

With the 5-minute cache price that API keys get, recomputed from the same runs, HalfToken is at −41% and TokenEconomizer at 0%.

This does not disprove the paper, which reports −24% with Sonnet 5 and −31% with Opus 4.8. I used a newer model, two repositories, one round for TokenEconomizer, and Claude Code 2.1.358, while TokenEconomizer lists support up to 2.1.329. Its pruning did run here. I set its one-hour wait before pruning to zero, because the sessions ran back to back.

`max` also turns off subagents, all skills, web tools, memory and the git instructions. It saved no more than the default, so HalfToken does not offer it.

## Only shorter answers

If you want to give up nothing but long answers:

```bash
npx --allow-git=all github:mertdurukan/halftoken --keep raretools,bundledskills
```

| Work | Cost with `concise` alone | 95% interval | Matched runs |
|---|---|---|---|
| Django bugs, one session each | **−13%** | −18% to −8% | 50 |
| Ten Django bugs in one long session | −10% | −26% to +7% | 3 |
| Four bugs with six-minute breaks | −12% | −26% to +1% | 4 |
| Three small projects | −4% | −7% to −1% | 30 |

It solved as many tasks as stock Claude Code in every row. The long-session and break rows have few runs, so their intervals include zero. I have not measured the full default in long sessions, with breaks, or on small projects.

## If you work without breaks

```bash
npx --allow-git=all github:mertdurukan/halftoken --with cache5m,memory
```

Measured with `concise`, before the other two defaults were added:

| Work | Cost | 95% interval | Matched runs |
|---|---|---|---|
| Three small projects | **−29%** | −33% to −23% | 30 |
| Ten Django bugs in one long session | **−28%** | −40% to −8% | 3 |

Most of this comes from `cache5m`, and it can turn against you. On a Claude subscription the prompt cache lives for an hour; `cache5m` makes it five minutes, which is cheaper to write. If you pause for longer than five minutes, everything is written again: **with six-minute breaks the cost rose by 35%** (+26% to +47%, 4 runs). That is why it is off by default. Recomputed on 485 of my own sessions from the last 30 days, breaks included, it would have cost about 10% more. With an API key five minutes is already the default, so `cache5m` changes nothing there.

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
| `raretools` | yes | denies 20 rarely used tools | artifacts, scheduled tasks, `/loop`, worktree switching, workflows, notebook edits, background monitors, messages to running subagents |
| `bundledskills` | yes | `CLAUDE_CODE_DISABLE_BUNDLED_SKILLS=1` | most built-in skills, such as `/code-review` and `/simplify`; your own skills stay |
| `cache5m` | no | `CLAUDE_CODE_PROMPT_CACHE_TTL=5m` | cheap breaks, see above |
| `memory` | no | `CLAUDE_CODE_DISABLE_AUTO_MEMORY=1` | auto memory is not loaded or written; `CLAUDE.md` still is |
| `skills` | no | denies the `Skill` tool | Claude no longer starts skills by itself; `/skill-name` still works |
| `subagents` | no | denies `Agent` and `Task` | Claude no longer starts subagents |
| `suggestions` | no | `CLAUDE_CODE_ENABLE_PROMPT_SUGGESTION=false` | the grayed-out next prompt; its saving is not measured |
| `rtk` | no | adds the RTK hook, if `rtk` is installed | shell output reaches Claude compressed |
| `ponytail` | no | installs the Ponytail plugin | Claude writes less code, in that plugin's style |

`--with NAME,NAME` adds, `--keep NAME,NAME` leaves one alone. Go back with:

```bash
npx --allow-git=all github:mertdurukan/halftoken undo
```

It edits only `settings.json` in your Claude Code folder and notes what it added in `halftoken.json` next to it. Undo takes exactly that back, and the plugin if this tool installed it. npm 12 refuses to run packages from GitHub without `--allow-git=all`.

## How it was measured

- Each run is a real `claude -p` session on a fresh copy of the project. Hidden tests judge the result; Claude never sees them. For Django these are the tests of the real fix, on ten bugs fixed after 20 October 2026.
- Every setup runs next to a stock run of the same task. The percentage is the mean of those pairs, with a bootstrap interval.
- The default was chosen on ten Django bugs ([screen-tools.ndjson](bench/screen-tools.ndjson)) and then tested on the 94 SWE-bench tasks. Six of the first 100 tasks were dropped because the reference fix did not pass here.
- 1,567 runs on 24 and 25 December 2026, `claude-sonnet-5-6`, Claude Code 2.1.358, on a subscription. At list price they come to $318. On a subscription, cost stands for usage, not money.

**Limits**

- One model; Django, SymPy and three small projects. Your work may differ.
- The SWE-bench costs come from the first round only (`"pair":1`). Most of the second SymPy round ran in parallel folders, so I use that round only to count solved tasks.
- Web tools were off in every SWE-bench setup, stock included.
- The opening prompt is the first request of each first-round session, issue text included: median 35,556 tokens in stock and 13,709 with HalfToken.
- SWE-bench issues are public and old; the model may have seen their fixes. That is the same for every setup.
- `concise` was picked from the single-setting test and then measured again in new runs; its table shows only the new runs.
- One Django bug (`xor-joins`) was never solved in any setup.
- I do not report time: up to 14 sessions ran at once.
- An earlier round on Claude Code 2.1.206 ([runs.ndjson](bench/runs.ndjson)) gave the small-project bundle 37%. The newer version gives 23%, so expect these numbers to move with releases.

## Check it yourself

This spends real usage.

```bash
git clone https://github.com/mertdurukan/halftoken && cd halftoken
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
| Default on ten Django bugs | [screen-tools.ndjson](bench/screen-tools.ndjson) |
| SWE-bench, against TokenEconomizer | [swe-streams.ndjson](bench/swe-streams.ndjson), run with [stream.mjs](bench/swe/stream.mjs) after [setup.py](bench/swe/setup.py) |
| Borderline tasks, with and without `Concise` | [swe-concise.ndjson](bench/swe-concise.ndjson) |
| Final test of `concise` | [final-django.ndjson](bench/final-django.ndjson), [final-small.ndjson](bench/final-small.ndjson) |

All setups are in [bench/arms.mjs](bench/arms.mjs). Measured a setting I missed, or got another result? Open an issue with your `.ndjson` file.

## Name

Until version 0.3.0 this was `ccthrift`. Old links still work, and `undo` still takes back what that version changed.

## License

MIT

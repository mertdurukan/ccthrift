# Benchmarks

Everything HalfToken claims, with the runs behind it. Costs are always against stock Claude Code on the same task; minus is cheaper.

## The default, against TokenEconomizer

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

## The default on other work and on Opus

| Work | Model | Cost | 95% interval | Tokens | Solved, HalfToken / stock | Runs |
|---|---|---|---|---|---|---|
| Three small projects | Sonnet 5.6 | **−26%** | −32% to −21% | −55% | 30 / 30 of 30 | 3 projects × 10 |
| Ten Django bugs in one long session | Sonnet 5.6 | **−22%** | −31% to −13% | −30% | 72 / 72 of 80 | 8 |
| 93 SWE-bench tasks | Opus 5.6 | **−20%** | −25% to −15% | −46% | 75 / 76 of 93 | 1 each |

What HalfToken removes is a fixed amount per request, so expect a smaller share as a session grows. On Opus the saving was smaller too. In the long session HalfToken was cheaper in all 8 pairs. I have not measured the full default with breaks.

On Opus the 94th task, `sympy-13091`, is left out: HalfToken reached the 30-minute limit there without an answer, and stock finished without solving it. Five other Opus sessions, four of them stock, also ran into that limit; their fixes were in place and passed. Opus sessions ran in parallel folders.

**Is it worth losing `/code-review`?** I measured the default with and without `bundledskills` on the 36 Django tasks, two rounds each. Switching the bundled skills off made HalfToken another 14% cheaper (−18% to −9%), and both setups solved 65 of 72. So it stays in the default, and `--keep bundledskills` brings them back.

## Only shorter answers

If you want to give up nothing but long answers:

```bash
npx halftoken --keep raretools,bundledskills
```

| Work | Cost with `concise` alone | 95% interval | Runs |
|---|---|---|---|
| Django bugs, one session each | **−13%** | −18% to −8% | 10 bugs × 5 |
| Ten Django bugs in one long session | −10% | too few runs | 3 |
| Four bugs with six-minute breaks | −12% | too few runs | 4 |
| Three small projects | −4% | −7% to −1% | 3 projects × 10 |

It solved as many tasks as stock Claude Code in every row. The long-session and break rows only show a direction.

## If you work without breaks

```bash
npx halftoken --with cache5m,memory
```

Measured with `concise`, before the other two defaults were added:

| Work | Cost | 95% interval | Runs |
|---|---|---|---|
| Three small projects | **−29%** | −33% to −23% | 3 projects × 10 |
| Ten Django bugs in one long session | −28% | too few runs | 3 |

Most of this comes from `cache5m`, and it can turn against you. On a Claude subscription the prompt cache lives for an hour; `cache5m` makes it five minutes, which is cheaper to write. If you pause for longer than five minutes, everything is written again: **with six-minute breaks the cost rose by 35%** (4 runs, all more expensive). That is why it is off by default. In my own 485 sessions of the last 30 days, breaks included, it would have cost about 10% more; those logs are private, so take that as one user's number. With an API key five minutes is already the default, so `cache5m` changes nothing there.

## Each setting on its own

Against stock Claude Code on ten Django bugs, two runs per bug. Only the first two clearly saved something:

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

| Setting | Cost | Runs |
|---|---|---|
| Compacting early, at 100,000 tokens | +22% | 3 |
| Auto memory off | +3% | 3 |

**Small projects are different.** There, skills, subagents, memory and suggestions off plus RTK and Ponytail together cost 23% less (−32% to −11%, 3 projects × 10). On Django the parts of that bundle showed no clear gain. RTK and Ponytail may still be worth using for reasons other than cost.

Tried on top of the default, on the same ten bugs, three runs each, against the default itself:

| Setting | Cost | 95% interval | Solved |
|---|---|---|---|
| My own answer style instead of `Concise` | −5% | −13% to +5% | 26 of 30, default 27 |
| The same without the built-in coding instructions | −5% | −12% to +2% | 27 of 30, default 27 |
| A Haiku subagent finds the code | −11% | −19% to −2% | 27 of 30, default 26 |
| A Haiku subagent makes the fix, Sonnet reviews it | −22% | −30% to −12% | 27 of 30, default 26 |

The last one looked like a winner ([the story](small-tests.md)), so I ran it on the SWE-bench tasks next to HalfToken and stock. It did not hold up:

| Setup, 73 SWE-bench tasks | Cost against stock | 95% interval | Tokens per task | Solved |
|---|---|---|---|---|
| HalfToken | −40% | −43% to −36% | 113K | 60 of 73 |
| HalfToken with the Haiku subagent | −31% | −38% to −23% | 558K | 58 of 73 |
| Stock | – | – | 296K | 60 of 73 |

The 22% was gone. Per task, the subagent made HalfToken 18% more expensive on average (+7% to +30%). In total spend the difference was +2% (−11% to +15%), because it cost more on cheap tasks and not on expensive ones. It also took about three times as long, so it is not in HalfToken. The test ended at 73 of 94 tasks, when three subagent sessions ran into the 30-minute limit; the missing 21 are all SymPy.

## Cheap first, then rerun what fails

Start each task on a cheaper setup and give HalfToken with Sonnet 5.6 a second try only where the first attempt failed. 94 SWE-bench tasks, one run each, against one HalfToken run on Sonnet:

| First attempt | Alone: cost, solved | Reruns | Cost with reruns | 95% interval | Solved with reruns |
|---|---|---|---|---|---|
| **Haiku 5.5, high effort** | −91%, 67 of 94 | 27 | **−54%** | −67% to −40% | 70 of 94 |
| Haiku 5.5, medium effort | −95%, 59 of 94 | 35 | −47% | −60% to −34% | 69 of 94 |
| Sonnet 5.6, low effort | −25%, 69 of 94 | 25 | +11% | −3% to +26% | 72 of 94 |
| One HalfToken run | –, 70 of 94 | – | – | – | – |

- **This is the best case.** Hidden tests decided what failed. With your own tests a bad fix can slip through, and without tests you cannot tell what to rerun.
- **It is not proven to solve as many.** Before the runs I set a rule: cheaper, and the interval for solved tasks not below −5 points. Haiku at high effort solved the same number, but its interval is −5.3 to +5.3. That misses the rule by a hair, so HalfToken does not offer it.
- The reruns were not run as a chain. Their cost and result come from the first round of [swe-streams.ndjson](../bench/swe-streams.ndjson); [escalate.mjs](../bench/swe/escalate.mjs) does the sum.
- The dollar gap is mostly price: Haiku 5.5 costs $0.10 per million input tokens and Sonnet 5.6 $2. On a subscription I have not measured how much of your limit it saves.

To try it by hand with HalfToken installed:

```bash
claude --model claude-haiku-5-5 --effort high
```

## What about Codex?

I tried the same idea on Codex 0.174.0 with `gpt-6.2-sol`: the ten Django bugs, two runs each. HalfToken does not support Codex; this test was to see whether it should.

| Setup | First request | Cost | 95% interval | Solved |
|---|---|---|---|---|
| Codex without account plugins (baseline) | 16K tokens | – | – | 18 of 20 |
| Unused features and skills off | 14.2K | +4% | −10% to +20% | 18 of 20 |
| The same, plus web search off and short answers | 11.8K | −4% | −13% to +6% | 18 of 20 |
| With the 20 plugins of my ChatGPT account | 25.4K | **+54%** | +41% to +66% | 18 of 20 |

- **Trimming Codex itself showed no clear saving.** It already starts at half the size of Claude Code.
- **Plugins are what costs.** Codex loads the ones from your ChatGPT account by itself, also in a folder where you never set it up. If you don't need them there, `codex --disable plugins --disable apps` leaves them out.
- This is one account and ten bugs, and a [ten-bug result has misled me before](small-tests.md). It is not confirmed on other tasks. Cost is list price; 80 runs on 26 December 2026, not counted in the totals below.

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

## How it was measured

- Each run is a real `claude -p` session on a fresh copy of the project. Hidden tests judge the result; Claude never sees them. For Django these are the tests of the real fix, on ten bugs fixed after 20 October 2026.
- Every setup runs next to a stock run of the same task. The percentage is the mean of those pairs, with a bootstrap interval.
- The default was chosen on ten Django bugs ([screen-tools.ndjson](../bench/screen-tools.ndjson)) and then tested on the 94 SWE-bench tasks. Six of the first 100 tasks were dropped because the reference fix did not pass here.
- 2,791 runs from 24 to 26 December 2026: 187 on `claude-opus-5-6`, 188 on `claude-haiku-5-5` and the rest on `claude-sonnet-5-6`, 133 of those with Haiku subagents. All on Claude Code 2.1.358, on a subscription. At list price they come to $508. On a subscription, cost stands for usage, not money.

**Limits**

- Sonnet 5.6 for almost everything, Opus 5.6 and Haiku 5.5 only on SWE-bench tasks; Django, SymPy and three small JavaScript projects. Your work may differ.
- The Sonnet SWE-bench costs come from the first round only (`"pair":1`). Most of the second SymPy round ran in parallel folders, so I use that round only to count solved tasks.
- Web tools were off in every SWE-bench setup, stock included.
- The 31.8K and 11K tokens in the README are what `/context` shows in an empty folder ([stock](../bench/context/stock.md), [HalfToken](../bench/context/halftoken.md)). In the first SWE-bench round the first request, issue text included, had a median of 35,556 tokens in stock and 13,709 with HalfToken.
- SWE-bench issues are public and old; the model may have seen their fixes. That is the same for every setup.
- `concise` was picked from the single-setting test and then measured again in new runs; its table shows only the new runs.
- One Django bug (`xor-joins`) was never solved in any setup.
- I do not report time: many sessions ran at once.
- An earlier round on Claude Code 2.1.206 ([runs.ndjson](../bench/runs.ndjson)) gave the small-project bundle 37%. The newer version gives 23%, so expect these numbers to move with releases.

## Check it yourself

This spends real usage. You need Node 22 or newer, git, `patch` and [uv](https://github.com/astral-sh/uv). In the data, `slimskills` is HalfToken, `te` is TokenEconomizer and `max` the strictest settings.

```bash
git clone https://github.com/mertdurukan/halftoken && cd halftoken
```

A quick look, ten Django bugs, 20 sessions:

```bash
node bench/django/setup.mjs
```

```bash
node bench/run.mjs my-runs.ndjson --suite django --arms stock,slimskills --pairs 1
```

The headline, 94 SWE-bench tasks, 188 sessions, about $28 at list price:

```bash
python3 bench/swe/setup.py
```

```bash
node bench/swe/stream.mjs my-runs.ndjson --arms stock,slimskills
```

Either way, the result:

```bash
node bench/report.mjs my-runs.ndjson
```

| Runs | File |
|---|---|
| My own answer style | [screen-style.ndjson](../bench/screen-style.ndjson) |
| Haiku subagents | [screen-agents.ndjson](../bench/screen-agents.ndjson), [swe-builder.ndjson](../bench/swe-builder.ndjson) |
| Cheap first attempts, and HalfToken on the same days | [swe-cheap.ndjson](../bench/swe-cheap.ndjson), [swe-control.ndjson](../bench/swe-control.ndjson), result: `node bench/swe/escalate.mjs` |
| Codex | [screen-codex.ndjson](../bench/screen-codex.ndjson), run with [codex.mjs](../bench/codex.mjs) |
| Single settings on Django | [screen-django.ndjson](../bench/screen-django.ndjson) |
| Long session | [session.ndjson](../bench/session.ndjson), [final-session.ndjson](../bench/final-session.ndjson) |
| Session with breaks | [breaks.ndjson](../bench/breaks.ndjson), [final-breaks.ndjson](../bench/final-breaks.ndjson) |
| Language | [language.ndjson](../bench/language.ndjson), token counts: `node bench/language.mjs` |
| Default on ten Django bugs | [screen-tools.ndjson](../bench/screen-tools.ndjson) |
| SWE-bench, against TokenEconomizer | [swe-streams.ndjson](../bench/swe-streams.ndjson), run with [stream.mjs](../bench/swe/stream.mjs) after [setup.py](../bench/swe/setup.py) |
| Default with and without bundled skills | [swe-skills.ndjson](../bench/swe-skills.ndjson), without `bundledskills` is `slimconcise` |
| Default on Opus | [swe-opus.ndjson](../bench/swe-opus.ndjson) |
| Default on small projects and in a long session | [default-small.ndjson](../bench/default-small.ndjson), [default-session.ndjson](../bench/default-session.ndjson) |
| Borderline tasks, with and without `Concise` | [swe-concise.ndjson](../bench/swe-concise.ndjson) |
| Final test of `concise` | [final-django.ndjson](../bench/final-django.ndjson), [final-small.ndjson](../bench/final-small.ndjson) |

The Claude Code runs in one table: [halftoken-runs](https://huggingface.co/datasets/mertdurukan/halftoken-runs) on Hugging Face. All setups are in [bench/arms.mjs](../bench/arms.mjs). Measured a setting I missed, or got another result? Open an issue with your `.ndjson` file.

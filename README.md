# ccthrift

One command that makes Claude Code cheaper. One command to undo it. Every run behind the numbers is in this repo.

```bash
npx --allow-git=all github:mertdurukan/ccthrift
```

**Result on three small projects: 35% lower cost, 42% fewer tokens, the same 30 of 30 tasks solved.** Large projects gain less, see [Limits](#limits).

| Task | Setup | Passed | Cost | Cost change | Token change | Time change |
|---|---|---|---|---|---|---|
| billing-bug | stock | 10/10 | $0.106 median | – | – | – |
| billing-bug | all | 10/10 | $0.063 median | −40% | −26% | −12% |
| billing-bug | keep | 10/10 | $0.090 median | −15% | −8% | −7% |
| config-spec | stock | 10/10 | $0.206 median | – | – | – |
| config-spec | all | 10/10 | $0.150 median | −27% | −55% | −5% |
| config-spec | keep | 10/10 | $0.180 median | −13% | −27% | 0% |
| ledger-feature | stock | 10/10 | $0.134 median | – | – | – |
| ledger-feature | all | 10/10 | $0.074 median | −45% | −35% | −26% |
| ledger-feature | keep | 10/10 | $0.119 median | −11% | −7% | −9% |
| **all tasks** | stock | 30/30 | $4.45 sum | – | – | – |
| **all tasks** | all | 30/30 | $2.89 sum | −35% | −42% | −12% |
| **all tasks** | keep | 30/30 | $3.98 sum | −11% | −16% | +2% |

- **stock**: Claude Code as it ships.
- **all**: the default of this tool.
- **keep**: `--keep skills,subagents`, for people who need Claude to start those by itself.

`all` was cheaper in 30 of 30 matched runs (mean −37%, 95% interval −41% to −33%); `keep` in 26 of 30 (mean −11%, −14% to −8%).

npm 12 refuses to run packages from GitHub without `--allow-git=all`.

## What it changes

| Name | Change | What you give up |
|---|---|---|
| `skills` | denies the `Skill` tool | Claude no longer starts skills by itself; `/skill-name` still works |
| `subagents` | denies `Agent` and `Task` | Claude no longer starts subagents |
| `memory` | `CLAUDE_CODE_DISABLE_AUTO_MEMORY=1` | auto memory is not loaded or written; `CLAUDE.md` still is |
| `suggestions` | `CLAUDE_CODE_ENABLE_PROMPT_SUGGESTION=false` | the grayed-out next prompt |
| `rtk` | adds the [RTK](https://github.com/rtk-ai/rtk) hook, if `rtk` is installed | shell output reaches Claude compressed |
| `ponytail` | installs the [Ponytail](https://github.com/DietrichGebert/ponytail) plugin | Claude writes less code, in that plugin's style |

RTK and Ponytail are other people's projects; the credit for them is theirs.

Keep anything you need:

```bash
npx --allow-git=all github:mertdurukan/ccthrift --keep skills,subagents,memory
```

Go back:

```bash
npx --allow-git=all github:mertdurukan/ccthrift undo
```

It edits only `settings.json` in your Claude Code folder and writes down what it added in `ccthrift.json` next to it. Undo removes exactly that, and the plugin if this tool installed it; your other settings stay.

## Limits

- Three small tasks, one model (`claude-sonnet-5-6`), Claude Code 2.1.206, 24 December 2026. 
- Pilot on Django (Claude Code 2.1.358, one run each): the ten-bug session cost 11% less, and single bugs between 20% less and 51% more. The full measurement is still open.
- No run used a subagent or a skill, in any setup. If your work depends on them, use `keep`.
- `suggestions` is not part of the measured gain: suggestions are already off in `claude -p`, which the benchmark uses.
- The benchmark measures the methods together, not each one's share.
- Costs are computed from the token counts at list price ($2 input, $10 output, $0.10 cache read, $4 one-hour cache write per million), because Claude Code 2.1.206 did not know the price of this model yet. On a subscription they stand for usage, not money.

## Tried and left out

Measured earlier in a private setup, so take these as leads:

| Method | Cost | Why it is out |
|---|---|---|
| Denying 16 more built-in tools | +12% | cached tool definitions are cheap, and Claude took extra search turns |
| TokenEconomizer | +18% | nothing it learned in 10 sessions was used |
| Graphify code graph | −33% to +99% | the spread between runs was larger than any gain |
| Low effort | −1% | no real gain on a short task |

## Check it yourself

This spends real usage: the 90 runs above cost about $11 at list price.

```bash
git clone https://github.com/DietrichGebert/ponytail /tmp/ponytail
```

```bash
node bench/run.mjs my-runs.ndjson --suite small --arms stock,all --ponytail /tmp/ponytail
```

```bash
node bench/report.mjs my-runs.ndjson
```

Our runs: [bench/runs.ndjson](bench/runs.ndjson). A hidden check that the model never sees judges each task ([bench/tasks](bench/tasks)).

## License

MIT

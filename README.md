# ccthrift

One command that makes Claude Code cheaper. One command to undo it. Every run behind the numbers is in this repo.

```bash
npx --allow-git=all github:mertdurukan/ccthrift
```

**Result: 36% lower cost, 42% fewer tokens, the same 30 of 30 tasks solved.**

| Task | Setup | Passed | Cost | Cost change | Token change | Time change |
|---|---|---|---|---|---|---|
| billing-bug | stock | 10/10 | $0.183 median | – | – | – |
| billing-bug | keep | 10/10 | $0.155 median | −15% | −8% | −7% |
| billing-bug | all | 10/10 | $0.110 median | −40% | −26% | −12% |
| config-spec | stock | 10/10 | $0.340 median | – | – | – |
| config-spec | keep | 10/10 | $0.290 median | −15% | −27% | 0% |
| config-spec | all | 10/10 | $0.237 median | −30% | −55% | −5% |
| ledger-feature | stock | 10/10 | $0.221 median | – | – | – |
| ledger-feature | keep | 10/10 | $0.197 median | −11% | −7% | −9% |
| ledger-feature | all | 10/10 | $0.125 median | −43% | −35% | −26% |
| **all tasks** | stock | 30/30 | $7.41 sum | – | – | – |
| **all tasks** | keep | 30/30 | $6.58 sum | −11% | −16% | +2% |
| **all tasks** | all | 30/30 | $4.77 sum | −36% | −42% | −12% |

- **stock**: Claude Code as it ships.
- **all**: the default of this tool.
- **keep**: `--keep skills,subagents`, for people who need Claude to start those by itself.

`all` was cheaper in 30 of 30 matched runs (mean −37%, 95% interval −41% to −33%); `keep` in 26 of 30 (mean −12%, −15% to −8%).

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

- Three small tasks, one model (`claude-sonnet-5-6`), Claude Code 2.1.206, 24 December 2026. Large repositories and long sessions were not measured.
- No run used a subagent or a skill, in any setup. If your work depends on them, use `keep`.
- `suggestions` is not part of the measured gain: suggestions are already off in `claude -p`, which the benchmark uses.
- The benchmark measures the methods together, not each one's share.
- Costs are the list prices Claude Code reports. On a subscription they stand for usage, not money.

## Tried and left out

Measured earlier in a private setup, so take these as leads:

| Method | Cost | Why it is out |
|---|---|---|
| Denying 16 more built-in tools | +12% | cached tool definitions are cheap, and Claude took extra search turns |
| TokenEconomizer | +18% | nothing it learned in 10 sessions was used |
| Graphify code graph | −33% to +99% | the spread between runs was larger than any gain |
| Low effort | −1% | no real gain on a short task |

## Check it yourself

This spends real usage: the 90 runs above cost about $19 at list price.

```bash
git clone https://github.com/DietrichGebert/ponytail /tmp/ponytail
```

```bash
node bench/run.mjs my-runs.ndjson --ponytail /tmp/ponytail
```

```bash
node bench/report.mjs my-runs.ndjson
```

Our runs: [bench/runs.ndjson](bench/runs.ndjson). A hidden check that the model never sees judges each task ([bench/tasks](bench/tasks)).

## License

MIT

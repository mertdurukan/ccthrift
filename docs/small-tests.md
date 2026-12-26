# My 22% saving vanished on 73 other tasks

I have long been trying GitHub tools that promise to make Claude Code cheaper. The percentages in the READMEs were big. In my own workflow I didn't see them.

So I measured. [Ponytail](https://github.com/DietrichGebert/ponytail) reports 26% lower cost in its own benchmark. On my ten Django bugs I got +1%. [TokenEconomizer](https://github.com/microsoft/TokenEconomizer) reports 18 to 31%. On 94 SWE-bench tasks I got +3%. Both are within noise. That doesn't make them wrong: my model, versions and tasks were different.

Then I fell into the same trap with my own idea.

## The idea

Let a small model do the work. Haiku fixes the bug, Sonnet reviews the diff. I compared it with the same lean Claude Code setup without the small model. Every run was a real session, and hidden tests decided whether the bug was fixed.

| | 10 bugs, 3 runs each | 73 other tasks |
|---|---|---|
| Average cost change | **-22%** (-30 to -12) | **+18%** (+7 to +30) |
| Total spend | -25% | +2% |
| Solved, with / without Haiku | 27 / 26 of 30 | 58 / 60 of 73 |

## What fooled me

The interval looked safe: even its worst end was a 12% saving. But it only described those ten bugs. Running them three times told me how much they vary, not how other bugs behave.

And they weren't typical. Without Haiku, a typical one cost $0.13. A typical SWE-bench task cost $0.08. On the cheapest third of those tasks, Haiku added 39%. On the most expensive third I found no clear difference.

So handing over a small job may cost more than doing it. I can't prove that: I found the pattern afterwards, and the two projects behaved differently (Django +33%, SymPy +4%).

## What held up

Loading less. In an empty folder, Claude Code loads 31.8K tokens before you type. Turning off 20 rarely used tools and the bundled skills, and asking for shorter answers, brings that to 11K. Against stock Claude Code, cost fell 39% with Sonnet 5.6 and 20% with Opus 5.6.

It isn't free. You lose commands like `/code-review`, and Sonnet solved 138 of 188 attempts, against 142 for stock.

## The same model in another role

Then I tried Haiku as the main model instead of a helper. It works alone, and Sonnet gets a second try only where Haiku failed.

On 94 SWE-bench tasks, Haiku alone solved 67 and Sonnet 70. With the reruns it was 70 against 70, at 54% lower cost (-67 to -40).

After the first lesson, I read that carefully. Hidden tests told me what to rerun; your own tests may miss a bad fix. I added up separate runs instead of running the chain. And it narrowly missed the quality rule I had set in advance. So it's promising, not proven, and I haven't put it in my tool.

## What I do now

- Pick ideas on a few tasks, confirm them on different ones.
- Add tasks before adding repeats.
- Write down what counts as success before the runs.
- Report the average, the total and the solved count together.
- Publish the ideas that failed.

## Limits

These are benchmark tasks from two Python projects, not everyday chats. The Haiku setup also used its own answer style, so not all of the difference has to come from the small model. That test ended at 73 of 94 tasks, when three Haiku sessions ran into my 30-minute limit.

I'm the author of [HalfToken](https://github.com/mertdurukan/halftoken), which applies the settings that held up. See the [full tables](BENCHMARKS.md) and [all runs](https://huggingface.co/datasets/mertdurukan/halftoken-runs). If you get different numbers, I'd like to see them.

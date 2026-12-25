# Contributing

The most useful thing you can bring is a measurement: another model, another language, another kind of project.

1. Run the [benchmark](docs/BENCHMARKS.md#check-it-yourself) with `stock` and the setup you want to test, on the same tasks.
2. Open a [result issue](https://github.com/mertdurukan/halftoken/issues/new?template=result.yml) with the `.ndjson` file.

A setting becomes a default only if its 95% interval against stock Claude Code stays below zero and it does not clearly solve fewer tasks. New setups go in [bench/arms.mjs](bench/arms.mjs).

For code changes, run `npm test`. `undo` must give back exactly the settings the user had.

import assert from "node:assert/strict";
import { test } from "node:test";
import { run } from "../src/cli.js";
import { LedgerError } from "../src/errors.js";
import { Ledger } from "../src/ledger.js";
function ledger() {
  const made = new Ledger();
  made.open("cash");
  made.deposit("cash", 1000, "2026-05-01");
  return made;
}
test("withdraw refuses an overdraft", () => {
  const made = ledger();
  assert.throws(() => made.withdraw("cash", 1001, "2026-05-02"), LedgerError);
  assert.equal(made.balance("cash"), 1000);
});
test("report splits income and spending", () => {
  const made = ledger();
  run(made, "withdraw cash 2.50 2026-05-03");
  assert.equal(run(made, "report cash 2026-05"), "income: 10.00\nspending: -2.50\nnet: 7.50");
});

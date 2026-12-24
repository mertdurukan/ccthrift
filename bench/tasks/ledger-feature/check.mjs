import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";
const load = (name) => import(pathToFileURL(`${process.argv[2]}/src/${name}.js`));
const { Ledger } = await load("ledger"), { run } = await load("cli"), { LedgerError } = await load("errors"), { monthly } = await load("report");
const made = new Ledger();
made.open("cash"); made.open("bank"); made.deposit("cash", 1000, "2026-05-01");
made.transfer("cash", "bank", 400, "2026-05-02");
assert.equal(made.balance("cash"), 600); assert.equal(made.balance("bank"), 400);
for (const args of [["cash", "bank", 601, "2026-05-03"], ["cash", "nope", 1, "2026-05-03"], ["nope", "bank", 1, "2026-05-03"],
  ["cash", "bank", 0, "2026-05-03"], ["cash", "bank", -5, "2026-05-03"], ["cash", "bank", 1, "tomorrow"]]) {
  const count = made.entries.length;
  assert.throws(() => made.transfer(...args), LedgerError, args.join(" "));
  assert.equal(made.balance("cash"), 600, args.join(" ")); assert.equal(made.balance("bank"), 400);
  assert.equal(made.entries.length, count, args.join(" "));
}
const row = (account, label) => Object.fromEntries(monthly(made, account, "2026-05"))[label];
assert.equal(row("cash", "income"), 1000); assert.equal(row("cash", "spending"), 0);
assert.equal(row("cash", "transfer out"), -400); assert.equal(row("bank", "transfer in"), 400);
assert.equal(row("bank", "income"), 0); assert.equal(row("cash", "net"), 600);
assert.doesNotMatch(run(made, "transfer cash bank 1.00 2026-05-04"), /error|unknown/);
assert.equal(made.balance("bank"), 500);
assert.match(run(made, "transfer cash bank 99 2026-05-04"), /^error: /);

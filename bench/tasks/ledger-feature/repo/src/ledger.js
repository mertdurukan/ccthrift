import { LedgerError } from "./errors.js";
import { amount, day } from "./validate.js";
export class Ledger {
  #accounts = new Map();
  entries = [];
  open(name) {
    if (this.#accounts.has(name)) throw new LedgerError(`account exists: ${name}`);
    this.#accounts.set(name, 0);
  }
  balance(name) {
    if (!this.#accounts.has(name)) throw new LedgerError(`no such account: ${name}`);
    return this.#accounts.get(name);
  }
  deposit(name, cents, date) {
    this.#add({ type: "deposit", account: name, cents: amount(cents), date: day(date) });
  }
  withdraw(name, cents, date) {
    if (this.balance(name) < amount(cents)) throw new LedgerError(`not enough money in ${name}`);
    this.#add({ type: "withdrawal", account: name, cents: -cents, date: day(date) });
  }
  #add(entry) {
    this.#accounts.set(entry.account, this.balance(entry.account) + entry.cents);
    this.entries.push(entry);
  }
}

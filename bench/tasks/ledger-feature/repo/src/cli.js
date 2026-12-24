import { LedgerError } from "./errors.js";
import { monthly } from "./report.js";
const cents = (text) => Math.round(Number(text) * 100);
const money = (value) => (value / 100).toFixed(2);
const commands = {
  open: (ledger, [name]) => (ledger.open(name), `opened ${name}`),
  deposit: (ledger, [name, amount, date]) => (ledger.deposit(name, cents(amount), date), `${name}: ${money(ledger.balance(name))}`),
  withdraw: (ledger, [name, amount, date]) => (ledger.withdraw(name, cents(amount), date), `${name}: ${money(ledger.balance(name))}`),
  report: (ledger, [name, month]) => monthly(ledger, name, month).map(([label, value]) => `${label}: ${money(value)}`).join("\n"),
};
/** Runs one command line and returns what to print. */
export function run(ledger, line) {
  const [name, ...args] = line.trim().split(/\s+/);
  if (!Object.hasOwn(commands, name)) return `unknown command: ${name}`;
  try { return commands[name](ledger, args); }
  catch (error) {
    if (error instanceof LedgerError) return `error: ${error.message}`;
    throw error;
  }
}

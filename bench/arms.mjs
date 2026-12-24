// Every setup the benchmark can compare. `stock` is Claude Code as it ships; each other one changes only what is written here.
import { apply, METHODS } from "../ccthrift.mjs";

const methods = (...names) => {
  const settings = {};
  apply(settings, names);
  return { settings, ponytail: names.includes("ponytail") };
};
const settings = (value) => ({ settings: value });

export const ARMS = {
  stock: settings({}),
  stock2: settings({}), // the same again: how far two identical setups drift apart
  all: methods(...Object.keys(METHODS)),
  lean: settings({ outputStyle: "Concise", env: { CLAUDE_CODE_PROMPT_CACHE_TTL: "5m", CLAUDE_CODE_DISABLE_AUTO_MEMORY: "1" } }),
  // One method alone
  tools: methods("skills", "subagents"),
  memory: methods("memory"),
  rtk: methods("rtk"),
  ponytail: methods("ponytail"),
  ttl5m: settings({ env: { CLAUDE_CODE_PROMPT_CACHE_TTL: "5m" } }),
  bashcap: settings({ bashOutputMaxChars: 8000 }),
  concise: settings({ outputStyle: "Concise" }),
  medium: settings({ effortLevel: "medium" }),
  low: settings({ effortLevel: "low" }),
  compact: settings({ autoCompactWindow: 100000 }),
  haikuagents: settings({ env: { CLAUDE_CODE_SUBAGENT_MODEL: "haiku", CLAUDE_CODE_SUBAGENT_MODEL_FORCE: "1" } }),
  // The request in another language; "In" arms still work in English and only answer in that language
  turkish: { settings: {}, language: "tr" },
  chinese: { settings: {}, language: "zh" },
  turkishIn: { settings: {}, language: "tr", suffix: "Work in English: think, plan, write code, comments and commands in English. Write only your final answer in Turkish." },
};

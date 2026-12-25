// Every setup the benchmark can compare. `stock` is Claude Code as it ships; each other one changes only what is written here.
import { apply, METHODS } from "../halftoken.mjs";

const methods = (...names) => {
  const settings = {};
  apply(settings, names);
  return { settings, ponytail: names.includes("ponytail") };
};
const settings = (value) => ({ settings: value });
const slim = (deny = [], env = {}, more = {}) => settings({ permissions: { deny: [...METHODS.raretools.deny, ...deny] }, env, ...more });

export const ARMS = {
  stock: settings({}),
  stock2: settings({}), // the same again: how far two identical setups drift apart
  all: methods("skills", "subagents", "memory", "suggestions", "rtk", "ponytail"),
  lean: methods("cache5m", "concise", "memory"),
  // One method alone
  tools: methods("skills", "subagents"),
  memory: methods("memory"),
  rtk: methods("rtk"),
  ponytail: methods("ponytail"),
  ttl5m: methods("cache5m"),
  bashcap: settings({ bashOutputMaxChars: 8000 }),
  concise: methods("concise"),
  medium: settings({ effortLevel: "medium" }),
  low: settings({ effortLevel: "low" }),
  compact: settings({ autoCompactWindow: 100000 }),
  haikuagents: settings({ env: { CLAUDE_CODE_SUBAGENT_MODEL: "haiku", CLAUDE_CODE_SUBAGENT_MODEL_FORCE: "1" } }),
  slim: slim(),
  slimconcise: slim([], {}, { outputStyle: "Concise" }),
  slimskills: slim([], { CLAUDE_CODE_DISABLE_BUNDLED_SKILLS: "1" }, { outputStyle: "Concise" }),
  max: slim(["Agent", "Task", "Skill", "ToolSearch", "WebSearch", "WebFetch"], { CLAUDE_CODE_DISABLE_AUTO_MEMORY: "1" }, { outputStyle: "Concise", includeGitInstructions: false }),
  // TokenEconomizer with all three mechanisms on, and its tool list written without the one-hour wait (bench/swe/stream.mjs only)
  te: { settings: {}, te: { TE_MICROSKILLS: "on", TE_TOOLPRUNE: "auto", TE_TOOLPRUNE_QUIET_MINUTES: "0", TE_LOOPGUARD: "nudge", TE_FEEDBACK: "off" } },
  // The request in another language; "In" arms still work in English and only answer in that language
  turkish: { settings: {}, language: "tr" },
  chinese: { settings: {}, language: "zh" },
  turkishIn: { settings: {}, language: "tr", suffix: "Work in English: think, plan, write code, comments and commands in English. Write only your final answer in Turkish." },
};

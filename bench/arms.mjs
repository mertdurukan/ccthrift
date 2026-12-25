// Every setup the benchmark can compare. `stock` is Claude Code as it ships; each other one changes only what is written here.
import { appendFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { apply, METHODS } from "../halftoken.mjs";

const methods = (...names) => {
  const settings = {};
  apply(settings, names);
  return { settings, ponytail: names.includes("ponytail") };
};
const settings = (value) => ({ settings: value });
const slim = (deny = [], env = {}, more = {}) => settings({ permissions: { deny: [...METHODS.raretools.deny, ...deny] }, env, ...more });

const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");
const STYLE = read("styles/halftoken.md");
const SCOUT = "- Do not search or read code yourself first. Send the whole task to the `scout` agent, wait for its answer in the foreground, and work from the code it quotes. Open a file yourself only for lines it left out.\n";
const BUILDER = "- Do not search, read or edit code yourself first. Send the whole task, with every detail of the request, to the `builder` agent and wait for its answer in the foreground. Then review its diff as strictly as a maintainer would: is it the real cause, are sibling cases and callers covered, does it break existing behavior? Read only the code you need for that. Fix what is wrong yourself.\n";
/** Our own answer style. The runners write `files` into the project's .claude folder, where Claude Code looks for them. */
const styled = (style, files = {}) => ({ ...slim([], { CLAUDE_CODE_DISABLE_BUNDLED_SKILLS: "1" }, { outputStyle: "HalfToken" }), files: { "output-styles/halftoken.md": style, ...files } });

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
  noconcise: slim([], { CLAUDE_CODE_DISABLE_BUNDLED_SKILLS: "1" }), // slimskills with the normal answer style
  style: styled(STYLE),
  stylebare: styled(STYLE.replace("keep-coding-instructions: true", "keep-coding-instructions: false")),
  scout: styled(STYLE.replace("- Put everything", `${SCOUT}- Put everything`), { "agents/scout.md": read("agents/scout.md") }), // a Haiku subagent reads the code
  builder: styled(STYLE.replace("- Put everything", `${BUILDER}- Put everything`), { "agents/builder.md": read("agents/builder.md") }), // a Haiku subagent makes the change, the main model reviews it
  // HalfToken with a cheaper first attempt (bench/swe/stream.mjs only); bench/swe/escalate.mjs prices a rerun of its failures with slimskills
  cheaplow: { ...slim([], { CLAUDE_CODE_DISABLE_BUNDLED_SKILLS: "1" }, { outputStyle: "Concise" }), effort: "low" },
  cheaphaiku: { ...slim([], { CLAUDE_CODE_DISABLE_BUNDLED_SKILLS: "1" }, { outputStyle: "Concise" }), model: "claude-haiku-5-5", effort: "medium" },
  cheaphaikuhigh: { ...slim([], { CLAUDE_CODE_DISABLE_BUNDLED_SKILLS: "1" }, { outputStyle: "Concise" }), model: "claude-haiku-5-5" },
  max: slim(["Agent", "Task", "Skill", "ToolSearch", "WebSearch", "WebFetch"], { CLAUDE_CODE_DISABLE_AUTO_MEMORY: "1" }, { outputStyle: "Concise", includeGitInstructions: false }),
  // TokenEconomizer with all three mechanisms on, and its tool list written without the one-hour wait (bench/swe/stream.mjs only)
  te: { settings: {}, te: { TE_MICROSKILLS: "on", TE_TOOLPRUNE: "auto", TE_TOOLPRUNE_QUIET_MINUTES: "0", TE_LOOPGUARD: "nudge", TE_FEEDBACK: "off" } },
  // The request in another language; "In" arms still work in English and only answer in that language
  turkish: { settings: {}, language: "tr" },
  chinese: { settings: {}, language: "zh" },
  turkishIn: { settings: {}, language: "tr", suffix: "Work in English: think, plan, write code, comments and commands in English. Write only your final answer in Turkish." },
};

/** Puts an arm's own files into `repo`/.claude and keeps them out of git. */
export function install(repo, files) {
  for (const [path, text] of Object.entries(files ?? {})) {
    mkdirSync(dirname(join(repo, ".claude", path)), { recursive: true });
    writeFileSync(join(repo, ".claude", path), text);
  }
  if (files) appendFileSync(join(repo, ".git/info/exclude"), "\n.claude/\n");
}

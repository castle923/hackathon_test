// node .codex/team/team.test.mjs — checks the main-only guard for Main (Codex) and Claude workers.
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const GUARD = path.join(ROOT, ".claude", "hooks", "main-only.mjs");
const SUBS = path.join(ROOT, ".claude", "afk", "subagents.json");
const saved = fs.existsSync(SUBS) ? fs.readFileSync(SUBS) : null;

const run = (input, env = {}, host = "claude") => {
  const r = spawnSync(process.execPath, [GUARD, "tool", host], {
    input: JSON.stringify(input), encoding: "utf8", env: { ...process.env, AFK_ROLE: "", AFK_SCOPE: "", ...env },
  });
  return /"deny"/.test(r.stdout) ? "deny" : "allow";
};
const bash = (command) => ({ tool_name: "Bash", tool_input: { command } });
const edit = (file) => ({ tool_name: "Edit", tool_input: { file_path: path.join(ROOT, file) } });
const builder = { AFK_ROLE: "builder", AFK_SCOPE: "src/features/check,src/engine/rules.ts" };
const tester = { AFK_ROLE: "tester", AFK_SCOPE: "src/**/*.test.ts" };
const reviewer = { AFK_ROLE: "reviewer" };

const cases = [
  ["main: git push", bash("git push origin HEAD:main"), {}, "allow"],
  ["main: edit anywhere", edit("docs/TASKS.md"), {}, "allow"],
  ["builder: edit in scope", edit("src/features/check/Check.tsx"), builder, "allow"],
  ["builder: edit scoped file", edit("src/engine/rules.ts"), builder, "allow"],
  ["builder: edit out of scope", edit("src/engine/score.ts"), builder, "deny"],
  ["builder: edit TASKS", edit("docs/TASKS.md"), builder, "deny"],
  ["builder: npm run build", bash("npm run build"), builder, "allow"],
  ["builder: git status", bash("git status && git diff"), builder, "allow"],
  ["builder: git commit", bash("git add -A && git commit -m x"), builder, "deny"],
  ["builder: git -C push", bash("git -C . push origin main"), builder, "deny"],
  ["builder: gh pr create", bash("gh pr create --fill"), builder, "deny"],
  ["builder: npm install", bash("npm install zod"), builder, "deny"],
  ["builder: firebase deploy", bash("firebase deploy --only hosting"), builder, "deny"],
  ["builder: spawn worker", bash("node .codex/team/team.mjs spawn x builder"), builder, "deny"],
  ["builder: nested claude", bash("claude -p hi"), builder, "deny"],
  ["tester: test file", edit("src/engine/rules.test.ts"), tester, "allow"],
  ["tester: nested test file", edit("src/features/check/a/b.test.ts"), tester, "allow"],
  ["tester: source file", edit("src/engine/rules.ts"), tester, "deny"],
  ["tester: npm test", bash("npm test"), tester, "allow"],
  ["reviewer: edit", edit("src/engine/rules.ts"), reviewer, "deny"],
  ["reviewer: redirect", bash("echo x > notes.md"), reviewer, "deny"],
  ["reviewer: git diff", bash("git diff HEAD~1 2>&1"), reviewer, "allow"],
  ["reviewer: git stash", bash("git stash"), reviewer, "deny"],
  ["claude subagent (agent_id) edit", { ...edit("src/a.ts"), agent_id: "a1" }, {}, "deny"],
];

let fail = 0;
for (const [name, input, env, want] of cases) {
  const got = run(input, env);
  if (got !== want) fail++;
  console.log(`${got === want ? "ok  " : "FAIL"} ${name}: ${got}`);
}
// Codex native subagent tracking: write is refused while a subagent runs (agent_id never seen), allowed after it stops.
fs.rmSync(SUBS, { force: true });
spawnSync(process.execPath, [GUARD, "start", "codex"], { input: "{}" });
const during = run({ tool_name: "apply_patch", tool_input: {} }, {}, "codex");
spawnSync(process.execPath, [GUARD, "stop", "codex"], { input: "{}" });
const after = run({ tool_name: "apply_patch", tool_input: {} }, {}, "codex");
for (const [n, g, w] of [["codex: write while subagent runs", during, "deny"], ["codex: write after subagent stops", after, "allow"]]) {
  if (g !== w) fail++;
  console.log(`${g === w ? "ok  " : "FAIL"} ${n}: ${g}`);
}
if (saved) fs.writeFileSync(SUBS, saved); else fs.rmSync(SUBS, { force: true });
console.log(fail ? `${fail} failed` : "all passed");
process.exit(fail ? 1 : 0);

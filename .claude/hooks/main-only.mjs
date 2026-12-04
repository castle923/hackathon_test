// Only the MAIN agent (Codex, the orchestrator) may change the GitHub repository.
// "Change" = git/GitHub writes (add/commit/push/pull/merge/rebase/branch, gh pr/issue), deploys, package installs.
//
// Workers: Claude Code processes started by Main with `.codex/team/team.mjs spawn` carry AFK_ROLE:
//   builder / tester → may edit files only inside AFK_SCOPE (comma-separated paths); never git/gh writes, deploy, install
//   reviewer         → read and run only, no file changes at all
// Native subagents (Codex or Claude `agent_id`) are read/run only.
//
// Used by Codex (.codex/hooks.json) and Claude Code (.claude/settings.json); Antigravity uses ag.mjs,
// which imports isRepoWrite() from here.
//   node main-only.mjs tool  [codex|claude]   PreToolUse    → deny repo writes from subagents
//   node main-only.mjs start [codex|claude]   SubagentStart → remember the running subagent, tell it the rule
//   node main-only.mjs stop  [codex|claude]   SubagentStop  → forget it
//
// How a subagent is recognized:
//   1. The hook input carries `agent_id` (Codex PreToolUse schema; Claude Code subagent tool calls).
//   2. Fallback for Codex builds that do not send `agent_id` yet: while a subagent started by
//      SubagentStart is still running and `agent_id` has never been seen, a write cannot be attributed,
//      so it is refused and the main agent is told to retry after the subagent finishes.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

// Resolve the repo from this file's location, so it works whatever cwd Codex or Claude uses.
const AFK_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "afk");
const readJSON = (f, d) => { try { return JSON.parse(fs.readFileSync(f, "utf8")); } catch { return d; } };
const writeJSON = (f, o) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, JSON.stringify(o, null, 2)); };
async function readStdin() {
  if (process.stdin.isTTY) return {};
  let s = "";
  for await (const c of process.stdin) s += c;
  try { return JSON.parse(s || "{}"); } catch { return {}; }
}

const FILE = path.join(AFK_DIR, "subagents.json");
const TTL_MS = 20 * 60000; // a subagent that never reported SubagentStop is forgotten after 20 minutes

const GIT_WRITE = /\bgit\s+(?:(?:-C|-c)\s+\S+\s+|--?[\w-]+(?:=\S+)?\s+)*(add|am|apply|branch|checkout|cherry-pick|clean|commit|config|merge|mv|pull|push|rebase|reset|restore|revert|rm|stash|switch|tag|update-ref|worktree)\b/i;
const GH_WRITE = /\bgh\s+(pr\s+(create|merge|close|reopen|edit|comment|review|ready|checkout)|issue\s+(create|comment|edit|close|reopen|delete)|release|repo|api|label|secret|variable|workflow\s+run)\b/i;
const DEPLOY = /\b(firebase\s+deploy|gcloud\s+(run\s+deploy|app\s+deploy|builds))\b/i;
const PKG = /\b(npm|pnpm|yarn|bun)\s+(i|install|add|remove|uninstall|update|upgrade)\b/i;
const FILE_CMD = /(^|[\s;&|(])(rm|mv|cp|del|erase|rmdir|mkdir|touch|tee|Remove-Item|Move-Item|Copy-Item|Rename-Item|New-Item|Set-Content|Add-Content|Out-File|Clear-Content)\b|\bsed\s+-i\b/i;
const REDIRECT = /(^|[^0-9&<>])>>?\s*(?!\s*(&?[12]\b|\/dev\/null\b|\$null\b|NUL\b))\S/i;

/** Does this command line change the repository or its files? */
export function isWriteCommand(cmd = "") {
  const c = String(cmd);
  return GIT_WRITE.test(c) || GH_WRITE.test(c) || DEPLOY.test(c) || PKG.test(c) || FILE_CMD.test(c) || REDIRECT.test(c);
}

/** Codex/Claude tool call → is it a repository write? */
export function isRepoWrite(toolName = "", toolInput = {}) {
  const t = String(toolName);
  if (/^(apply_patch|Edit|Write|MultiEdit|NotebookEdit)$/i.test(t)) return true;
  if (/^(Bash|PowerShell|shell|exec_command|local_shell|unified_exec)$/i.test(t)) {
    const cmd = Array.isArray(toolInput?.command) ? toolInput.command.join(" ") : toolInput?.command ?? toolInput?.cmd ?? "";
    return isWriteCommand(cmd);
  }
  return false;
}

export const SUBAGENT_RULE =
  "너는 병렬로 실행되는 서브에이전트다. 저장소를 수정하지 않는다: 파일 생성·수정·삭제, git add/commit/push/pull/merge/rebase/branch, gh pr·issue 쓰기, 배포, 패키지 설치 모두 금지(훅이 막는다). " +
  "읽기, 빌드·테스트 실행, 조사만 하고 결과(고칠 파일·줄·이유)를 부모(메인) 에이전트에게 보고하라. 커밋과 푸시는 메인 에이전트만 한다.";

function load(now) {
  const st = readJSON(FILE, { active: {}, agentIdSeen: false });
  st.active ||= {};
  for (const [id, t] of Object.entries(st.active)) if (now - t > TTL_MS) delete st.active[id];
  return st;
}

const REPO = path.resolve(AFK_DIR, "..", "..");
// "src/**/*.test.ts" → regex; ** crosses folders, * stays inside one
const globRe = (g) => new RegExp("^" + g.split("**").map((part) => part.split("*").map((x) => x.replace(/[.+?^${}()|[\]\\]/g, "\\$&")).join("[^/]*")).join(".*") + "$");
const ORCHESTRATION = /(team\.mjs|ag\.mjs|afk\.mjs|afk-toggle\.mjs)|(^|[\s;&|(])claude(\.exe)?\s+(-p|--print)\b/i;

/** Rules for a Claude worker started by Main (AFK_ROLE = builder | tester | reviewer). */
export function workerCheck(role, toolName = "", toolInput = {}, scopeEnv = process.env.AFK_SCOPE || "") {
  const t = String(toolName);
  const scope = String(scopeEnv).split(",").map((s) => s.trim().replace(/\\/g, "/").replace(/^\.\//, "").replace(/\/+$/, "")).filter(Boolean);
  const who = `[main-only] 너는 작업자(${role})다.`;
  if (/^(Bash|PowerShell)$/i.test(t)) {
    const cmd = String(toolInput?.command ?? "");
    if (GIT_WRITE.test(cmd) || GH_WRITE.test(cmd)) return `${who} git·GitHub 쓰기(add/commit/push/pull/merge/rebase/checkout/stash, gh pr·issue)는 메인(Codex)만 한다. 변경 내용을 보고서 CHANGED·NEXT에 적고 멈춰라.`;
    if (DEPLOY.test(cmd)) return `${who} 배포는 메인만 한다. 보고서 NEXT에 적어라.`;
    if (PKG.test(cmd)) return `${who} 패키지 설치·제거는 메인만 한다. 필요한 패키지와 이유를 보고서 NEXT에 적어라.`;
    if (ORCHESTRATION.test(cmd)) return `${who} 작업자는 다른 에이전트를 띄우거나 AFK 상태를 바꾸지 않는다.`;
    if (role === "reviewer" && (FILE_CMD.test(cmd) || REDIRECT.test(cmd))) return `${who} 리뷰어는 파일을 바꾸지 않는다. 고칠 곳(파일:줄, 이유)을 보고하라.`;
    return null;
  }
  if (/^(Edit|Write|MultiEdit|NotebookEdit)$/i.test(t)) {
    if (role === "reviewer") return `${who} 리뷰어는 파일을 고치지 않는다. 고칠 곳(파일:줄, 이유)을 보고하라.`;
    const abs = path.resolve(REPO, String(toolInput?.file_path ?? toolInput?.notebook_path ?? ""));
    const rel = path.relative(REPO, abs).replace(/\\/g, "/");
    if (rel.startsWith("..") || path.isAbsolute(rel)) return `${who} 저장소 밖 파일은 고치지 않는다.`;
    const ok = scope.some((s) => rel === s || rel.startsWith(s + "/") || (s.includes("*") && globRe(s).test(rel)));
    if (!ok) return `${who} ${rel}은(는) 내 SCOPE(${scope.join(", ") || "없음"}) 밖이다. 다른 작업자·메인 영역이니 고치지 말고 필요한 변경을 보고서 NEXT에 적어라.`;
    return null;
  }
  return null;
}

function workerGuard(role, input, print) {
  const why = workerCheck(role, input.tool_name, input.tool_input);
  if (why) print({ hookSpecificOutput: { hookEventName: "PreToolUse", permissionDecision: "deny", permissionDecisionReason: why } });
  process.exit(0);
}

async function main() {
  const [mode = "tool", host = "codex"] = process.argv.slice(2);
  const input = await readStdin();
  const now = Date.now();
  const st = load(now);
  const agentId = typeof input.agent_id === "string" && input.agent_id ? input.agent_id : null;
  const print = (o) => { process.stdout.write(JSON.stringify(o)); process.exit(0); };

  if (mode === "start") {
    st.active[agentId || `anon-${now}`] = now;
    writeJSON(FILE, st);
    print({ hookSpecificOutput: { hookEventName: "SubagentStart", additionalContext: SUBAGENT_RULE } });
  }

  if (mode === "stop") {
    if (agentId && st.active[agentId]) delete st.active[agentId];
    else {
      const oldest = Object.entries(st.active).sort((a, b) => a[1] - b[1])[0];
      if (oldest) delete st.active[oldest[0]];
    }
    writeJSON(FILE, st);
    print({});
  }

  // mode === "tool" (PreToolUse)
  if (agentId) st.agentIdSeen = true;
  writeJSON(FILE, st);
  const role = (process.env.AFK_ROLE || "").toLowerCase();
  if (role && !agentId) workerGuard(role, input, print);
  if (!isRepoWrite(input.tool_name, input.tool_input)) process.exit(0); // not a write → no opinion

  const deny = (reason) => print({ hookSpecificOutput: { hookEventName: "PreToolUse", permissionDecision: "deny", permissionDecisionReason: reason } });
  if (agentId) deny(`[main-only] ${SUBAGENT_RULE}`);
  const running = Object.keys(st.active).length;
  if (host === "codex" && running > 0 && !st.agentIdSeen) {
    deny(`[main-only] 서브에이전트 ${running}개가 실행 중이라 이 저장소 수정이 메인 에이전트의 것인지 확인할 수 없다. ` +
      "메인 에이전트라면 서브에이전트 결과를 받은 뒤 다시 실행하라. 서브에이전트라면 수정하지 말고 결과만 부모에게 보고하라.");
  }
  process.exit(0); // main agent → allowed
}

if (import.meta.url === pathToFileURL(process.argv[1] || "").href) await main();

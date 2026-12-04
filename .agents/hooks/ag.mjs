// Antigravity adapter for the AFK harness. Antigravity runs this from .agents/hooks.json.
// It reuses the Claude hooks in .claude/hooks (same TASKS/TEAM/PROGRESS rules) and translates their output
// into Antigravity's hook contract (https://antigravity.google/docs/hooks).
//   session  (SessionStart)   → inject clock, queue and team status
//   turn     (PreInvocation)  → inject the clock line only when the phase changes
//   tool     (PreToolUse)     → auto-approve normal work, hard-deny dangerous or human-only actions
//   stop     (Stop)           → keep working while AFK/TASKS say so (same caps as the Claude Stop hook)
// CLI: node .agents/hooks/ag.mjs on|off|status   (AFK flag, shared with Claude Code; on/off also reset the main agent)
//
// Main-agent-only writes: Antigravity's PreToolUse input has no parent/subagent field, only conversationId.
// The first conversation that calls a tool after `on`/`off` becomes the MAIN agent (the owner). Any other
// conversation (a subagent from invoke_subagent, swarm worker, …) may read and run, but may not change the
// repository (same rule as .claude/hooks/main-only.mjs for Codex and Claude Code). Ownership moves to another
// conversation only after the owner has been idle for 10 minutes and has not just launched subagents.
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { isWriteCommand, SUBAGENT_RULE } from "../../.claude/hooks/main-only.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const HOOKS = path.join(ROOT, ".claude", "hooks");
const AFK_DIR = path.join(ROOT, ".claude", "afk");
const FLAG = path.join(AFK_DIR, "AFK_ON");
const AG_STATE = path.join(AFK_DIR, "ag-state.json");
const env = { ...process.env, CLAUDE_PROJECT_DIR: ROOT };
const mode = (process.argv[2] || "").toLowerCase();

const node = (script, args = [], stdin = "{}") => {
  const r = spawnSync(process.execPath, [path.join(HOOKS, script), ...args], {
    cwd: ROOT, env, input: stdin, encoding: "utf8", timeout: 20000,
  });
  return (r.stdout || "").trim();
};
const readJSON = (f, d) => { try { return JSON.parse(fs.readFileSync(f, "utf8")); } catch { return d; } };
const writeJSON = (f, o) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, JSON.stringify(o, null, 2)); };
const out = (o) => { process.stdout.write(JSON.stringify(o)); process.exit(0); };
const inject = (text) => out(text ? { injectSteps: [{ systemMessage: { systemMessage: text } }] } : {});
async function readInput() {
  if (process.stdin.isTTY) return {};
  let s = "";
  for await (const c of process.stdin) s += c;
  try { return JSON.parse(s || "{}"); } catch { return {}; }
}

// ---- CLI: AFK on/off/status (same flag as Claude's /afk) ----
if (["on", "off", "status"].includes(mode)) {
  if (mode !== "status") { const s = readJSON(AG_STATE, {}); delete s.owner; delete s.subUntil; writeJSON(AG_STATE, s); }
  const owner = readJSON(AG_STATE, {}).owner;
  process.stdout.write(node("afk-toggle.mjs", [mode]) + (owner ? ` | main=${owner.id}` : " | main=(다음에 도구를 쓰는 대화)") + "\n");
  process.exit(0);
}

const input = await readInput();
const afkOn = () => fs.existsSync(FLAG);

// ---- SessionStart ----
if (mode === "session") {
  const st = readJSON(AG_STATE, {});
  // A new human conversation resets the Stop caps, like a human prompt does in Claude Code.
  const cs = readJSON(path.join(AFK_DIR, "state.json"), null);
  if (cs && !afkOn()) writeJSON(path.join(AFK_DIR, "state.json"), { ...cs, continues: 0, sameCount: 0, idle: 0, lastTask: null });
  const clock = node("afk-clock.mjs");
  const team = node("team-sync.mjs");
  writeJSON(AG_STATE, { ...st, phase: clock.match(/단계=(\w+)/)?.[1] ?? null });
  inject([clock, team, "규칙: AGENTS.md. 질문하지 말고 docs/TASKS.md의 내 파트 항목을 위에서부터 처리한다."].filter(Boolean).join("\n"));
}

// ---- PreInvocation: only when the phase changes (AFK → FREE, feature freeze, …) ----
if (mode === "turn") {
  const clock = node("afk-clock.mjs");
  const phase = clock.match(/단계=(\w+)/)?.[1] ?? null;
  const st = readJSON(AG_STATE, {});
  // A new human message (AFK off) resets the Stop caps, like UserPromptSubmit does in Claude Code.
  const said = String(input.lastUserInput ?? "");
  if (said && said !== st.lastUserInput && !afkOn()) {
    const sf = path.join(AFK_DIR, "state.json");
    const cs = readJSON(sf, null);
    if (cs) writeJSON(sf, { ...cs, continues: 0, sameCount: 0, idle: 0, lastTask: null });
  }
  writeJSON(AG_STATE, { ...st, phase, lastUserInput: said || st.lastUserInput });
  if (phase === st.phase) out({});
  inject(clock);
}

// ---- PreToolUse ----
if (mode === "tool") {
  const name = input.toolCall?.name || "";
  const args = input.toolCall?.args || {};
  const deny = (reason) => out({ decision: "deny", reason });

  // Who is calling: the main agent (owner) or a parallel subagent?
  const now = Date.now();
  const conv = String(input.conversationId || "");
  const ag = readJSON(AG_STATE, {});
  let isMain = true;
  if (conv) {
    const o = ag.owner;
    const ownerIdle = !o || (now - o.at > 10 * 60000 && !(ag.subUntil > now));
    if (!o || o.id === conv || ownerIdle) ag.owner = { id: conv, at: now };
    else isMain = false;
    if (isMain && name === "invoke_subagent") ag.subUntil = now + 30 * 60000;
    writeJSON(AG_STATE, ag);
  }
  if (name === "invoke_subagent") {
    const subs = Array.isArray(args.Subagents) ? args.Subagents : [];
    if (subs.some((s) => /^(branch|share)$/i.test(String(s?.Workspace || "")))) {
      deny("서브에이전트는 Workspace를 inherit으로만 띄운다(branch·share는 저장소에 브랜치·작업 트리를 만든다). 서브에이전트는 읽기·실행·보고만 한다.");
    }
  }
  if (!isMain) {
    const cmd = String(args.CommandLine || "");
    if (["write_file", "edit_file"].includes(name)) deny(`[main-only] ${SUBAGENT_RULE}`);
    if (name === "run_command" && (isWriteCommand(cmd) || /ag\.mjs/.test(cmd))) deny(`[main-only] ${SUBAGENT_RULE}`);
  }

  const human = (what) => deny(`${what}은(는) 사람 몫이다. 실행하지 말고 docs/PROGRESS.md의 HUMAN QUEUE에 해결 제안서(문제/시도/사람이 실행할 명령/소요 시간/영향)로 올린 뒤 우회해서 다음 작업을 계속하라.`);

  if (name === "ask_question") {
    if (afkOn() || /단계=AFK/.test(node("afk-clock.mjs"))) {
      deny("AFK 중에는 사람이 답할 수 없다. 질문하지 말고 합리적 기본값을 골라 docs/PROGRESS.md Decisions에 한 줄 남긴 뒤 계속하라.");
    }
    out({ decision: "allow" });
  }

  const p = String(args.Path || args.path || "").replace(/\\/g, "/");
  const secretPath = /(^|\/)\.env(\.(?!example$)[^/]*)?$|\.pem$|service-account[^/]*\.json$/i;
  if (["read_file", "write_file", "edit_file"].includes(name)) {
    if (secretPath.test(p)) deny("비밀 파일(.env, 키)은 읽거나 쓰지 않는다. 변수 이름만 .env.example에 둔다.");
    out({ decision: "auto_approve" });
  }

  if (name === "run_command") {
    const c = String(args.CommandLine || "");
    const rules = [
      [/git\s+push\b[^\n]*(\s--force\b|\s-f\b|\s--force-with-lease\b|\s\+\S|\s--delete\b|\s-d\b)/i, "강제 푸시·원격 브랜치 삭제 금지"],
      [/git\s+(reset\s+--hard|clean\b)/i, "git reset --hard / git clean 금지"],
      [/git\s+branch\s+-D\b/i, "브랜치 강제 삭제 금지"],
      [/rm\s+-rf?\s+(\/|~|\.git\b|\*)|Remove-Item\b[^\n]*(\.git\b|\s[A-Z]:\\?\s*$|\s~)/i, "저장소·홈·루트 삭제 금지"],
      [/gh\s+(pr\s+merge\b[^\n]*--admin|repo\s+(delete|edit)|api\b)/i, "gh 관리자 병합·저장소 변경·api 호출 금지"],
      [/gcloud\s+(projects\s+delete|billing)\b/i, "GCP 프로젝트 삭제·결제 변경 금지"],
      [/firebase\s+(projects:delete|hosting:disable|use\s+--add)\b/i, "Firebase 프로젝트 변경 금지"],
      [/(cat|type|Get-Content|gc)\s+[^\n|]*\.env(\.(?!example)\w+)?(\s|$)/i, "비밀 파일 출력 금지"],
    ];
    for (const [re, why] of rules) if (re.test(c)) deny(`${why}. 다른 방법으로 진행하라(CLAUDE.md §4-9, §4-10).`);
    if (/(gcloud|firebase|gh|npm|npx)\s+(auth\s+)?login\b|gcloud\s+auth\b|gh\s+auth\b/i.test(c)) human("로그인·인증");
    if (/gcloud\s+(run\s+deploy|services\s+enable|builds|compute|sql|functions)\b/i.test(c)) human("비용이 드는 GCP 배포·리소스 생성");
    if (/firebase\s+deploy\b/i.test(c) && !/--only\s+hosting\b/i.test(c)) human("Hosting 외 Firebase 배포");
    out({ decision: "auto_approve" });
  }

  out({ decision: "auto_approve" });
}

// ---- Stop ----
if (mode === "stop") {
  const reason = input.terminationReason || "";
  if (["USER_CANCELED", "ERROR"].includes(reason)) out({ decision: "stop" });
  // Subagents report back and stop; only the main agent is kept working on TASKS.
  const owner = readJSON(AG_STATE, {}).owner;
  if (owner && input.conversationId && owner.id !== input.conversationId) out({ decision: "stop" });
  const res = node("afk-continue.mjs", [], JSON.stringify(input));
  let verdict = null;
  try { verdict = JSON.parse(res); } catch {}
  if (verdict?.decision !== "block") out({ decision: "stop" });
  const team = node("team-sync.mjs");
  out({ decision: "continue", reason: [verdict.reason, team].filter(Boolean).join("\n") });
}

out({});

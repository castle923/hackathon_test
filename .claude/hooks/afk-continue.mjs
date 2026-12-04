// Stop hook: keeps Claude working (1) while AFK mode is ON, or (2) — when config.untilDeliverable — until a
// judge-visible deliverable exists (app code + deployed demo URL in README), even with AFK off.
// Safety valves: deadline passed, continue cap (reset on every human prompt), same-task repeat cap.
import fs from "node:fs";
import { clock, tasks, deliverable, FLAG, STATE, readJSON, writeJSON, readStdin, AFK_DIR } from "./lib.mjs";
import path from "node:path";
if (process.env.AFK_ROLE) process.exit(0); // Claude worker started by Main: no git sync, stop when its task is done

await readStdin();
const cfg = readJSON(path.join(AFK_DIR, "config.json"), {});
const afkOn = fs.existsSync(FLAG);
const d = deliverable();
const untilDeliverable = cfg.untilDeliverable !== false && !d.ready;
if (!afkOn && !untilDeliverable) process.exit(0); // AFK off and deliverable exists → normal stop
const c = clock();
const t = tasks();
const st = readJSON(STATE, { continues: 0, lastTask: null, sameCount: 0 });

const allow = (why) => {
  writeJSON(STATE, { ...st, stoppedBecause: why, at: c.now });
  process.stderr.write(`[AFK] stop allowed: ${why}\n`);
  process.exit(0);
};

if (c.phase === "CLOSED" && !c.practice) allow("제출 마감 이후");
if (!t.exists) allow("docs/TASKS.md 없음");
if (st.continues >= (cfg.maxAutoContinues ?? 60)) allow("자동 계속 횟수 상한 도달");

if (t.open.length === 0) {
  if (d.ready) {
    // Deliverable exists: one nudge to self-judge and refill, then let it stop.
    if (st.lastTask === "__EMPTY__") allow("TASKS 모두 완료, 심사 결과물 있음");
    writeJSON(STATE, { ...st, continues: st.continues + 1, lastTask: "__EMPTY__", sameCount: 0 });
    out(`${c.line}
내 파트 TASKS가 모두 끝났다. judge-engineer 관점으로 데모 핵심 경로(${d.url})를 직접 실행해 검증하고, 심사 기준(A 작동·B 확장성·C 생산성·D 주제)에서 가장 약한 부분을 보완할 작업 3–5개를 TASKS.md에 추가한 뒤 계속 진행하라. 추가할 게 정말 없으면 PROGRESS.md에 요약을 남기고 종료해도 된다.`);
  }
  // No deliverable yet: never idle. Rotate through ways to move the team toward one.
  const idle = (st.idle ?? 0) + 1;
  // Nothing actionable for a full rotation twice (e.g. only a human login/deploy is left): stop burning tokens.
  if (idle > (cfg.maxIdleChecks ?? 10)) allow(`할 일 없는 점검 ${idle - 1}회 연속: 사람 조치(HUMAN QUEUE) 대기 중. 결과물 없음: ${d.missing.join(", ")}`);
  writeJSON(STATE, { ...st, continues: st.continues + 1, lastTask: "__IDLE__", sameCount: 0, idle });
  const steps = [
    "/sync 를 실행하라: 받아오기 → 팀원 커밋 리뷰 → 부족한 파트를 TEAM.md에 코멘트 → 나에게 온 코멘트 처리 → 푸시.",
    "심사 결과물을 막고 있는 것이 무엇인지 찾아라(위 '없음' 목록, TASKS의 [!], 대기 중인 다른 파트). 결과물에 직결되는 것(데모 경로 버그·연결·배포·검증·README 근거)만 TASKS.md에 [P#]로 추가하고 바로 시작하라. 새 기능은 만들지 말고 TASKS.md `## Backlog`에 `- 💡`로만 적어라(스코프 동결, CLAUDE.md §4-12).",
    "막힌 다른 파트가 있으면 CLAUDE.md §4-10대로 도와라: 담당자에게 코멘트하고, 10분 넘게 진척이 없으면 `team/<내이름>/<주제>` 브랜치로 구현해 PR을 열고 TEAM.md에 알린 뒤, 응답이 없으면 데모를 깨지 않는 선에서 병합하라.",
    "judge-engineer 에이전트(또는 /judge)로 현재 상태를 채점하고, 가장 약한 항목 중 기존 기능의 완성도·버그·문서로 해결되는 것만 TASKS.md에 추가하고 진행하라. 새 기능 제안은 Backlog로.",
    "정말로 팀원 작업만 기다리는 상태라면 `sleep 120` 후 `node .claude/hooks/team-sync.mjs --force`로 새 커밋을 확인하라(최대 5번). 새 커밋이 오면 바로 리뷰·연결하라.",
  ];
  out(`${c.line}
📦 심사 결과물이 아직 없다(없음: ${d.missing.join(", ")}). 결과물이 생길 때까지 멈추지 않는다. 사람에게 묻지 말고 스스로 판단하라.
내 파트 TASKS는 비어 있다. 이번에 할 일 (${idle}번째 점검): ${steps[(idle - 1) % steps.length]}
한 일은 PROGRESS.md 로그에 한 줄 남겨라.`);
}

const next = t.open[0];
const sameCount = st.lastTask === next ? st.sameCount + 1 : 0;
writeJSON(STATE, { ...st, continues: st.continues + 1, lastTask: next, sameCount, idle: 0 });

const why = afkOn ? "AFK 모드: 사람은 키보드를 쓸 수 없다." : `📦 심사 결과물이 아직 없다(없음: ${d.missing.join(", ")}). 결과물이 생길 때까지 멈추지 않는다.`;
let msg = `${c.line}\n${why} 질문하지 말고 계속 진행하라. 남은 작업 ${t.open.length}개(완료 ${t.done}, 막힘 ${t.blocked}).\n다음 작업: "${next}"\n끝나면 TASKS.md에서 [x]로 바꾸고, PROGRESS.md 로그에 한 줄 남기고, 동작을 확인한 뒤 커밋하라. 커밋 후 /sync quick 으로 팀원 작업을 받아오고 공유하라. docs/TEAM.md에 나/전체 대상 열린 코멘트가 있으면 다음 작업보다 먼저 본다.`;
if (sameCount >= (cfg.maxSameTaskRepeats ?? 4)) {
  msg += `\n⚠️ 이 작업에서 ${sameCount}번 연속 멈췄다. 지금 [!]로 바꾸고 사유를 적은 뒤, 필요한 사람 조치는 PROGRESS.md HUMAN QUEUE에 넣고 다음 작업으로 넘어가라.`;
}
if (c.phase === "SUBMIT") msg += `\n⚠️ 코드 프리즈 구간이다. 데모를 깨뜨릴 수 있는 변경은 하지 말고 README·제출물 정리를 우선하라.`;
out(msg);

function out(reason) {
  process.stdout.write(JSON.stringify({ decision: "block", reason }));
  process.exit(0);
}

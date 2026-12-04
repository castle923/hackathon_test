import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { execSync } from "node:child_process";

const repo = fileURLToPath(new URL("../../", import.meta.url));
const kst = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Seoul", year: "numeric", month: "2-digit", day: "2-digit",
  hour: "2-digit", minute: "2-digit", hourCycle: "h23",
});
const minutes = (time) => {
  const [hour, minute] = time.split(":").map(Number);
  return hour * 60 + minute;
};

function clock(now, schedule) {
  const { year, month, day, hour, minute } = Object.fromEntries(
    kst.formatToParts(now).map(({ type, value }) => [type, value]),
  );
  const date = [year, month, day].join("-");
  const time = [hour, minute].join(":");
  const current = minutes(time);
  const eventDay = date === schedule.eventDate;
  const windows = schedule.sessions.map(([start, end]) =>
    [minutes(start), Math.min(minutes(end), minutes(schedule.featureFreeze))]);
  const window = eventDay && windows.find(([start, end]) => start - 2 <= current && current < end);
  let phase = "PREP";
  if (!eventDay) phase = "OFF_DAY";
  else if (current >= minutes(schedule.deadline)) phase = "CLOSED";
  else if (current >= minutes(schedule.codeFreeze)) phase = "SUBMIT";
  else if (window && current >= window[0]) phase = "AFK";
  else if (current >= windows[0][1]) phase = "FREE";
  else if (current >= minutes(schedule.kickoff)) phase = "KICKOFF";
  return { eventDay, window, current, line: date + " " + time + " KST | " + phase + " | 제출 마감 " + schedule.deadline };
}

function readText(file) {
  try {
    return fs.readFileSync(file, "utf8");
  } catch (error) {
    if (error.code === "ENOENT") return null;
    throw error;
  }
}

// Part ("P1".."P9") of the current git user, from the docs/TEAM.md owner table.
function myPart(root) {
  try {
    const me = execSync("git config user.name", { cwd: root, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim().toLowerCase();
    if (!me) return null;
    for (const line of (readText(path.join(root, "docs", "TEAM.md")) ?? "").split(/\r?\n/)) {
      const cells = line.split("|").map((cell) => cell.trim());
      if (cells.length < 4 || !cells[1].toLowerCase().split("/").map((n) => n.trim()).includes(me)) continue;
      const part = cells[2].match(/^P\d/i);
      if (part) return part[0].toUpperCase();
    }
  } catch {}
  return null;
}

// Items tagged "[P2] ..." belong to that part only; untagged items are for everyone.
function readQueue(root) {
  const mine = myPart(root);
  const lines = (readText(path.join(root, "docs", "TASKS.md")) ?? "").split(/\r?\n/);
  let fence = null;
  const queue = [];
  for (const line of lines) {
    const marker = line.match(/^ {0,3}(\x60{3,}|~{3,})(.*)$/);
    if (marker) {
      if (!fence) fence = marker[1];
      else if (marker[1][0] === fence[0] && marker[1].length >= fence.length && !marker[2].trim()) fence = null;
      continue;
    }
    if (fence) continue;
    const item = line.match(/^ {0,3}- \[([ xX!])\]\s+(\S.*)$/);
    const tag = item?.[2].match(/^\[(P\d)\]/i);
    if (tag && tag[1].toUpperCase() !== mine) continue;
    if (item) queue.push({ status: item[1], text: item[2].trim() });
  }
  return queue;
}

export function run(mode, input = {}, { root = repo, now = new Date() } = {}) {
  const schedule = JSON.parse(fs.readFileSync(path.join(root, ".codex", "afk", "schedule.json"), "utf8"));
  const c = clock(now, schedule);
  const stateDir = path.join(root, ".afk-codex");
  const stateFile = path.join(stateDir, "state.json");
  const queue = readQueue(root);
  const open = queue.filter(({ status }) => status === " ");
  const command = mode === "prompt" && typeof input.prompt === "string"
    ? /^\$afk(?:\s+(on|off|status|practice))?$/.exec(input.prompt.trim())
    : null;
  const action = command && typeof input.session_id === "string" && input.session_id
    ? command[1] || "on"
    : null;

  function readState() {
    const raw = readText(stateFile);
    try {
      return JSON.parse(raw);
    } catch {
      return null;
    }
  }

  const isActive = (state) => state && typeof state.owner === "string" &&
    Number.isFinite(state.expiresAt) && state.expiresAt > now.getTime() &&
    Number.isInteger(state.continues) && state.continues >= 0 &&
    Number.isInteger(state.sameCount) && state.sameCount >= 0;
  const save = (state) => fs.writeFileSync(stateFile, JSON.stringify(state));
  const clear = () => fs.rmSync(stateFile, { force: true });
  const status = (state) => c.line + " | AFK " + (isActive(state) ?
    "ON (종료까지 " + Math.ceil((state.expiresAt - now.getTime()) / 60000) + "분)" : "OFF") +
    " | 대기 " + open.length + " / 완료 " + queue.filter((item) => /x/i.test(item.status)).length +
    " / 막힘 " + queue.filter((item) => item.status === "!").length;

  function context(state, message) {
    const result = { hookSpecificOutput: {
      hookEventName: mode === "context" ? "SessionStart" : "UserPromptSubmit",
      additionalContext: [status(state), message].filter(Boolean).join("\n"),
    } };
    if (message) result.systemMessage = message;
    return result;
  }

  const snapshot = readState();
  if (mode === "status") return status(snapshot);
  if (mode === "context" || (mode === "prompt" && !action)) return context(snapshot);
  if (mode === "stop" && (!input.session_id || snapshot?.owner !== input.session_id)) return {};
  if (mode === "prompt" && action === "status" && snapshot?.owner !== input.session_id) {
    return context(snapshot, "AFK 상태 조회. 이 요청에서 큐를 처리하지 마세요.");
  }

  fs.mkdirSync(stateDir, { recursive: true });
  const lock = path.join(stateDir, "write.lock");
  let fd;
  try {
    fd = fs.openSync(lock, "wx");
  } catch (error) {
    if (error.code !== "EEXIST") throw error;
    return { systemMessage: "AFK 상태를 갱신할 수 없습니다. 작업을 자동으로 시작하거나 계속하지 않습니다." };
  }
  try {
    const state = readState();
    const active = isActive(state);
    const owned = input.session_id === state?.owner;
    if (mode === "prompt") {
      if (active && !owned && action !== "status") return context(state, "AFK 제어 거절. 시작한 Codex 세션을 사용하세요.");
      if (action === "off") {
        clear();
        return context(null, "AFK 중지 확인. 이 요청에서 큐를 처리하지 마세요.");
      }
      if (action === "status") {
        if (active && owned && input.turn_id) save({ ...state, statusTurn: input.turn_id });
        return context(state, "AFK 상태 조회. 이 요청에서 큐를 처리하지 마세요.");
      }
      if (active && owned) return context(state, "AFK 활성화 확인. 기존 종료 시각과 계속 횟수를 유지합니다.");
      if (!open.length) return context(state, "AFK 시작 거절. 실행할 큐 항목이 없습니다.");
      const practice = action === "practice";
      if (practice ? c.eventDay : !c.window) {
        return context(state, practice ? "AFK 연습은 행사일 외에만 가능합니다." :
          "AFK 시작 거절. 행사일 AFK 구간 또는 시작 2분 전부터 가능합니다.");
      }
      const expiresAt = practice ? now.getTime() + 40 * 60000 :
        Math.floor(now.getTime() / 60000) * 60000 + (c.window[1] - c.current) * 60000;
      const nextState = { owner: input.session_id, expiresAt, continues: 0, sameCount: 0 };
      save(nextState);
      return context(nextState, "AFK 활성화 확인. 이 Codex 세션에서 작업 큐를 처리하세요.");
    }

    if (mode !== "stop" || !owned) return {};
    const finish = (reason) => {
      clear();
      return { systemMessage: "AFK 종료. " + reason };
    };
    if (!active) return finish("시간 종료. 다음 작업을 PROGRESS에 기록하세요.");
    if (input.turn_id && input.turn_id === state.statusTurn) return {};
    if (state.continues >= schedule.maxAutoContinues) return finish("자동 계속 횟수 상한에 도달했습니다.");
    if (!open.length && state.checkedEmpty) return finish("작업 큐 검증을 마쳤습니다.");
    const next = open[0]?.text;
    const sameCount = next && state.lastTask === next ? state.sameCount + 1 : next ? 1 : 0;
    if (sameCount > schedule.maxSameTaskRepeats) return finish("같은 항목이 반복됐습니다. HUMAN QUEUE를 확인하세요.");
    save({ ...state, continues: state.continues + 1, lastTask: next, sameCount, checkedEmpty: !next });
    const reason = !next
      ? "남은 작업이 없습니다. 시간 안에 데모 핵심 경로와 PROGRESS 요약을 한 번만 확인하세요."
      : sameCount === schedule.maxSameTaskRepeats
        ? "같은 항목이 반복됐습니다. 첫 미완료 항목에 [!]와 사유를 남기고 필요한 승인은 HUMAN QUEUE에 기록하세요."
        : "AGENTS.md와 docs/TASKS.md의 첫 미완료 항목을 확인하고 승인된 범위에서 진행하세요.";
    return { decision: "block", reason: c.line + "\n" + reason };
  } finally {
    fs.closeSync(fd);
    fs.unlinkSync(lock);
  }
}

export async function main(mode) {
  if (mode === "status") return console.log(run(mode));
  let data = "";
  for await (const chunk of process.stdin) data += chunk;
  let input;
  try {
    input = JSON.parse(data);
  } catch {
    return console.log("{}");
  }
  console.log(JSON.stringify(run(mode, input ?? {})));
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await main(process.argv[2] || "status");
}

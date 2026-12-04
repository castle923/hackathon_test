// Shared helpers for AFK harness hooks. No dependencies (Node >= 18).
import fs from "node:fs";
import path from "node:path";
import { execSync } from "node:child_process";

export const ROOT = process.env.CLAUDE_PROJECT_DIR || process.cwd();
export const AFK_DIR = path.join(ROOT, ".claude", "afk");
export const FLAG = path.join(AFK_DIR, "AFK_ON");
export const STATE = path.join(AFK_DIR, "state.json");
export const TASKS = path.join(ROOT, "docs", "TASKS.md");

export function readJSON(file, fallback) {
  try { return JSON.parse(fs.readFileSync(file, "utf8")); } catch { return fallback; }
}
export function writeJSON(file, obj) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(obj, null, 2));
}
export async function readStdin() {
  let data = "";
  for await (const chunk of process.stdin) data += chunk;
  try { return JSON.parse(data || "{}"); } catch { return {}; }
}

const toMin = (hhmm) => { const [h, m] = hhmm.split(":").map(Number); return h * 60 + m; };
const fmt = (mins) => {
  const sign = mins < 0 ? "-" : "";
  mins = Math.abs(Math.round(mins));
  return `${sign}${Math.floor(mins / 60)}h${String(mins % 60).padStart(2, "0")}m`;
};

/** Returns { now, phase, detail, minsToDeadline, afkWindow } */
export function clock(now = new Date()) {
  // Test override: AFK_NOW="14:10" pretends it is that time today.
  if (process.env.AFK_NOW) {
    const [h, m] = process.env.AFK_NOW.split(":").map(Number);
    now = new Date(now); now.setHours(h, m, 0, 0);
  }
  const cfg = readJSON(path.join(AFK_DIR, "config.json"), {});
  const hh = String(now.getHours()).padStart(2, "0");
  const mm = String(now.getMinutes()).padStart(2, "0");
  const t = now.getHours() * 60 + now.getMinutes();
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  const deadline = toMin(cfg.deadline || "17:30");
  const minsToDeadline = deadline - t;

  // Practice mode: eventDate unset or not today → deadline never force-stops AFK.
  const practice = !cfg.eventDate || cfg.eventDate !== today;
  let phase = "PREP", detail = "행사 전 준비 시간", afkWindow = false;
  if (cfg.eventDate && cfg.eventDate !== today) {
    phase = "OFF_DAY"; detail = `행사일(${cfg.eventDate})이 아님. 연습 모드`;
  } else if (t >= deadline) {
    phase = "CLOSED"; detail = "제출 마감 이후. 수정 사항은 반영되지 않음";
  } else if (t >= toMin(cfg.codeFreeze || "17:00")) {
    phase = "SUBMIT"; detail = `코드 프리즈. 제출 마감까지 ${fmt(minsToDeadline)}`;
  } else {
    for (const s of cfg.sessions || []) {
      if (t >= toMin(s.afk[0]) && t < toMin(s.afk[1])) {
        phase = "AFK"; afkWindow = true;
        detail = `${s.name} 진행 중. 사람 키보드 금지, 자유시간까지 ${fmt(toMin(s.afk[1]) - t)}`;
      } else if (t >= toMin(s.free[0]) && t < toMin(s.free[1])) {
        phase = "FREE"; detail = `해커톤 자유시간(사람 개입 가능), ${fmt(toMin(s.free[1]) - t)} 남음`;
      }
    }
    if (phase === "PREP" && t >= toMin(cfg.kickoff || "12:30")) {
      phase = "KICKOFF"; detail = "킥오프 & 온보딩. 사람 개입 가능, 세션1 전에 /afk 준비";
    }
  }
  const freeze = t >= toMin(cfg.featureFreeze || "16:40") && t < deadline
    ? " ⚠️ 기능 프리즈: 새 기능 금지, 버그·문서·데모만" : "";
  return {
    now: `${hh}:${mm}`, phase, practice, detail, minsToDeadline, afkWindow,
    line: `[AFK-CLOCK ${hh}:${mm}] 단계=${phase} | ${detail} | 제출 마감(17:30)까지 ${fmt(minsToDeadline)}${freeze}${practice ? " (연습 모드: config.json eventDate 미설정/다른 날)" : ""}`,
  };
}

/** My part ("P1".."P9") from the docs/TEAM.md owner table row whose name equals `git config user.name`. */
export function myPart() {
  try {
    const me = execSync("git config user.name", { cwd: ROOT, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim().toLowerCase();
    if (!me) return null;
    for (const l of fs.readFileSync(path.join(ROOT, "docs", "TEAM.md"), "utf8").split(/\r?\n/)) {
      const cells = l.split("|").map((c) => c.trim());
      if (cells.length < 4 || !cells[1].toLowerCase().split("/").map((n) => n.trim()).includes(me)) continue;
      const m = cells[2].match(/^P\d/i);
      if (m) return m[0].toUpperCase();
    }
  } catch {}
  return null;
}

/** Parse TASKS.md checkboxes. Items tagged "[P2] ..." belong to that part only; untagged items are for everyone. */
export function tasks() {
  const part = myPart();
  let text = "";
  try { text = fs.readFileSync(TASKS, "utf8"); } catch { return { exists: false, open: [], done: 0, blocked: 0 }; }
  const open = [], lines = text.split(/\r?\n/);
  let done = 0, blocked = 0;
  for (const l of lines) {
    const m = l.match(/^\s*[-*]\s+\[(.)\]\s+(.*)$/);
    if (!m) continue;
    const tag = m[2].match(/^\[(P\d)\]/i);
    if (tag && tag[1].toUpperCase() !== part) continue; // another part's item
    if (m[1] === " ") open.push(m[2].trim());
    else if (m[1] === "!") blocked++;
    else done++;
  }
  return { exists: true, open, done, blocked };
}

/**
 * Is there something judges can actually open? Required: app code with a build script + a live demo URL in README.
 * README line format: `데모 URL: https://...` (or `Demo URL: https://...`).
 */
export function deliverable() {
  const missing = [];
  const pkg = readJSON(path.join(ROOT, "package.json"), null);
  if (!pkg) missing.push("앱 코드(package.json)");
  else if (!pkg.scripts?.build) missing.push("package.json build 스크립트");
  let readme = "";
  try { readme = fs.readFileSync(path.join(ROOT, "README.md"), "utf8"); } catch {}
  const url = readme.match(/(?:데모|demo)\s*(?:url|링크|주소)?\s*[:：]\s*<?(https?:\/\/[^\s)>]+)/i)?.[1] || null;
  if (!url) missing.push("README의 `데모 URL: https://...` (배포된 주소)");
  return { ready: missing.length === 0, missing, url };
}

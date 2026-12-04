// Team sync hook (SessionStart / UserPromptSubmit).
// 1) Throttled `git fetch`; fast-forwards main automatically when the working tree is clean.
// 2) Reports teammates' new commits and open comments on docs/TEAM.md addressed to me / everyone.
// CLI: `node team-sync.mjs --mark-reviewed` records that a /sync review was just done.
//      `node team-sync.mjs --force` ignores the fetch throttle.
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { ROOT, AFK_DIR, readJSON, writeJSON, readStdin } from "./lib.mjs";
if (process.env.AFK_ROLE) process.exit(0); // Claude worker started by Main: no git sync, stop when its task is done

const SYNC = path.join(AFK_DIR, "sync.json");
const TEAM = path.join(ROOT, "docs", "TEAM.md");
const cfg = readJSON(path.join(AFK_DIR, "config.json"), {}).team || {};
const fetchEveryMin = cfg.fetchEveryMin ?? 3;
const args = process.argv.slice(2);

const git = (...a) => {
  const r = spawnSync("git", a, { cwd: ROOT, encoding: "utf8", timeout: 8000 });
  return { ok: r.status === 0, out: (r.stdout || "").trim(), err: (r.stderr || "").trim() };
};

const st = readJSON(SYNC, {});
if (args.includes("--mark-reviewed")) {
  writeJSON(SYNC, { ...st, lastReview: Date.now() });
  console.log("[TEAM-SYNC] 리뷰 시각 기록됨");
  process.exit(0);
}
if (!args.length) await readStdin();

const me = git("config", "user.name").out || "me";
const branch = git("rev-parse", "--abbrev-ref", "HEAD").out;
const upstream = git("rev-parse", "--abbrev-ref", "@{u}").ok ? git("rev-parse", "--abbrev-ref", "@{u}").out : null;
const lines = [];

if (upstream) {
  const due = args.includes("--force") || !st.lastFetch || Date.now() - st.lastFetch > fetchEveryMin * 60000;
  if (due) {
    const f = git("fetch", "--quiet", "origin");
    st.lastFetch = Date.now();
    if (!f.ok) lines.push(`⚠️ git fetch 실패: ${f.err.split("\n")[0] || "timeout"}`);
  }
  const [ahead, behind] = git("rev-list", "--left-right", "--count", `HEAD...${upstream}`).out.split(/\s+/).map(Number);
  if (behind > 0) {
    const incoming = git("log", "--format=%an: %s", `HEAD..${upstream}`).out.split("\n").filter(Boolean);
    const dirty = git("status", "--porcelain", "--untracked-files=no").out !== "";
    let pulled = false;
    if (!dirty && ahead === 0) pulled = git("merge", "--ff-only", "--quiet", upstream).ok;
    lines.push(pulled
      ? `⬇️ 팀원 커밋 ${behind}개를 자동으로 받아옴(fast-forward):`
      : `⬇️ ${upstream}에 새 커밋 ${behind}개${dirty ? " (작업 중 변경 있음)" : ""}${ahead ? `, 내 커밋 ${ahead}개 미푸시` : ""} → 커밋 후 \`git pull --rebase\` 하라:`);
    lines.push(...incoming.slice(0, 6).map((s) => `   · ${s}`));
    if (incoming.length > 6) lines.push(`   · …외 ${incoming.length - 6}개`);
  } else if (ahead > 0) {
    lines.push(`⬆️ 내 커밋 ${ahead}개가 아직 푸시 안 됨 → \`git pull --rebase && git push\``);
  }
}

// Open comments on the board: "- [ ] 작성자 → 대상 | 영역 | 내용"
let open = [], teamLines = [];
try { teamLines = fs.readFileSync(TEAM, "utf8").split(/\r?\n/); } catch {}
// union merge (.gitattributes) can keep both the old "[ ]" and the new "[x]" copy of a comment: closed wins.
const closed = new Set(teamLines.map((l) => l.match(/^\s*[-*]\s+\[[xX!]\]\s+(.*?)(?:\s+✅.*)?$/)?.[1]?.trim()).filter(Boolean));
const isClosed = (l) => [...closed].some((c) => c.startsWith(l.replace(/^\s*[-*]\s+\[ \]\s+/, '').trim().slice(0, 80)));
open = teamLines
  .filter((l) => !isClosed(l))
  .map((l) => l.match(/^\s*[-*]\s+\[ \]\s+(.+?)\s*→\s*(.+?)\s*\|(.*)$/))
  .filter(Boolean)
  .map((m) => ({ from: m[1].trim(), to: m[2].trim(), body: m[3].trim() }));
// My names: git user.name + aliases from the 담당 파트 table ("git이름 / 별칭" in the first column) + my part id (P1..P4, A..D)
const norm = (s) => s.toLowerCase().replace(/[@`*]/g, "").trim();
const myNames = new Set([norm(me), "전체", "all"]);
for (const l of teamLines) {
  const cells = l.split("|").map((x) => x.trim());
  if (cells.length < 4 || !cells[1] || cells[1].startsWith("---")) continue;
  const names = cells[1].split("/").map(norm).filter(Boolean);
  if (!names.includes(norm(me))) continue;
  names.forEach((n) => myNames.add(n));
  const part = cells[2].match(/^(P\d)/i);
  if (part) myNames.add(norm(part[1]));
}
// Targets may be a list: "P3, P2, P1" or "jds/YHS".
const mine = open.filter((c) => c.to.split(/[,/·]|\s+및\s+/).some((t) => myNames.has(norm(t))));
if (open.length) {
  lines.push(`💬 TEAM.md 열린 코멘트 ${open.length}개 (나(${me})/전체 대상 ${mine.length}개):`);
  lines.push(...mine.slice(0, 5).map((c) => `   · ${c.from} → ${c.to} | ${c.body}`));
}

const reviewEvery = cfg.reviewEveryMin ?? 20;
if (!st.lastReview || Date.now() - st.lastReview > reviewEvery * 60000) {
  lines.push(`🔎 팀 리뷰 ${reviewEvery}분 이상 안 함 → 여유가 되면 /sync 로 받아오기·부족한 파트 코멘트·푸시`);
}

writeJSON(SYNC, st);
if (branch && branch !== "HEAD") process.stdout.write(`[TEAM-SYNC ${me}@${branch}] ${lines.length ? "\n" + lines.join("\n") : "최신 상태, 열린 코멘트 없음"}\n`);

// SessionStart / UserPromptSubmit hook: injects current phase + remaining time + deliverable status as context.
// A human prompt (AFK off) resets the Stop hook's auto-continue counters, so caps apply per autonomous run.
import fs from "node:fs";
import path from "node:path";
import { clock, tasks, deliverable, FLAG, STATE, AFK_DIR, readJSON, writeJSON, readStdin } from "./lib.mjs";

const input = await readStdin();
const c = clock();
const t = tasks();
const afkOn = fs.existsSync(FLAG);
const cfg = readJSON(path.join(AFK_DIR, "config.json"), {});
const d = deliverable();

// Background-task / monitor notifications also arrive as UserPromptSubmit; only a real human prompt resets the caps.
const automated = /<task-notification>|SYSTEM NOTIFICATION/.test(String(input.prompt ?? ""));
if (input.hook_event_name === "UserPromptSubmit" && !afkOn && !automated) {
  const st = readJSON(STATE, {});
  writeJSON(STATE, { ...st, continues: 0, sameCount: 0, idle: 0, lastTask: null });
}

const afk = afkOn ? "AFK 모드 ON" : "AFK 모드 OFF";
const q = t.exists
  ? `TASKS: 남음 ${t.open.length} / 완료 ${t.done} / 막힘 ${t.blocked}${t.open[0] ? ` | 다음: ${t.open[0]}` : ""}`
  : "TASKS.md 없음 → /kickoff 필요";
const box = d.ready
  ? `📦 심사 결과물 있음: ${d.url}`
  : `📦 심사 결과물 없음(${d.missing.join(", ")})${cfg.untilDeliverable !== false ? " → 생길 때까지 멈추지 말고 계속 진행" : ""}`;
process.stdout.write(`${c.line}\n${afk} | ${q}\n${box}\n`);

// Usage: node afk-toggle.mjs on|off|status
import fs from "node:fs";
import { FLAG, STATE, writeJSON, clock, tasks } from "./lib.mjs";

const cmd = (process.argv[2] || "status").toLowerCase();
if (cmd === "on") {
  writeJSON(STATE, { continues: 0, lastTask: null, sameCount: 0, startedAt: clock().now });
  fs.writeFileSync(FLAG, new Date().toISOString());
} else if (cmd === "off") {
  fs.rmSync(FLAG, { force: true });
}
const t = tasks();
console.log(`AFK=${fs.existsSync(FLAG) ? "ON" : "OFF"} | ${clock().line} | open=${t.open.length} done=${t.done} blocked=${t.blocked}`);

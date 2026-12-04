import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import { run } from "./afk.mjs";

const schedule = JSON.parse(fs.readFileSync(new URL("./schedule.json", import.meta.url), "utf8"));
const day = "2026-12-05T";
const start = day + "04:58:00Z";

function fixture(t, overrides = {}) {
  const temp = fs.realpathSync(os.tmpdir());
  const root = fs.mkdtempSync(path.join(temp, "afk-codex-test-"));
  t.after(() => {
    assert.equal(path.dirname(fs.realpathSync(root)), temp);
    assert.match(path.basename(root), /^afk-codex-test-/);
    fs.rmSync(root, { recursive: true });
    assert.equal(fs.existsSync(root), false);
  });
  fs.mkdirSync(path.join(root, ".codex", "afk"), { recursive: true });
  fs.mkdirSync(path.join(root, "docs"));
  fs.writeFileSync(path.join(root, ".codex", "afk", "schedule.json"), JSON.stringify({ ...schedule, ...overrides }));
  const write = (queue) => fs.writeFileSync(path.join(root, "docs", "TASKS.md"), queue);
  write("- [ ] 첫 작업");
  const at = (mode, time, payload = {}) => run(mode, { session_id: "owner", ...payload }, { root, now: new Date(time) });
  return { at, write, root };
}

test("KST arming, session ownership, status, and handoff", (t) => {
  const { at } = fixture(t);
  assert.match(at("prompt", day + "04:57:00Z", { prompt: "$afk" }).systemMessage, /거절/);
  assert.equal(at("prompt", start, { prompt: "문서에 $afk를 추가" }).systemMessage, undefined);
  assert.match(at("prompt", start, { prompt: "$afk" }).hookSpecificOutput.additionalContext, /13:58 KST.*AFK ON/);
  assert.deepEqual(at("stop", start, { session_id: "another" }), {});
  assert.match(at("prompt", start, { session_id: "another", prompt: "$afk off" }).systemMessage, /거절/);
  at("prompt", start, { prompt: "$afk status", turn_id: "read" });
  assert.deepEqual(at("stop", start, { turn_id: "read" }), {});
  const block = at("stop", day + "05:20:00Z");
  assert.equal(block.decision, "block");
  assert.doesNotMatch(block.reason, /첫 작업/);
  assert.match(at("stop", day + "05:40:00Z").systemMessage, /시간 종료/);
  assert.match(at("context", day + "08:30:00Z").hookSpecificOutput.additionalContext, /17:30 KST.*CLOSED.*OFF/);
});

test("only real checklist items can run, with bounded retries and one empty-queue verification", (t) => {
  const { at, write } = fixture(t);
  write("> - [ ] 안내\n~~~md\n- [ ] 예시\n~~~\n- [ ]  ");
  assert.match(at("prompt", start, { prompt: "$afk" }).systemMessage, /큐 항목이 없습니다/);
  write("- [ ] 첫 작업");
  at("prompt", start, { prompt: "$afk" });
  for (let i = 1; i < schedule.maxSameTaskRepeats; i++) assert.equal(at("stop", start).decision, "block");
  assert.match(at("stop", start).reason, /반복/);
  assert.match(at("stop", start).systemMessage, /반복/);
  at("prompt", start, { prompt: "$afk" });
  write("- [x] 첫 작업");
  assert.match(at("stop", start).reason, /한 번만/);
  assert.match(at("stop", start).systemMessage, /검증을 마쳤습니다/);

  const bounded = fixture(t, { maxAutoContinues: 1 });
  bounded.at("prompt", start, { prompt: "$afk" });
  assert.equal(bounded.at("stop", start).decision, "block");
  assert.match(bounded.at("stop", start).systemMessage, /상한/);
});

test("practice expiry, manual shutdown, and damaged state", (t) => {
  const { at, root } = fixture(t);
  const practice = "2026-12-04T00:00:00Z";
  assert.match(at("prompt", practice, { prompt: "$afk" }).systemMessage, /거절/);
  assert.match(at("prompt", practice, { prompt: "$afk practice" }).systemMessage, /활성화/);
  assert.match(at("stop", "2026-12-04T00:40:00Z").systemMessage, /시간 종료/);
  at("prompt", practice, { prompt: "$afk practice" });
  assert.match(at("prompt", practice, { prompt: "$afk off" }).hookSpecificOutput.additionalContext, /AFK OFF/);
  assert.deepEqual(at("stop", practice), {});
  fs.writeFileSync(path.join(root, ".afk-codex", "state.json"), "{");
  assert.deepEqual(at("stop", practice), {});
});

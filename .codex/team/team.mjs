// Team launcher for the MAIN agent (Codex, the orchestrator).
// Main runs the whole flow: it splits TASKS, starts Claude Code workers in parallel, reads their reports,
// and is the ONLY one that commits, pushes, merges, opens PRs and deploys.
// Workers are headless `claude -p` processes with AFK_ROLE set; .claude/hooks/main-only.mjs enforces their limits:
//   builder  — edits files only inside --scope; no git/gh writes, deploys or package installs
//   tester   — same as builder (scope = test files, e.g. src/**/*.test.ts); runs build/test/browser checks
//   reviewer — read-only; reviews the diff and reports
//
//   node .codex/team/team.mjs spawn <name> <builder|tester|reviewer> --scope <paths,comma> --task "<what to do>"
//   node .codex/team/team.mjs status            all workers: running/done, exit code, scope
//   node .codex/team/team.mjs wait [sec]        block until any running worker finishes (default 90s, max 280s)
//   node .codex/team/team.mjs result <name>     the worker's final report
//   node .codex/team/team.mjs changed <name>    files changed inside the worker's scope (what Main should review/commit)
//   node .codex/team/team.mjs stop <name|all>   kill a worker
import { spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const DIR = path.join(ROOT, ".claude", "afk", "workers");
const REG = path.join(DIR, "workers.json");
const ROLES = ["builder", "tester", "reviewer"];
const MAX_WORKERS = 4;

const readJSON = (f, d) => { try { return JSON.parse(fs.readFileSync(f, "utf8")); } catch { return d; } };
const writeJSON = (f, o) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, JSON.stringify(o, null, 2)); };
const die = (msg) => { process.stdout.write(msg + "\n"); process.exit(1); };
const alive = (pid) => { try { process.kill(pid, 0); return true; } catch { return false; } };

function refresh() {
  const reg = readJSON(REG, {});
  for (const w of Object.values(reg)) {
    if (w.state !== "running") continue;
    const code = path.join(DIR, `${w.name}.exit`);
    if (fs.existsSync(code)) { w.state = "done"; w.exit = Number(fs.readFileSync(code, "utf8").trim()); w.endedAt = new Date(fs.statSync(code).mtimeMs).toISOString(); }
    else if (!alive(w.pid)) { w.state = "done"; w.exit = w.exit ?? -1; w.endedAt = new Date().toISOString(); }
  }
  writeJSON(REG, reg);
  return reg;
}

function flags(args) {
  const o = { _: [] };
  for (let i = 0; i < args.length; i++) {
    if (args[i].startsWith("--")) o[args[i].slice(2)] = args[i + 1] ?? "", i++;
    else o._.push(args[i]);
  }
  return o;
}

const ROLE_TEXT = {
  builder: "역할: 빌더. 할당된 작업을 구현하고 `npm run build`·`npm test`로 직접 확인한다. 파일은 SCOPE 안에서만 고친다.",
  tester: "역할: 테스터. 데모 핵심 경로와 할당된 기능을 실행·검증하고, 필요한 테스트 파일은 SCOPE 안에서만 쓴다. 실패는 재현 절차와 함께 보고한다.",
  reviewer: "역할: 리뷰어. 파일을 고치지 않는다. `git diff`·`git status`와 코드를 읽고 버그·계약(src/data/types.ts) 위반·데모 경로 위험을 찾아 보고한다.",
};

function workerPrompt(w) {
  return [
    `너는 메인 에이전트(Codex)가 병렬로 띄운 작업자 "${w.name}"다. ${ROLE_TEXT[w.role]}`,
    `SCOPE(수정 가능한 경로): ${w.scope.length ? w.scope.join(", ") : "(없음 — 파일 수정 금지)"}`,
    "규칙(훅이 강제한다): git add/commit/push/pull/merge/rebase/checkout/stash, gh 쓰기, 배포, 패키지 설치(npm install 등), 다른 작업자 실행은 금지. 커밋과 푸시는 메인만 한다.",
    "질문하지 않는다(사람이 없다). 애매하면 합리적 기본값을 고르고 보고에 적는다. docs/TASKS.md·PROGRESS.md·TEAM.md는 메인이 관리하니 고치지 않는다.",
    "할당된 작업만 하고 끝나면 멈춘다. 마지막 응답은 이 형식의 보고서다:",
    "STATUS: DONE | BLOCKED | PARTIAL\nCHANGED: 고친 파일 목록\nVERIFIED: 실행한 명령과 결과\nISSUES: 남은 문제·위험(파일:줄)\nNEXT: 메인이 할 일(커밋 메시지 제안 포함)",
    "",
    `작업: ${w.task}`,
  ].join("\n");
}

const [cmd, ...rest] = process.argv.slice(2);
const opt = flags(rest);

if (process.env.AFK_ROLE) die("[main-only] 작업자는 다른 작업자를 띄우거나 관리하지 않는다. 결과를 보고하고 멈춰라.");

if (cmd === "spawn") {
  const [name, role] = opt._;
  if (!/^[\w-]{1,32}$/.test(name || "")) die("사용법: spawn <name> <builder|tester|reviewer> --scope <paths> --task \"...\"");
  if (!ROLES.includes(role)) die(`역할은 ${ROLES.join("|")} 중 하나`);
  if (!opt.task) die("--task가 필요하다");
  const reg = refresh();
  if (reg[name]?.state === "running") die(`${name}은(는) 이미 실행 중이다`);
  const running = Object.values(reg).filter((w) => w.state === "running").length;
  if (running >= MAX_WORKERS) die(`작업자는 동시에 ${MAX_WORKERS}명까지다. wait 후 다시 띄워라.`);
  const scope = role === "reviewer" ? [] : String(opt.scope || "").split(",").map((s) => s.trim().replace(/\\/g, "/").replace(/^\.\//, "")).filter(Boolean);
  if (role !== "reviewer" && !scope.length) die("builder·tester는 --scope(수정 가능한 경로, 쉼표 구분)가 필요하다. 작업자끼리 겹치지 않게 나눠라.");
  for (const w of Object.values(reg)) {
    if (w.state !== "running") continue;
    const clash = scope.find((s) => w.scope.some((t) => s.startsWith(t) || t.startsWith(s)));
    if (clash) die(`scope 충돌: ${clash} ↔ ${w.name}(${w.scope.join(",")}). 겹치지 않게 나누거나 ${w.name}이 끝난 뒤 띄워라.`);
  }
  const w = { name, role, scope, task: opt.task, startedAt: new Date().toISOString(), state: "running" };
  fs.mkdirSync(DIR, { recursive: true });
  const promptFile = path.join(DIR, `${name}.prompt.txt`);
  const logFile = path.join(DIR, `${name}.log`);
  const exitFile = path.join(DIR, `${name}.exit`);
  fs.writeFileSync(promptFile, workerPrompt(w));
  fs.rmSync(exitFile, { force: true });
  // A small detached runner pipes the prompt into `claude -p` and records the exit code.
  const runner = `
    const cp=require('node:child_process'),fs=require('node:fs');
    const out=fs.openSync(${JSON.stringify(logFile)},'w');
    const run=(shell)=>cp.spawnSync('claude',['-p','--permission-mode','bypassPermissions','--output-format','text'],
      {cwd:${JSON.stringify(ROOT)},input:fs.readFileSync(${JSON.stringify(promptFile)}),stdio:['pipe',out,out],
       env:process.env,timeout:${Number(opt.timeout || 25) * 60000},windowsHide:true,shell});
    let r=run(false); if(r.error&&r.error.code==='ENOENT') r=run(true);
    fs.writeFileSync(${JSON.stringify(exitFile)},String(r.status??(r.error?127:1)));`;
  const child = spawn(process.execPath, ["-e", runner], {
    cwd: ROOT, detached: true, stdio: "ignore", windowsHide: true,
    env: { ...process.env, AFK_ROLE: role, AFK_WORKER: name, AFK_SCOPE: scope.join(","), CLAUDE_PROJECT_DIR: ROOT },
  });
  child.unref();
  w.pid = child.pid;
  reg[name] = w;
  writeJSON(REG, reg);
  process.stdout.write(`started ${name} (${role}) pid=${w.pid} scope=${scope.join(",") || "-"}\n기다리지 말고 다른 작업을 하다가 \`team.mjs wait\` 또는 \`status\`로 확인하라.\n`);
  process.exit(0);
}

if (cmd === "status" || !cmd) {
  const reg = refresh();
  const list = Object.values(reg);
  if (!list.length) { process.stdout.write("작업자 없음\n"); process.exit(0); }
  for (const w of list) process.stdout.write(`${w.name.padEnd(10)} ${w.role.padEnd(8)} ${w.state}${w.state === "done" ? ` exit=${w.exit}` : ""}  scope=${w.scope.join(",") || "-"}  task=${w.task.slice(0, 60)}\n`);
  process.exit(0);
}

if (cmd === "wait") {
  const limit = Math.min(Number(opt._[0] || 90), 280) * 1000;
  const before = new Set(Object.values(refresh()).filter((w) => w.state === "running").map((w) => w.name));
  if (!before.size) { process.stdout.write("실행 중인 작업자 없음\n"); process.exit(0); }
  const t0 = Date.now();
  while (Date.now() - t0 < limit) {
    const done = Object.values(refresh()).filter((w) => before.has(w.name) && w.state === "done");
    if (done.length) { process.stdout.write(`끝남: ${done.map((w) => `${w.name}(exit=${w.exit})`).join(", ")} → result로 보고서를 읽어라\n`); process.exit(0); }
    spawnSync(process.execPath, ["-e", "setTimeout(()=>{},3000)"]);
  }
  process.stdout.write(`아직 실행 중: ${[...before].join(", ")}. 그동안 다른 일을 하라.\n`);
  process.exit(0);
}

if (cmd === "result") {
  const f = path.join(DIR, `${opt._[0]}.log`);
  if (!fs.existsSync(f)) die("그런 작업자 로그가 없다");
  const s = fs.readFileSync(f, "utf8");
  process.stdout.write(s.length > 6000 ? "…(앞부분 생략)\n" + s.slice(-6000) : s);
  process.exit(0);
}

if (cmd === "changed") {
  const w = refresh()[opt._[0]];
  if (!w) die("그런 작업자가 없다");
  const r = spawnSync("git", ["status", "--porcelain", "--", ...(w.scope.length ? w.scope : ["."])], { cwd: ROOT, encoding: "utf8" });
  process.stdout.write((r.stdout || "(변경 없음)\n") + (w.scope.length ? `커밋: git add -- ${w.scope.join(" ")} 후 git commit\n` : ""));
  process.exit(0);
}

if (cmd === "stop") {
  const reg = refresh();
  const names = opt._[0] === "all" ? Object.keys(reg) : [opt._[0]];
  for (const n of names) {
    const w = reg[n];
    if (!w || w.state !== "running") continue;
    if (process.platform === "win32") spawnSync("taskkill", ["/PID", String(w.pid), "/T", "/F"], { stdio: "ignore" });
    else try { process.kill(-w.pid); } catch {}
    w.state = "done"; w.exit = "stopped";
  }
  writeJSON(REG, reg);
  process.stdout.write(`stopped: ${names.join(", ")}\n`);
  process.exit(0);
}

die("명령: spawn | status | wait | result | changed | stop");

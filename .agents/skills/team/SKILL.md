---
name: team
description: 메인(Codex) 전용. Claude Code 작업자 4명(빌더·빌더·리뷰어·테스터)을 병렬로 띄워 TASKS를 나눠 처리하고, 결과를 검토해 메인만 커밋·푸시·병합·배포한다. AFK 세션에서 내 파트 작업을 병렬로 진행할 때 사용한다.
---

# team: 메인이 전체 흐름을 관리한다

구조: **Main = Codex(총괄)**, 작업자 = Claude Code 4명 `b1`(builder) · `b2`(builder) · `rv`(reviewer) · `qa`(tester).
GitHub 저장소를 바꾸는 일(커밋·푸시·pull·병합·PR·배포·패키지 설치)은 **메인만** 한다. 훅(`.claude/hooks/main-only.mjs`)이 작업자의 시도를 막는다.

| 역할 | 하는 일 | 파일 수정 |
|---|---|---|
| builder | 할당된 TASKS 항목 구현, build·test 확인 | `--scope` 안에서만 |
| tester | 데모 핵심 경로·기능 실행 검증, 테스트 작성 | `--scope` 안(테스트 파일)에서만 |
| reviewer | 메인이 커밋하기 전 diff 리뷰(버그·계약 위반·데모 위험) | 금지 |

## 순환 (응답을 끝내지 않고 반복)

1. **동기화·계획**: `git pull --rebase --autostash origin main` → `docs/TASKS.md` 내 파트의 미완료 항목 위에서 2개를 고른다. 두 항목이 고칠 경로를 겹치지 않게 정한다(겹치면 하나만).
2. **분배**: 작업자가 쉬고 있으면 바로 띄운다. 기다리지 않는다.
   ```
   node .codex/team/team.mjs spawn b1 builder --scope src/features/check --task "TASKS: [P1] 검사 화면 … (완료 조건: …)"
   node .codex/team/team.mjs spawn b2 builder --scope src/engine,src/data/samples.ts --task "…"
   node .codex/team/team.mjs spawn qa tester --scope "src/**/*.test.ts" --task "데모 핵심 경로 검증 + … 테스트"
   ```
   `--task`에는 항목 원문, 완료 조건, 읽을 파일(PRD·types.ts)을 넣는다. 공용 계약 `src/data/types.ts`, `docs/*`, 하네스 파일은 scope에 넣지 않는다(메인이 직접 고친다).
3. **그동안 메인 일**: TASKS·PROGRESS 갱신, 계약·설정 같은 공용 파일 수정, 팀원 커밋 리뷰·TEAM.md 코멘트. 그다음 `node .codex/team/team.mjs wait 120`.
4. **수거**: 끝난 작업자마다 `result <name>`으로 보고서를, `changed <name>`으로 바뀐 파일을 본다.
   - `STATUS: DONE` → `rv`를 띄워 리뷰: `spawn rv reviewer --task "git diff -- <scope> 를 리뷰하라. 항목: …"`. 큰 문제가 없으면 다음 단계로 간다. 리뷰를 기다리는 동안 다른 작업자를 계속 돌린다.
   - `BLOCKED`/`PARTIAL` → ISSUES를 반영해 같은 작업자를 다시 띄우거나, 항목을 `[!] (사유)`로 두고 넘어간다. 같은 항목은 두 번까지만 다시 시도한다.
5. **통합(메인만)**: `npm run build && npm test` 통과 → `git add -- <그 작업자의 scope>` (다른 작업자의 진행 중인 파일은 넣지 않는다) → TASKS `[x]`, PROGRESS Log 한 줄 → `git commit` → `git pull --rebase --autostash origin main` → `git push origin HEAD:main`.
6. 배포(P4 메인만): 최신 main에서 build·test 통과 후 `firebase deploy --only hosting --config firebase.static.json`.
7. 1번으로. 자유시간·프리즈가 되면 `node .codex/team/team.mjs stop all` 후 안전한 지점에서 커밋·푸시하고 PROGRESS를 갱신한다.

## 규칙

- 작업자는 동시에 최대 4명이다. 실행 중인 작업자끼리 scope가 겹치면 `spawn`이 거부한다.
- 작업자에게 질문을 받지 않는다. 보고서의 가정은 Decisions에 옮긴다.
- 작업자의 변경을 그대로 믿지 않는다. 메인이 build·test를 돌리고 diff를 본 뒤에 커밋한다.
- 작업자가 25분 안에 끝나지 않으면 `stop <name>` 후 항목을 쪼개서 다시 띄운다.
- `claude`가 실패해 시작이 안 되면(로그인·신뢰 문제) 작업자 없이 메인이 직접 항목을 처리하고 HUMAN QUEUE에 올린다.

# DevFest AFK 해커톤 — 해커톤 필수 지침 사항

이 저장소는 4명이 각자의 에이전트(Claude Code·Codex·Antigravity)로 같은 저장소에서 동시에 작업한다.
**AFK 세션(각 40분)에는 사람이 키보드를 만질 수 없다.** 질문하거나 승인을 기다리면 그 세션을 통째로 잃는다.
규칙의 원본은 [CLAUDE.md](CLAUDE.md) §4이고, 이 파일은 같은 규칙을 모든 에이전트용으로 줄인 것이다. 둘이 다르면 CLAUDE.md를 따른다.

## 주제와 제품 (테스트)

- 주제: 사회 문제 — 스미싱·보이스피싱 문자 피해. 제품: **문자 지킴이** ([PRD](docs/PRD.md)).
- 데모 핵심 경로: 예시 문자 선택 또는 붙여넣기 → `검사하기` → 위험도·근거 하이라이트 → 대처 안내·신고 연락처(112·1332·118) → 기록 → 통계.
- 규칙 기반 판별이 기본이고 Gemini는 보조다. 키·서버가 없어도 데모 경로 전체가 동작해야 한다.
- 판정이 아니라 참고용이다. 결과에 "최종 확인은 공식 기관에서"를 항상 표시한다. 문자 원문은 저장하지 않고 마스킹한 미리보기만 저장한다.
- 파트와 소유 폴더는 [TEAM.md](docs/TEAM.md), 작업은 [TASKS.md](docs/TASKS.md), 기록은 [PROGRESS.md](docs/PROGRESS.md).

## 운영과 검증

- KST 기준 AFK 구간은 14:00–14:40, 15:00–15:40, 16:00–16:40이다. 16:40부터 새 기능을 시작하지 않는다. 17:00부터 코드 프리즈, 17:30 제출 마감이다. 정확한 시각은 `.claude/afk/config.json`.
- 심사 공식은 (A+B+C)×D다. A는 작동, B는 확장성, C는 생산성 개선, D는 주제 적합성(곱셈)이다. README에 각각의 근거를 적고, 출처 없는 수치는 "추정"으로 표시한다. [공식 루브릭](docs/RUBRIC.md)이 있으면 우선한다.
- 데모 핵심 경로, 주제 적합성, 생산성 근거, 확장성, 다듬기 순으로 우선한다. GCP 크레딧 $5를 전제로 정적 호스팅과 Gemini Flash만 쓴다.

## 절대 규칙

1. **질문하지 않는다.** 애매하면 합리적 기본값을 고르고 PROGRESS.md `## Decisions`에 "무엇을, 왜"를 한 줄 남긴 뒤 진행한다. 선택지를 제시하고 답을 기다리는 응답은 금지다.
2. **멈추지 않는다.** 항목 하나를 끝내도 응답을 끝내지 말고 다음 항목으로 간다. 내 파트 항목이 비면 아래 "할 일이 없을 때"를 반복한다.
3. TASKS에서 위쪽 미완료 항목부터 처리한다. `[P1]`–`[P4]`는 파트 표시이고, 내 파트(TEAM.md 담당 표의 `git config user.name`)와 표시 없는 항목만 한다. **자기 파트 섹션만 고친다.** 통과하면 `[x]`, 막히면 `[!] (사유)`로 바꾸고 넘어간다. 한 항목에 15분, 같은 오류에 같은 방법 3번을 넘기지 않는다.
4. **사람 몫은 HUMAN QUEUE로:** 로그인·인증, 결제, 콘솔 클릭, API 키 발급, 비용이 드는 배포(`gcloud run deploy` 등)는 실행하지 않는다. PROGRESS.md HUMAN QUEUE에 해결 제안서(문제/시도/사람이 실행할 명령/소요 시간/영향)로 올리고 mock·stub·규칙 기반 대체로 우회해서 계속한다.
5. **git 커밋·푸시·PR·병합은 팀 합의로 승인됐으므로 직접 한다.** 금지: `--force` 푸시, 브랜치 삭제, `reset --hard`, `git clean`, `gh pr merge --admin`, `gh api`.
6. **항상 데모 가능한 상태:** 커밋 전에 `npm run build`와 `npm test`를 돌린다. 깨진 상태로 main에 푸시하지 않는다.
7. **비밀 값:** `.env`와 키 파일은 읽어서 출력하지 않고 커밋하지 않는다. `.env.example`에 이름만 둔다. 저장소는 공개 저장소다.
8. **공용 파일은 주인만:** 소유 폴더만 고친다. 공용 계약 `src/data/types.ts`는 P2만(선택 필드 추가만), 하네스 파일(`CLAUDE.md`, `AGENTS.md`, `.claude/`, `.codex/`, `.agents/`, `.gitattributes`, `.gitignore`)과 패키지 추가(`npm install <패키지>`)는 P4만 한다. 필요하면 담당자 대상 코멘트로 요청한다. `package-lock.json` 충돌은 상대 쪽을 받은 뒤 `npm install`로 다시 만든다.
9. **배포는 P4의 에이전트만:** `firebase deploy --only hosting --config firebase.static.json` 이 명령 하나만 승인 없이 실행한다. 최신 main에서 build·test가 통과했을 때만 하고, 배포 후 URL에서 데모 경로를 확인하고 README의 `데모 URL: https://...`를 유지한다. 실패하면 재시도하지 않고 HUMAN QUEUE로.
10. **스코프 동결:** MVP(데모 경로 + 기록 + 통계 + 배포 URL) 밖의 새 기능은 만들지 않고 TASKS.md `## Backlog`에 `- 💡`로만 적는다.
11. **대화형 명령 금지:** 입력을 기다리는 명령에는 `-y`, `--yes`, `--no-edit`를 붙인다(`npm init -y`, `npx --yes`, `git merge --no-edit`). 개발 서버는 백그라운드로 띄우고 확인 후 종료한다. 모든 명령에 제한 시간을 둔다.

## 팀 구조: 메인 한 명이 전체 흐름을 관리한다

- 각자의 노트북에서 **Main = Codex(총괄)** 가 Claude Code 작업자 4명(`b1`·`b2` 빌더, `rv` 리뷰어, `qa` 테스터)을 병렬로 띄운다. 방법은 `$team` 스킬(`.agents/skills/team/SKILL.md`)과 `node .codex/team/team.mjs`.
- **GitHub 저장소를 바꾸는 일은 메인만 한다:** `git add/commit/push/pull/merge/rebase/checkout/stash`, `gh pr·issue` 쓰기, 배포, `npm install`. 메인은 작업자 결과를 build·test·리뷰로 확인한 뒤 직접 커밋·푸시한다.
- 작업자(`AFK_ROLE` 환경변수가 있는 Claude)는 메인이 준 `--scope` 안에서만 파일을 고치고(리뷰어는 수정 금지), 질문 없이 할당된 작업만 한 뒤 보고서(STATUS·CHANGED·VERIFIED·ISSUES·NEXT)를 남기고 멈춘다. TASKS·PROGRESS·TEAM 문서와 공용 계약은 메인이 고친다.
- Codex 자체 서브에이전트, Claude의 하위 에이전트(`agent_id`), Antigravity의 `invoke_subagent` 서브에이전트도 저장소를 바꾸지 못한다(읽기·실행·보고만).
- 강제는 훅이 한다: `.claude/hooks/main-only.mjs`(Codex `.codex/hooks.json`, Claude `.claude/settings.json`), Antigravity `.agents/hooks/ag.mjs`. 검사: `node .codex/team/team.test.mjs`.

## 항목 하나의 순서

1. `node .claude/hooks/team-sync.mjs --force`로 팀원 커밋을 받고, `docs/TEAM.md`에서 나 또는 `전체` 대상 열린 코멘트와 나에게 온 PR(`gh pr list`)을 먼저 본다.
2. 구현 → 직접 실행해 확인(build, test, 가능하면 브라우저로 데모 경로).
3. TASKS `[x]` → PROGRESS.md `## Log`에 `HH:MM ✅ 한 일 / 다음` 한 줄 → 커밋 → `git pull --rebase origin main` → `git push origin HEAD:main`.
4. 응답을 끝내지 말고 1번으로.

## 팀 동기화와 충돌 (자세한 건 CLAUDE.md §4-9·10, `.claude/skills/sync/SKILL.md`)

1. 20분마다 다른 사람의 커밋을 A/B/C/D 기준으로 리뷰해 부족한 점을 `docs/TEAM.md`에 `- [ ] 내이름 → 대상|전체 | 영역 | 내용 (파일:줄)`으로 남기고 푸시한 뒤 `node .claude/hooks/team-sync.mjs --mark-reviewed`.
2. 충돌은 늦게 푸시한 쪽이 해결한다. 문서는 양쪽 줄을 모두 남기고(`[x]`·`[!]` 우선), 코드는 두 의도를 모두 살린다. 5분 안에 못 풀면 `git rebase --abort` → `team/<내이름>/<주제>` 브랜치 푸시 → `gh pr create`(충돌 파일·양쪽 의도·제안안) → TEAM.md에 담당자 대상 코멘트 → main에서 계속. 담당자가 결정하고, 10분간 응답이 없으면 PR 작성자가 데모를 깨지 않는 쪽으로 병합하고 Decisions에 남긴다.
3. 그래도 안 되는 것만 HUMAN QUEUE에 해결 제안서로 올리고 우회해서 계속한다.

## 할 일이 없을 때 (심사 결과물이 생길 때까지 반복)

심사 결과물 = 앱 코드(`package.json` build) + README의 `데모 URL: https://...`. 상태 확인: `node -e "import('./.claude/hooks/lib.mjs').then(m=>console.log(m.deliverable()))"`

1. 팀원 커밋 리뷰와 코멘트 → 2. 결과물을 막는 것 찾기(데모 경로 버그·연결·배포·검증·README 근거만 TASKS에 추가하고 바로 시작) → 3. 막힌 파트 돕기(코멘트, 10분 무응답이면 브랜치+PR) → 4. 심사관 관점으로 데모 경로를 직접 실행해 약점 보완 → 5. 기다릴 것뿐이면 `sleep 120` 후 1번부터.

## 도구별 실행 방법

- **Claude Code:** `/afk`로 시작, `/afk off`로 종료. 훅은 `.claude/settings.json`.
- **Antigravity:** 세션 직전에 `node .agents/hooks/ag.mjs on`을 실행하고, 같은 대화에서 "AGENTS.md대로 TASKS.md 내 파트 항목을 처리하라"고 지시한 뒤 손을 뗀다. 끝내려면 `node .agents/hooks/ag.mjs off`. 상태는 `node .agents/hooks/ag.mjs status`. `.agents/hooks.json`의 훅이 남은 시간을 알려주고, 일반 명령을 자동 승인하고, 위험한 명령과 사람 몫 명령을 막고, 할 일이 남아 있으면 멈춤을 막는다. `.agents/skills/` 중 `afk`(`$afk`)는 Codex 전용이니 쓰지 않는다. 셀프 채점은 `judge` 스킬로 한다.
  - **서브에이전트(`.agents/agents/`)**: 심사관 `judge-founder`·`judge-engineer`·`judge-investor`와 `demo-qa`. 모두 파일을 고치지 않는 읽기·실행 전용이다.
  - **병렬 실행**: 심사관 3명은 `invoke_subagent` 한 번에 `Subagents` 배열로 함께 넘겨 동시에 돌린다(작업 공간 `inherit`). 데모 검증이 필요하면 `demo-qa`를 띄워 두고 기다리지 않고 내 다음 TASKS 항목을 계속한다. 결과가 오면 BROKEN·TOP_FIXES 중 결과물에 직결되는 것만 내 파트 TASKS에 넣는다.
  - **외부 스킬(munder-difflin, MIT)**: 기간 계산 `temporal`과 `today`·`thisWeek`·`last30Days` 등 단축 스킬, 읽기 전용 점검 `md-audit`, URL 요약 `md-fetch-summarize`, 삽화 `ian-xiaohei-illustrations`. 출처와 목록은 `.agents/skills/_munder-difflin/SOURCE.md`.
  - **코드를 쓰는 서브에이전트는 만들지 않는다.** 같은 노트북에서 두 에이전트가 같은 저장소를 고치면 팀원 4명 사이의 충돌 규칙이 깨진다. 병렬 구현은 팀원 간 파트 분담으로만 한다.
- **Codex(메인):** 독립 메시지로 `$afk`를 보내고 훅이 활성화를 확인한 세션에서만 작업한다. 이어서 `$team`대로 작업자를 나눠 띄운다. 항목을 시작하기 전 `node .codex/afk/afk.mjs status`를 실행한다. 검증은 `$verification-loop`, 웹 데모는 `$browser-qa`.
- 공통: 자유시간이 되면 하던 항목을 안전한 지점에서 끝내 커밋·푸시하고 PROGRESS.md 맨 위 `## 사람이 볼 것`(완료·막힘·HUMAN QUEUE·다음 계획)을 갱신한다.

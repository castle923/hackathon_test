---
name: afk
description: AFK 모드를 켜거나 끄고, 켜면 docs/TASKS.md를 사람 개입 없이 순서대로 처리한다. 세션 시작 직전에 사용자가 /afk를 입력할 때, 또는 /afk off로 끌 때 사용한다.
argument-hint: "[on|off|status]"
disable-model-invocation: true
---

# /afk: Away From Keyboard 자율 개발 모드

인자: `$ARGUMENTS` (비어 있으면 `on`)

## off / status
`node "$CLAUDE_PROJECT_DIR/.claude/hooks/afk-toggle.mjs" off` (또는 `status`)를 실행하고 결과 한 줄을 보고한 뒤 끝낸다.

## on
1. `node "$CLAUDE_PROJECT_DIR/.claude/hooks/afk-toggle.mjs" on` 실행.
2. 사전 점검 (1분 안에):
   - `docs/TASKS.md`에 `- [ ]` 항목이 있는가. 없으면 OFF로 되돌리고 `/kickoff`부터 하라고 안내한다.
   - 작업 트리가 커밋된 상태인가. 아니면 `wip: before AFK`로 커밋한다.
   - 이번 세션에 필요한 명령이 권한 프롬프트 없이 실행되는가(settings.json의 allow 목록). 막힐 명령은 HUMAN QUEUE로 보낸다.
3. 사용자에게 딱 한 줄 보고: `AFK ON. 남은 작업 N개, 다음: <항목>. 이제 손 떼셔도 됩니다.`
4. **바로 첫 작업을 시작한다.** 이후 규칙(CLAUDE.md §4)을 따른다:
   - 질문하지 않는다. 결정은 PROGRESS.md Decisions에 남긴다.
   - 항목 하나: 구현 → 실행·검증 → `[x]` 표시 → PROGRESS 로그 → 커밋
   - 막히면 `[!]`로 표시하고 사유를 적은 뒤 다음 항목으로
   - git 커밋·푸시·PR·병합은 승인 없이 직접 한다(CLAUDE.md §4-9·10). 항목 하나 커밋할 때마다 `/sync quick`.
   - 그 외 승인이 필요한 명령(gcloud deploy 등)은 실행하지 말고 HUMAN QUEUE에 넣는다. 권한 프롬프트에서 멈춰 있으면 세션 전체를 날린다.
   - 새 의존성이 필요하면 `search-first` Quick Mode로 5분 안에 결정한다.
   - 큰 기능을 끝내면 `verification-loop`(빌드·테스트·시크릿)를 돌리고, `demo-qa` 에이전트로 데모 경로를 검증한다. 웹 UI면 `browser-qa` Phase 1–2를 추가로 돌린다.
5. 멈추려 하면 Stop 훅이 다음 작업을 다시 넘겨준다. 그게 정상 동작이다.

## 자유시간(xx:40)이 되면
훅이 단계를 FREE로 알려준다. 하던 항목을 깔끔하게 끝내 커밋하고 `/sync`(받아오기·리뷰·푸시)를 한 뒤, HUMAN QUEUE 항목이 **해결 제안서 형식**(문제/시도한 것/제안 해결책/사람이 할 일·소요 시간/안 하면 영향)인지 다듬고, PROGRESS.md 맨 위에 **"사람이 볼 것"** 요약(완료, 막힘, HUMAN QUEUE, 다음 세션 계획 각 1–3줄)을 갱신한다. AFK 플래그는 사람이 `/afk off`로 끈다.

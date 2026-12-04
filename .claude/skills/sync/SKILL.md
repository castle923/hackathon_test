---
name: sync
description: 팀 동기화. GitHub에서 팀원 작업을 받아오고(pull --rebase), 팀원의 변경을 심사 기준으로 리뷰해 docs/TEAM.md 코멘트 보드에 부족한 파트를 코멘트로 남기고, 나에게 달린 코멘트를 처리한 뒤 푸시한다. /sync 입력 시, 훅이 팀 리뷰를 권할 때, 기능 하나를 커밋한 뒤 사용한다.
argument-hint: "[quick]"
---

# /sync: 받아오기 → 서로 리뷰 → 코멘트 → 푸시

`quick` 인자가 있으면 1·2·6단계만 한다(AFK 중 커밋 직후 용도). 전체 과정은 5분 안에 끝낸다.

1. **커밋**: 작업 트리에 변경이 있으면 지금 단위로 커밋한다(`feat:`/`fix:`/`wip:`). 깨진 상태면 `wip:`로.
2. **받아오기**: `git pull --rebase origin main`.
   - 충돌 시: `docs/*.md` 충돌은 **양쪽 줄을 모두 남기는** 식으로 해결(코멘트·로그·TASKS는 합집합). 코드 충돌은 상대 의도를 읽고 둘 다 살리도록 해결한 뒤 빌드를 확인한다. 5분 안에 안 되면 `git rebase --abort`하고 TEAM.md에 `전체` 대상 코멘트로 충돌 파일을 적는다.
3. **팀원 변경 리뷰**: 마지막 리뷰 이후 다른 사람의 커밋을 본다.
   `git log --since="<.claude/afk/sync.json의 lastReview, 없으면 1 hour ago>" --format="%h %an %s" --author-date-order` 에서 내 이름(`git config user.name`)이 아닌 것만, 필요한 파일만 `git show`로 읽는다.
   다음 기준으로 **부족한 파트**를 찾는다(CLAUDE.md §2 우선순위):
   - A 작동: 데모 경로를 깨거나 미완성인 부분, 실행 안 되는 코드, 하드코딩·TODO
   - D 주제: 주제와 연결 안 되는 기능, README/PRD에 주제 근거 누락
   - C 생산성 / B 확장성: 수치·출처 없음, URL 접근 불가
   - 담당 파트 표에서 상태가 오래 안 바뀐 파트, TASKS.md의 `[!]` 막힘
   - **열린 PR 확인**: `gh pr list --state open`. 나에게 온 충돌 PR(TEAM.md 코멘트나 본문에 내 이름/내 파트)이면 `gh pr diff`로 보고
     동의 → 충돌 해결 후 `gh pr merge <번호> --squash`, 수정 필요 → `gh pr comment <번호> --body "..."`로 구체적 대안 제시.
     PR이 열린 지 10분 넘었고 응답이 없으면 PR 작성자가 직접 결정·병합하고 PROGRESS.md Decisions에 근거를 남긴다.
4. **코멘트 작성**: `docs/TEAM.md` 코멘트 보드에 한 줄씩 추가한다.
   `- [ ] <내 이름> → <대상 이름|전체> | <A/B/C/D/코드/문서> | <무엇이 부족한지> (<파일:줄 또는 재현 절차>)`
   - 구체적이고 바로 행동 가능하게. 칭찬·중복 코멘트는 쓰지 않는다. 한 번에 최대 5개.
   - 내가 직접 5분 안에 고칠 수 있는 사소한 건 코멘트 대신 고치고 커밋한다.
5. **나에게 달린 코멘트 처리**: 대상이 나 또는 `전체`인 `- [ ]` 코멘트 중
   - 15분 이내로 할 수 있는 건 처리하고 `[x]` + ` ✅ <내 이름>: <방법>(<해시>)`
   - 더 큰 건 `docs/TASKS.md` 현재 세션 섹션에 `- [ ] [team] ...`로 옮기고 코멘트 아래 `  - ↩ <내 이름>: TASKS로 이동`
   - 동의 안 하면 `  - ↩ <내 이름>: <이유>`
   - 담당 파트 표의 내 행 "현재 상태"를 한 줄로 갱신한다.
6. **푸시**: `docs: team sync` 로 커밋 → `git pull --rebase origin main` → `git push origin HEAD`. 푸시가 거부되면 한 번 더 pull --rebase 후 재시도. `--force`는 절대 쓰지 않는다.
   - 푸시·PR·병합은 승인 없이 한다. 리베이스 충돌은 CLAUDE.md §4-10 프로토콜대로 에이전트끼리 해결한다(5분 넘으면 `team/<내이름>/<주제>` 브랜치 + PR + TEAM.md 코멘트 후 계속 진행).
7. `node "$CLAUDE_PROJECT_DIR/.claude/hooks/team-sync.mjs" --mark-reviewed` 실행 후 3줄 이내 보고: 받아온 커밋 수, 남긴 코멘트, 처리한 코멘트.

# TASKS: AFK 작업 큐

> 표기: `- [ ]` 할 일 · `- [x]` 완료 · `- [!]` 막힘(사유 기재)
> 한 항목은 15분 이내, 사람 없이 끝낼 수 있고, 완료를 검증할 수 있게 쓴다.
> **파트 표시**: 항목 맨 앞의 `[P1]`–`[P4]`는 그 파트 담당자의 에이전트에게만 넘어간다. 표시가 없으면 전원 대상이다.
> 충돌을 줄이려고 파트별로 섹션을 나눴다. **자기 파트 섹션만 고친다.**
> Stop 훅은 내 파트에 `- [ ]`가 남아 있으면 에이전트를 멈추지 않게 한다.

## 🔴 Review (최우선)

## P1 입력·결과 화면
- [ ] [P1] `src/features/check/CheckPage.tsx`: 텍스트 영역, 예시 문자 버튼 5종(P2 `samples.ts`, 아직 없으면 임시 상수), `검사하기`(빈 입력이면 비활성). 검증: 예시 선택 시 텍스트 영역이 채워짐
- [ ] [P1] 결과 카드: 위험도 배지(색+글자), 점수, 신호 목록과 쉬운 설명, 대처 안내. 검증: 예시 "택배"에서 위험 배지와 신호 2개 이상 표시
- [ ] [P1] 근거 하이라이트: Signal의 start·end로 원문에 `<mark>` 표시, 겹침 처리. 검증: 단위 테스트(겹치는 구간 2개)
- [ ] [P1] 신고 연락처 영역(112 경찰, 1332 금융감독원, 118 불법스팸 신고)과 "참고용, 최종 확인은 공식 기관에서" 문구. 검증: 모든 결과에 항상 표시
- [ ] [P1] 큰 글씨 모드 토글(localStorage 유지), 375px 가로 스크롤 없음, 버튼 44px 이상. 검증: Playwright 375px 측정
- [ ] [P1] 검사 시 `onChecked(result)` 호출로 P2 `saveCheck` 연결(App에서 주입). 검증: 검사 후 localStorage에 1건

## P2 판별 엔진·저장
- [ ] [P2] `src/data/types.ts`: PRD의 공용 계약 그대로 커밋하고 바로 푸시(다른 파트가 기다림). 검증: tsc 통과
- [ ] [P2] `src/engine/samples.ts`: 예시 문자 5종(택배 링크, 기관 사칭, 가족 사칭 송금, 청첩장·부고 링크, 정상 약속 문자)과 기대 위험도. 실제 번호·실존 URL은 쓰지 않는다(예: `example`, `000-0000`)
- [ ] [P2] `src/engine/rules.ts`: 신호 6종 규칙(정규식+키워드), 각 신호에 label·evidence·start·end·weight. 검증: vitest, 신호 종류별 테스트 1개 이상
- [ ] [P2] `src/engine/analyze.ts`: 가중치 합산 → 0–100 점수, 0–29 안전·30–59 주의·60+ 위험, 신호별 advice 중복 제거. 검증: 예시 5종이 기대 위험도와 일치
- [ ] [P2] `src/engine/mask.ts`: 전화번호·계좌번호·URL 마스킹 → preview(최대 80자). 검증: 테스트 3개
- [ ] [P2] `src/data/store.ts`: `saveCheck`·`listChecks`(최신순)·`deleteCheck`·`clearChecks`·`subscribe`, 키 `smishguard:v1`, 손상 데이터 방어, null-prototype 맵. 검증: vitest

## P3 기록·통계·AI 보충
- [ ] [P3] `src/features/history/HistoryPage.tsx`: 목록(시각, 위험도 배지, 미리보기, 주요 신호), 상세, 삭제, 빈 목록 안내. 검증: 시드 상태에서 10건 이상 표시
- [ ] [P3] 데모 시드: 최근 7일 검사 12건을 P2 `saveCheck`로 넣는 `seedIfEmpty()`(브라우저당 1회). 검증: 새 브라우저 첫 화면 통계가 비지 않음
- [ ] [P3] `src/features/stats/StatsPage.tsx`: 위험도별·신호 유형별 횟수, 최근 7일 막대. 차트 라이브러리 없이 CSS 막대. 검증: 시드 기준 합계 일치
- [ ] [P3] `src/features/insight/explain.ts`: `VITE_CHECK_API`가 비면 요청 없이 null, 실패해도 null(콘솔 에러 없음). 검증: env 없음/500/정상 3가지 테스트
- [ ] [P3] `server/index.mjs`: `POST /api/check` Gemini Flash 프록시(키는 `GEMINI_API_KEY`), 입력 2000자 제한, 키 없으면 503. `GET /healthz`. 검증: 로컬 `/healthz` 200

## P4 통합·배포·제출
- [x] [P4] Vite + React + TS 스캐폴딩(`package.json` build·test·typecheck 스크립트, vitest + jsdom + testing-library, `index.html`, `src/main.tsx`), 해시 라우팅 `#/`·`#/history`·`#/stats`, 상단 탭. 검증: `npm run build` 성공
- [x] [P4] 디자인 토큰(`src/styles/app.css`: `--accent`, `--danger`, `--caution`, `--safe`, 다크 모드, 명암비 AA), `.env.example`(`VITE_CHECK_API`, `GEMINI_API_KEY` 주석). 검증: 375·1280px 스크린샷
- [!] [P4] (P1·P2·P3 결과물 대기 — 자리와 연결 방법은 TEAM.md 코멘트) P1·P2·P3 연결(`CheckPage onChecked`→`saveCheck`, 앱 시작 시 `seedIfEmpty`). 파트 결과물이 아직 없으면 자리만 만들고 TEAM.md에 연결 방법 코멘트. 검증: 데모 경로 5단계 콘솔 에러 0
- [ ] [P4] 첫 배포 `firebase deploy --only hosting --config firebase.static.json` → README에 `데모 URL: https://...` 한 줄. 검증: URL에서 데모 경로 동작
- [ ] [P4] README 심사위원용: 첫 화면 3줄(누가·왜·어떻게), 데모 경로 5단계, A/B/C/D 근거(출처 또는 "추정"), 로컬 실행, 개인정보(원문 미저장) 설명. 검증: 새 클론에서 README 명령대로 실행됨

## Polish & Submit (코드 프리즈 이후)

## Backlog (스코프 동결: MVP 밖 아이디어, 체크박스 없이 `- 💡`로만)
- 💡 보호자에게 결과 요약 공유(링크 복사)
- 💡 이미지(문자 캡처) 업로드 판별

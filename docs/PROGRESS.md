# PROGRESS

## 사람이 볼 것 (자유시간마다 갱신)
- 완료:
- 막힘:
- 다음 세션:

## HUMAN QUEUE (사람이 자유시간에 처리)
- [ ] P4(castle923): `firebase login` 후 첫 배포 직접 1회 `firebase deploy --only hosting --config firebase.static.json` (README 세션 전 준비 5번). 이후 에이전트가 재배포

## Decisions (AFK 중 Claude가 내린 결정)
- vitest include를 `src/**/*.test.{ts,tsx}`로 제한: 하네스 `.codex/*.test.mjs`는 node 스크립트라 vitest에서 실패함

## Log
<!-- HH:MM ✅ 무엇 / 다음 -->
01:45 ✅ [P4] Vite+React+TS 스캐폴딩, 해시 라우팅(#/ #/history #/stats), 상단 탭, vitest — build·test 통과 / 다음: 디자인 토큰·.env.example
01:50 ✅ [P4] 디자인 토큰(app.css: accent/danger/caution/safe, 다크 모드, 큰 글씨 .large-text, 배지·버튼 44px), .env.example 확인 — 375px 가로 스크롤 0·탭 51px, 1280px 확인 / 다음: P1·P2·P3 연결(파트 결과물 대기)
01:52 ⏸ [P4] 통합: 파트 결과물 없음 → TEAM.md에 연결 계약 코멘트 / 다음: 첫 배포는 사람이 firebase login 후 직접(README 준비 절차)
01:45 ✅ [P4] Vite+React+TS 스캐폴딩, 해시 라우팅(#/ #/history #/stats), 상단 탭, vitest(src만) — build·test 통과 / 다음: 디자인 토큰·.env.example

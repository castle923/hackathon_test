# TEAM: 담당 파트 & 코멘트 보드

> 팀원(과 각자의 에이전트)이 서로 무엇이 부족한지 알려주는 곳. `/sync`가 읽고 쓴다.
> 훅(`team-sync.mjs`)이 나 또는 `전체` 대상 열린 코멘트를 보여준다.

## 담당 파트
<!-- 첫 칸: `git config user.name` / 별칭. 각자 자기 git user.name과 정확히 같은지 확인하고, 다르면 첫 칸에 추가할 것.
     아래 이름은 지난 테스트 팀 기준의 가정이다. 테스트 시작 전에 확정한다. -->
| 이름(git user.name / 별칭) | 담당 파트 | 소유 폴더 | 현재 상태 |
|---|---|---|---|
| didgustmd / YHS | P1 입력·결과 화면 | `src/features/check/` | 대기 |
| applekiwiwi4 / jiyjjy / apple | P2 판별 엔진·저장 (공용 계약) | `src/engine/`, `src/data/` | 대기 |
| jds | P3 기록·통계·AI 보충 설명 | `src/features/history/`, `src/features/stats/`, `src/features/insight/`, `server/` | 대기 |
| castle923 / castle | P4 통합·배포·제출 (하네스·패키지 담당) | `src/App.*`, `src/main.tsx`, `src/styles/`, `index.html`, `package.json`, `vite.config.ts`, `README.md`, `docs/`, 배포 설정 | 대기 |

> 규칙: **자기 소유 폴더만 고친다.** 남의 폴더를 고쳐야 하면 담당자 대상 코멘트를 남기거나 PR로 보낸다. 공용 계약(`src/data/types.ts`)은 P2만 고치고 선택 필드 추가만 한다. `package.json`(패키지 추가)과 하네스 파일은 P4만 고친다. 배포도 P4만 한다.

---

## 주제: 문자 지킴이 (자세한 내용은 `docs/PRD.md`)
**데모 핵심 경로 (A)**: 예시 문자 선택 → `검사하기` → 위험도·근거 하이라이트 → 대처 안내·신고 연락처 → 기록 → 통계
**스택**: React + Vite + TypeScript, localStorage(`smishguard:v1`), 규칙 기반 판별(기본) + Gemini 보충(선택, 서버 프록시), Firebase Hosting 정적 배포

### P1. 입력·결과 화면 — 데모의 얼굴 (A·B)
- 입력: 큰 텍스트 영역, 예시 문자 버튼 5종(택배, 기관 사칭, 가족 사칭, 청첩장/부고 링크, 정상 문자), `검사하기`
- 결과: 위험도 배지(색+글자, 색만으로 구분하지 않음), 점수, 근거 하이라이트(Signal의 start·end), 신호별 쉬운 설명, 대처 안내, 신고 연락처(112·1332·118), "참고용" 문구
- 큰 글씨 모드, 375px 모바일, 버튼 44px 이상
- `export function CheckPage(props: { onChecked?: (r: CheckResult) => void })`

### P2. 판별 엔진·저장 — 모두의 기반 (A·D)
- Session 1 첫 15분: `src/data/types.ts`(PRD의 공용 계약) 커밋 → 나머지는 이걸 기준으로 병렬 작업
- `analyze(text)`: 신호 6종 규칙(단축·의심 링크, 송금·계좌·상품권, 기관 사칭, 가족 사칭, 긴급 압박, 개인정보·인증번호 요구), 가중치 합산 → 점수·위험도, 신호별 advice
- `mask(text)`: 전화번호·계좌·URL 가림 → preview
- 저장: `saveCheck`·`listChecks`·`deleteCheck`·`clearChecks`·`subscribe`, 손상 데이터 방어
- 예시 문자 5종 상수(`src/engine/samples.ts`)와 각각의 기대 결과 테스트

### P3. 기록·통계·AI 보충 — 차별점 (C·D)
- 기록 목록(시각, 위험도, 마스킹 미리보기, 주요 신호), 상세, 삭제
- 통계: 위험도별·신호 유형별 횟수, 최근 7일 추이. 첫 화면이 비지 않게 데모 시드(P2 저장 함수 사용)
- `explain(text, result)`: `VITE_CHECK_API`가 있으면 서버에 요청, 없거나 실패하면 null(콘솔 에러 없이). `server/`에 Gemini 프록시

### P4. 통합·배포·제출 — 점수를 만드는 사람 (A·B·C·D)
- Session 1: Vite 스캐폴딩, 해시 라우팅(`#/`, `#/history`, `#/stats`), 레이아웃·디자인 토큰, `.env.example`
- 매 세션: 통합 확인, 데모 경로 QA, `firebase deploy --only hosting --config firebase.static.json`, README `데모 URL:`
- README: A/B/C/D 근거, before/after, 출처 또는 "추정"

## 코멘트 보드
<!--
형식(한 줄):  - [ ] 작성자 → 대상 | 영역(A/B/C/D/코드/문서) | 무엇이 부족한지 + 근거(파일:줄, 재현 절차)
- 대상: 상대의 git user.name, 별칭, 파트(P1–P4) 또는 `전체`
- 처리하면 [x]로 바꾸고 줄 끝에 ` ✅ 처리자: 어떻게(커밋 해시)` 를 붙인다.
- 동의하지 않으면 [x] 대신 아래 줄에 `  - ↩ 답변자: 이유` 를 들여써서 단다.
-->
- [ ] castle923 → 전체 | 코드 | 앱 뼈대 준비됨(3d75760). P4가 `src/App.tsx`에서 이렇게 붙인다: P1 `export function CheckPage({ onChecked })` (src/features/check/CheckPage.tsx), P2 `saveCheck` (src/data/store.ts), P3 `export function HistoryPage()`·`export function StatsPage()`·`seedIfEmpty()`. 이름·경로가 다르면 이 줄에 답변. 스타일은 src/styles/app.css 토큰(`.badge-danger/-caution/-safe`, `.card`, `.btn-primary`, `--tap` 44px)만 쓴다.

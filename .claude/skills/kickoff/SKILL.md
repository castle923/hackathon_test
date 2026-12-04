---
name: kickoff
description: AFK 해커톤 킥오프. 주제와 아이디어로 PRD.md와 AFK용 TASKS.md를 만들고 프로젝트를 스캐폴딩한다. 사용자가 /kickoff를 입력하거나 해커톤 아이디어 확정을 요청할 때 사용한다.
argument-hint: "<해커톤 주제> | <아이디어(선택)>"
---

# /kickoff: 아이디어를 AFK에서 실행할 수 있는 계획으로

입력: $ARGUMENTS

킥오프(12:30–14:00)에는 사람이 키보드를 쓸 수 있다. 이때 **사람의 결정이 필요한 것을 모두 확정**해야 이후 세션에서 Claude가 혼자 달릴 수 있다.

## 1. 확정할 것 (모자라면 이때만 사용자에게 질문한다)
- 해커톤 공식 주제 (D 점수의 기준, 곱셈)
- 해결할 문제와 대상 사용자 (B)
- 핵심 기능 1개와 데모 시나리오 3–5단계 (A)
- 생산성 개선 가설: before X분/단계 → after Y분/단계 (C)
- 스택. 기본값은 Gemini API(Flash) + 웹 프론트엔드 + Cloud Run 또는 Firebase Hosting. 사용자가 원하면 다른 것.
- 외부 키와 계정 준비 상태 (GEMINI_API_KEY, gcloud 로그인, GCP 프로젝트 ID)

질문은 AskUserQuestion으로 한 번에 묶는다. 아이디어가 없으면 주제에 맞고 심사 공식 (A+B+C)×D에서 유리한 후보 3개를 제안한다(생산성 도구, 대상 사용자가 넓을 것, 5시간 안에 데모가 될 것).

**ECC 스킬 활용 (킥오프에서만 쓰는 무거운 단계):**
- `product-lens` Mode 1(7개 질문)로 아이디어를 검증한다. 후보가 여럿이면 Mode 4(ICE)로 고르되, 노력(effort)은 "AFK 세션 3회 안에 끝나는가"로 평가한다.
- `market-research`로 대상 사용자 규모와 현재 들어가는 시간(before) 수치를 출처와 함께 확보해 PRD에 넣는다. 10분 안에 끝낸다.
- `search-first` Full Mode로 핵심 기능에 쓸 SDK·라이브러리·템플릿을 고르고, 그 결정을 PRD 아키텍처에 적는다.

## 2. `docs/PRD.md` 작성 (템플릿 구조 유지)
- 한 줄 피치, 문제, 대상 사용자와 규모(숫자), 해결책
- 핵심 기능(Must) / 있으면 좋은 기능(Should) / 안 하는 것(Won't)
- **데모 시나리오**: 심사관이 따라 할 단계별 경로
- **심사 기준 매핑 표**: A/B/C/D마다 무엇으로 증명할지
- 아키텍처 한 단락, 외부 의존성, 리스크와 fallback(API 실패 시 mock 등)

## 3. `docs/TASKS.md` 작성 (AFK 엔진의 연료)
- 세션별 섹션: `## Session 1 (14:00–14:40)`, `## Session 2`, `## Session 3`, `## Polish & Submit`
- 각 항목은 **15분 이내, 사람 없이 끝낼 수 있고, 완료 여부를 검증할 수 있게** 쓴다.
  - 좋은 예: `- [ ] POST /api/summarize 구현, Gemini 호출 실패 시 mock 응답 반환. curl로 200 확인`
  - 나쁜 예: `- [ ] 백엔드 만들기`
- Session 1 목표: 핵심 경로가 mock으로라도 끝까지 동작 (walking skeleton)
- Session 2 목표: 실제 Gemini 연동, 핵심 기능 완성, 기본 UI
- Session 3 목표: 데모 다듬기, 에러 처리, README에 A/B/C/D 근거와 수치
- 사람이 해야 하는 것(키 발급, 배포 승인)은 TASKS가 아니라 PROGRESS.md HUMAN QUEUE에 넣고, 자유시간에 처리하게 한다.

## 4. 스캐폴딩 (킥오프 시간 안에)
- 프로젝트 골격, `.env.example`, `.gitignore`, 실행 스크립트, 최소 README
- 웹 UI가 있으면 `ui-demo`와 `browser-qa`를 위해 Playwright를 미리 설치한다(`npm i -D playwright && npx playwright install chromium`).
- 의존성 설치와 hello-world 실행 확인. **세션 중에 설치나 권한 문제로 막히지 않도록 지금 끝낸다.**
- 커밋: `chore: kickoff scaffold`

## 5. 마무리 보고
PRD 요약 3줄, TASKS 개수(세션별), HUMAN QUEUE 항목, 그리고 "14:00 직전에 `/afk`를 실행하고 손을 떼세요"라는 안내.

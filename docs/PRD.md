# PRD: 문자 지킴이

> 테스트 실행용 주제. 실제 행사에서는 `/kickoff`로 공식 주제에 맞게 다시 쓴다.

- **해커톤 주제**: 사회 문제 — 스미싱·보이스피싱 문자 피해 (테스트용 가정)
- **한 줄 피치**: 수상한 문자를 붙여 넣으면 3초 안에 위험 신호와 해야 할 일을 쉬운 말로 알려주는 웹앱. 설치 없이 URL로 쓴다.

## 문제
- 택배·청첩장·부고·기관 사칭·가족 사칭("엄마 나 폰 고장났어") 문자가 계속 진화한다. 받은 사람은 그 자리에서 진짜인지 판단해야 하는데, 확인 방법(번호 검색, 기관 전화, 링크 확인)이 흩어져 있어 시간이 걸리고 고령층일수록 어렵다.
- 피해 규모와 대상 인구 수치는 공식 통계를 찾아 출처와 함께 넣는다. 출처가 없으면 "추정"으로 표시한다. (P4 담당, `market-research`)

## 대상 사용자와 규모
- 1차: 문자를 받고 의심되는 사람 누구나 (휴대폰 사용자 전체)
- 2차: 고령 부모의 문자를 대신 확인해 주는 자녀, 노인복지관 교육 담당자
- 규모 수치: (출처와 함께 기입)

## 해결책
- 문자 원문을 붙여 넣으면 규칙 기반 엔진이 위험 신호를 찾아 근거 문장에 하이라이트한다.
- 위험도 3단계(안전·주의·위험)와 점수, 신호별 쉬운 설명, 지금 할 일(링크 누르지 않기, 기관 대표번호로 직접 확인, 신고)을 보여 준다.
- Gemini가 연결되어 있으면 보충 설명을 덧붙인다. 없어도 전체 경로가 동작한다.

## 기능 범위
- Must: 문자 입력(붙여넣기 + 예시 문자 5종), 규칙 기반 판별, 결과 화면(위험도·근거 하이라이트·대처 안내·신고 연락처), 기록(마스킹 저장), 통계(유형별 횟수), 배포 URL
- Should: Gemini 보충 설명(서버 프록시), 큰 글씨 모드, 결과 공유용 요약 복사
- Won't: 문자 앱 연동·자동 수신 감시, 전화번호 DB 조회, 실제 신고 자동 접수, 로그인

## 데모 시나리오 (심사관이 따라 할 경로)
1. 첫 화면에서 예시 문자 "택배 주소 확인" 선택 (또는 직접 붙여넣기)
2. `검사하기` → 위험도 "위험"과 근거 하이라이트(단축 링크, 긴급 압박) 확인
3. 대처 안내와 신고 연락처(112·1332·118) 확인
4. `기록` 탭에서 방금 검사가 마스킹된 미리보기로 저장된 것 확인
5. `통계` 탭에서 유형별 횟수 확인

## 심사 기준 매핑
| 기준 | 증명 방법 | 증거 위치 |
|---|---|---|
| A. 의도대로 작동 | 데모 경로 5단계가 배포 URL에서 콘솔 에러 없이 동작, 예시 문자별 판별 테스트 | README, `src/engine/*.test.ts` |
| B. 사용자 확장성 | 설치·로그인 없이 URL, 모바일 375px, 큰 글씨 모드, 휴대폰 사용자 규모(출처) | README |
| C. 생산성 임팩트 | before: 번호 검색·기관 전화·지인 확인(분 단위, 출처 또는 추정) → after: 붙여넣기 1회·3초 | README, 실측 |
| D. 주제 적합성 (곱셈) | 사회 문제를 직접 다룸, 사칭 유형별 근거, 신고 연결 | README, PRD |

## 아키텍처
- React + Vite + TypeScript 정적 웹앱, 저장은 localStorage(`smishguard:v1`), 배포는 Firebase Hosting 정적 배포(`firebase.static.json`)
- 판별 엔진은 순수 함수(`src/engine/`), 화면과 분리해 테스트한다.
- Gemini 보충 설명은 선택: `server/`의 Node 프록시가 키를 숨긴다. `VITE_CHECK_API`가 비어 있으면 요청하지 않는다.

## 공용 계약 (`src/data/types.ts`, P2가 Session 1 첫 15분에 커밋)
```ts
export type RiskLevel = 'safe' | 'caution' | 'danger';
export type SignalKind = 'link' | 'money' | 'impersonation' | 'family' | 'urgency' | 'personal_info';
export interface Signal { kind: SignalKind; label: string; evidence: string; start: number; end: number; weight: number }
export interface CheckResult {
  id: string; checkedAt: number;            // epoch ms
  preview: string;                          // 마스킹한 미리보기(원문 저장 금지)
  level: RiskLevel; score: number;          // 0–100
  signals: Signal[]; advice: string[];
  source: 'rule' | 'gemini'; aiNote?: string;
}
// src/engine (P2):   analyze(text: string): CheckResult   — 동기, 규칙 기반
// src/data (P2):     saveCheck, listChecks, deleteCheck, clearChecks, subscribe
// src/features/insight (P3): explain(text, result): Promise<string | null>  — 실패 시 null
```

## 외부 의존성 / 키
- 없음(필수). 선택: `GEMINI_API_KEY`(서버 전용)

## 리스크와 Fallback
- 오탐·미탐: "참고용, 최종 확인은 공식 기관" 문구 상시 표시, 신호별 근거를 보여 줘서 사용자가 판단하게 한다.
- 개인정보: 원문을 저장하지 않는다. 전화번호·계좌·URL은 마스킹한다.
- Gemini 실패: 규칙 기반 결과만 표시, 콘솔 에러 없이.

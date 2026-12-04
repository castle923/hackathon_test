# munder-difflin 스킬 (외부)

출처: https://github.com/HarnessMD/munder-difflin @ `d1026619c9126f93ebc72370a858542265fc0b65` (MIT, `LICENSE`).
Antigravity의 `.agents/skills/<이름>/SKILL.md` 형식으로 옮겼다. 프론트매터는 `name`·`description`만 남기고(`allowed-tools`·`version` 제거), 경로를 이 저장소 기준으로 바꿨다.

| 스킬 | 용도 |
|---|---|
| `temporal` + 날짜 단축 12개(today, yesterday, thisWeek, lastWeek, last7Days, last30Days, thisMonth, lastMonth, thisQuarter, lastQuarter, thisYear, lastYear) | "오늘/지난주/이번 분기" 같은 기간을 정확한 날짜 범위로 계산. `node .agents/skills/temporal/when.mjs <window>` (읽기 전용) |
| `md-audit` | 읽기 전용 코드 점검 보고서(버그·비밀값·TODO·죽은 export) |
| `md-fetch-summarize` | URL 내용을 요약 |
| `ian-xiaohei-illustrations` | 글에 넣을 손그림 삽화 기획·생성(이미지 생성 도구 필요, 예시 이미지 13MB는 제외) |

가져오지 않은 것: `capabilities`, `md-hive-sync`(munder-difflin 앱의 hive·broker·inbox가 있어야 동작), `.claude/skills/sample.md`(빈 파일).

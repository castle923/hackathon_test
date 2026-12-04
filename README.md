# 문자 지킴이 (테스트)

수상한 문자를 붙여 넣으면 위험 신호와 해야 할 일을 쉬운 말로 알려주는 웹앱. 2026 DevFest AFK 해커톤 하네스 테스트용 주제다.

데모 URL: https://hackathon-6343c.web.app

> 현재는 앱 뼈대(탭·라우팅·신고 연락처)만 배포됐다. 검사·기록·통계 화면은 각 파트 결과물이 들어오는 대로 재배포한다.

- 제품 설명과 데모 경로: [docs/PRD.md](docs/PRD.md)
- 파트와 소유 폴더: [docs/TEAM.md](docs/TEAM.md)
- 작업 큐: [docs/TASKS.md](docs/TASKS.md) · 진행 기록과 사람이 할 일: [docs/PROGRESS.md](docs/PROGRESS.md)

---

## 하네스 사용법 (팀원용)

AFK 세션(40분)에는 사람이 키보드를 쓸 수 없어서, 에이전트가 질문·승인 없이 `docs/TASKS.md`를 처리하도록 구성했다. 규칙은 [CLAUDE.md](CLAUDE.md)(원본)와 [AGENTS.md](AGENTS.md)(Codex·Antigravity용 요약).

### 세션 전에 각자 할 일

1. 저장소 클론, `git config user.name`이 [docs/TEAM.md](docs/TEAM.md) 담당 표 첫 칸과 같은지 확인
2. Node.js 18 이상. Windows PowerShell이면 `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned`(npm·firebase 실행 차단 해제)
3. `gh auth login`(PR을 쓰기 위해), 푸시 한 번 시험
4. 쓰는 도구에서 이 폴더를 한 번 열어 신뢰 확인 창을 미리 넘긴다
5. P4(배포 담당)만: `firebase login` 후 첫 배포를 직접 한 번

### Claude Code

`.claude/settings.json`이 권한 확인을 끄고(위험 명령은 deny), 훅이 시간·작업 큐·팀 코멘트를 알려주고 멈춤을 막는다. 세션 직전에 `/afk`, 끝나면 `/afk off`.

### Antigravity

`AGENTS.md`를 규칙으로 읽고, `.agents/hooks.json`의 훅이 같은 역할을 한다(일반 명령 자동 승인, 위험·사람 몫 명령 차단, 할 일이 남으면 멈춤 방지). 세션 직전에:

```powershell
node .agents/hooks/ag.mjs on
```

그다음 에이전트에게 "AGENTS.md대로 TASKS.md의 내 파트 항목을 처리하라"고 지시하고 손을 뗀다. 셀프 채점은 "judge 스킬로 채점하라"고 하면 심사관 서브에이전트 3명(`.agents/agents/`)이 병렬로 돈다. 끝내려면 `node .agents/hooks/ag.mjs off`. Antigravity 설정에서 Terminal execution policy를 Turbo, Review policy를 Always Proceed로 두고, Customizations > Hooks에서 훅이 켜져 있는지 확인한다.

### Codex (메인) + Claude 작업자

각 노트북에서 **Codex가 메인(총괄)** 이고, Claude Code 4개가 작업자(빌더 `b1`·`b2`, 리뷰어 `rv`, 테스터 `qa`)로 병렬로 돈다. GitHub 저장소를 바꾸는 일(커밋·푸시·pull·병합·PR·배포·패키지 설치)은 **메인만** 한다. 작업자는 메인이 준 경로 안에서만 파일을 고치고 보고서를 남긴다. 리뷰어는 파일을 고치지 않는다. 훅이 이 규칙을 강제한다.

- 세션 전 준비: `claude`에 로그인하고, 이 폴더에서 `claude`를 한 번 대화형으로 실행해 신뢰 확인 창을 수락한다. Codex에서 `/hooks`로 바뀐 훅을 신뢰한다.
- 시작: Codex에 독립 메시지로 `$afk`를 보낸 뒤 "`$team`대로 진행하라"고 지시한다.
- 메인이 쓰는 명령: `node .codex/team/team.mjs spawn|status|wait|result|changed|stop`. 작업자 로그는 `.claude/afk/workers/`에 남는다(커밋 안 됨).
- 규칙 검사: `node .codex/team/team.test.mjs`.

설정 파일은 `.codex/config.toml`(승인 없음)과 `.codex/hooks.json`이다.

### 배포

P4의 에이전트만 실행한다: `firebase deploy --only hosting --config firebase.static.json` (프로젝트 `hackathon-6343c`, `.firebaserc`).

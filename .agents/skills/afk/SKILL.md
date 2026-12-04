---
name: afk
description: DevFest AFK 작업 큐를 명시적으로 시작하거나 중지하고 현재 상태를 조회한다.
---

# afk

훅의 활성화 메시지를 받은 경우에만 작업을 시작한다. 사용자 입력은 독립 메시지 `$afk`, `$afk on`, `$afk off`, `$afk status`, `$afk practice`다. off와 status에서는 결과를 보고하고 멈춘다. practice는 행사일 외 승인된 작업을 40분 이내에 연습하는 데 사용한다. 활성 상태를 임의로 생성하지 않는다. AGENTS.md를 따라 첫 미완료 항목, 실행·검증, 큐 상태, PROGRESS 순서로 작업한다. 각 작업 전에 상태를 확인한다.

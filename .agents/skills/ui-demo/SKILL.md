---
name: ui-demo
description: DevFest AFK 웹 데모를 Playwright로 리허설하고 커서와 자막이 보이는 WebM을 기록한다.
---

# ui-demo

승인된 UI를 탐색하고 PRD/VIDEO_SCRIPT에 맞춰 안정적인 로케이터와 실제 입력 단계를 찾는다. 녹화 전 리허설에서 핵심 결과를 assertion으로 확인한다. 통과한 흐름만 1280×720 WebM으로 녹화하며 표시 커서가 실제 이동을 따라가게 하고 장면 자막을 넣는다. 페이지 이동 후 오버레이를 다시 넣고 입력과 결과를 읽을 시간을 둔다. 컨텍스트를 닫아 영상을 완성하고 `docs/demo/demo.webm`로 저장한 뒤 재생, 커서, 자막을 확인한다.

[원본 ECC 출처 및 MIT 라이선스](../../../.claude/skills/_ecc/SOURCE.md).

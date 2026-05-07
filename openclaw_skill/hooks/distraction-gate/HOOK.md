---
name: chronoclaw_distraction_gate
description: >
  Intercepts every session and message event. Calls ChronoClaw bridge
  to check distraction probability and fire nudges when threshold exceeded.
  Implements the earned-intervention gate and policy manager.
events:
  - session.started
  - message.received
  - agent.turn.completed
enabled: true
---

# Distraction Gate Hook

Fires the ChronoClaw full check after every agent turn completes.
Respects earned gate, cooldowns, and calendar-busy state.

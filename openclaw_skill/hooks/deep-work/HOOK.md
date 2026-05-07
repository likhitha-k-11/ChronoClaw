---
name: chronoclaw_deep_work
description: >
  Detects deep work state by monitoring session inactivity patterns and
  user-declared focus mode. Signals the bridge to suppress non-critical
  nudges during deep work periods.
events:
  - session.started
  - message.received
enabled: true
---

# Deep Work Detector Hook

Heuristic detection: if the user sends a "focus mode" / "do not disturb"
signal, or if there has been no inbound message for 25+ minutes (proxy
for uninterrupted work), emits a DEEP_WORK signal to the bridge.

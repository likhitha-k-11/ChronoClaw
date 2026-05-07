---
name: chronoclaw_policy_manager
description: >
  Listens for user responses to ChronoClaw nudges. When a user accepts
  or dismisses a nudge (via message keywords), records the response to
  the bridge so the policy manager can adapt cooldowns and wording.
events:
  - message.received
enabled: true
---

# Policy Manager Hook

Keyword detection on inbound user messages to capture nudge responses.
Accepted keywords: "ok", "yes", "sure", "taking a break", "on it"
Dismissed keywords: "no", "not now", "later", "stop", "dismiss", "skip"

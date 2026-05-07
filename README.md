# ChronoClaw — Complete Setup & Architecture Guide

ChronoClaw is a behavioural productivity agent built **on top of OpenClaw**.
It adds focus monitoring, distraction prediction, wellness nudges, and
exam/task scheduling intelligence to any running OpenClaw instance.

---

## Architecture Overview

```
┌─────────────────────────────────────────────────────────────┐
│                     OpenClaw Gateway                         │
│  (Node.js, runs on your machine — WhatsApp / Telegram / etc) │
│                                                              │
│  ┌─────────────────┐   ┌──────────────────┐                 │
│  │  ChronoClaw      │   │   Cron Jobs       │                 │
│  │  SKILL.md        │   │  - 5min check     │                 │
│  │  (context rules) │   │  - daily exam scan│                 │
│  └────────┬────────┘   │  - weekly retrain │                 │
│           │             │  - analytics      │                 │
│  ┌────────▼────────┐   └────────┬──────────┘                │
│  │  Hooks           │           │                             │
│  │  - distraction-  │◄──────────┘                            │
│  │    gate          │                                         │
│  │  - policy-mgr    │  HTTP (exec tool / curl)               │
│  │  - deep-work     │                                         │
│  └────────┬─────────┘                                        │
└───────────┼──────────────────────────────────────────────────┘
            │ localhost:5050
            ▼
┌─────────────────────────────────────────────────────────────┐
│              ChronoClaw Python Bridge                         │
│              (Flask, runs alongside OpenClaw)                 │
│                                                              │
│  app.py            ← REST API (12 endpoints)                 │
│  decision_engine.py ← Full intervention logic                │
│  distraction_model.py ← Random Forest predictor             │
│  pattern_detector.py ← KMeans habit clustering              │
│  database.py       ← SQLite (all data local)                 │
│  analytics.py      ← Dashboard data + HTML report           │
└────────────────────────────┬────────────────────────────────┘
                              │ optional (fills OS gaps)
                              ▼
┌─────────────────────────────────────────────────────────────┐
│           Android Companion App (optional)                    │
│                                                              │
│  UsageStats API  → real app tracking                         │
│  App switch count → deep-work detection signal               │
│  Calendar read   → meeting-aware silence                     │
│  Posts to bridge every 5 min over local WiFi                 │
└─────────────────────────────────────────────────────────────┘
```

---

## Feature Coverage

| Feature | How it's implemented | Status |
|---|---|---|
| Event bus | OpenClaw Gateway WebSocket + Hooks | ✅ |
| Intent / intervention engine | Hooks + decision_engine.py | ✅ |
| Action dispatcher | OpenClaw `message` tool | ✅ |
| Policy manager (adaptive nudges) | policy-manager hook + DB | ✅ |
| Privacy / local processing | All data in ~/.chronoclaw | ✅ |
| Distraction predictor (ML) | Random Forest, sklearn | ✅ |
| Pattern detection | KMeans + rule-based clusters | ✅ |
| Deep-work detection | Heuristic hook (inactivity/keywords) | ✅ partial |
| Deep-work via real OS signals | Android companion UsageStats | ✅ with companion |
| Pre-emptive distraction alert | 5-min cron + ML predict | ✅ |
| Earned intervention gate | 30-min productive threshold | ✅ |
| Adaptive nudge strategy | Dismiss counter → cooldown+wording | ✅ |
| Context-aware silence (calendar) | Bridge checks calendar before firing | ✅ |
| Silence during calls/navigation | Android companion (future) | ⚠️ gap |
| Break suggestions (90 min) | Standing order + cron | ✅ |
| Hydration alerts | 2h cron + session state | ✅ |
| Meal reminders | 12pm/6pm cron | ✅ |
| Fatigue detection (typing) | Not possible without OS access | ❌ gap |
| Exam/test date reminders | Daily scan cron + escalation | ✅ |
| Smart calendar blocking | Bridge calls iCal/Google API | ✅ partial |
| Task-based nudges | SKILL.md + decision_engine check | ✅ |
| Analytics dashboard | analytics.py + HTML report | ✅ |
| Weekly model retraining | Sunday 3am cron → retrain | ✅ |
| App usage tracking | Android companion | ✅ with companion |
| Multi-channel delivery | WhatsApp, Telegram, Discord etc. | ✅ (OpenClaw) |

---

## Setup: Step by Step

### Step 1 — Install OpenClaw

```bash
npm install -g openclaw@latest
openclaw onboard --install-daemon
```

### Step 2 — Set up the Python bridge

```bash
cd chronoclaw/python_bridge
pip install -r requirements.txt --break-system-packages

# Initialise DB and train initial ML model
python3 -c "from database import init_db; init_db()"
python3 distraction_model.py train

# Start the bridge (keep this running alongside OpenClaw)
python3 app.py
# → Running on http://127.0.0.1:5050
```

Auto-start on macOS/Linux with systemd or launchd:

```bash
# Linux systemd example
cat > ~/.config/systemd/user/chronoclaw.service << EOF
[Unit]
Description=ChronoClaw Python Bridge

[Service]
ExecStart=python3 /path/to/chronoclaw/python_bridge/app.py
Restart=always
Environment=CHRONOCLAW_PORT=5050

[Install]
WantedBy=default.target
EOF
systemctl --user enable --now chronoclaw
```

### Step 3 — Install the OpenClaw skill + hooks

```bash
# Copy skill into OpenClaw workspace
mkdir -p ~/.openclaw/workspace/skills/chronoclaw
cp -r chronoclaw/openclaw_skill/skills/chronoclaw ~/.openclaw/workspace/skills/
cp -r chronoclaw/openclaw_skill/hooks ~/.openclaw/workspace/skills/chronoclaw/
cp -r chronoclaw/python_bridge ~/.openclaw/workspace/skills/chronoclaw/bridge

# Merge openclaw.config.json into your ~/.openclaw/openclaw.json
# (manually merge the keys, or use openclaw configure)
```

### Step 4 — Register cron jobs

```bash
cd chronoclaw/openclaw_skill/crons
node setup_crons.js

# Verify
openclaw cron list
```

### Step 5 — Verify everything works

```bash
# Check bridge
curl http://127.0.0.1:5050/status

# Trigger a manual check
curl http://127.0.0.1:5050/check

# Check skills loaded
openclaw skills list

# Check hooks registered
openclaw hooks list

# Send a test message to your configured channel
openclaw agent --message "Start session, I'm studying chapter 5 of data structures"
```

### Step 6 (optional) — Android companion

1. Open `chronoclaw/android_companion/` in Android Studio.
2. Update `bridgeUrl` in `MainActivity.kt` to your machine's local IP.
3. Build and install on your Android device.
4. Grant **Usage Access** permission when prompted.
5. The companion will start posting signals to the bridge every 5 minutes.

---

## Daily Usage

### Starting a session
Tell OpenClaw: *"I'm starting to study — working on chapter 3 of algorithms"*

OpenClaw will:
- Call `POST /session/start`
- Call `POST /task` with your stated goal
- Begin the 30-minute productive time counter

### Adding exam dates
Tell OpenClaw: *"I have my maths exam on 2026-05-20"*

OpenClaw will call `POST /events` and schedule escalating reminders.

### Checking your progress
Ask: *"How's my focus been this week?"*

OpenClaw calls `GET /analytics?days=7` and gives you a clean summary.

### Dismissing nudges
Just reply *"not now"* or *"stop"* — the policy manager records the dismissal
and increases the cooldown for that nudge type automatically.

### Deep work mode
Say *"focus mode"* — all non-critical nudges are suppressed until you say
*"done"* or *"back"*.

---

## File Structure

```
chronoclaw/
├── python_bridge/
│   ├── app.py                  ← Flask REST API (12 endpoints)
│   ├── database.py             ← SQLite schema + queries
│   ├── decision_engine.py      ← Full intervention logic
│   ├── distraction_model.py    ← Random Forest ML predictor
│   ├── pattern_detector.py     ← KMeans habit clustering
│   ├── analytics.py            ← Dashboard data + HTML report
│   └── requirements.txt
│
├── openclaw_skill/
│   ├── skills/chronoclaw/
│   │   └── SKILL.md            ← Agent context injection
│   ├── hooks/
│   │   ├── distraction-gate/   ← Intervention gate hook
│   │   ├── policy-manager/     ← Nudge accept/dismiss tracking
│   │   └── deep-work/          ← Deep work detection hook
│   ├── crons/
│   │   └── setup_crons.js      ← Register all scheduled jobs
│   └── openclaw.config.json    ← Config snippet to merge
│
├── android_companion/
│   ├── MainActivity.kt         ← Entry point + permission request
│   ├── MonitoringService.kt    ← Foreground service
│   └── AndroidManifest.xml     ← All permissions declared
│
└── README.md                   ← This file
```

---

## Remaining Gaps (and how to close them)

### Gap 1: Fatigue detection via typing speed
OpenClaw has no keyboard metadata access on desktop, and Android's
accessibility service is high-risk to ship. **Workaround**: use
session duration + distraction count as a fatigue proxy.

### Gap 2: Silence during phone calls
Android companion can be extended with `TelephonyManager.CALL_STATE_*`
listener to post `POST /deep_work {"active": true}` during calls.
One additional permission needed: `READ_PHONE_STATE`.

### Gap 3: Silence during GPS navigation
Android companion: listen for `android.intent.action.NAVIGATION_STARTED`
broadcast from Google Maps to trigger deep work mode.

### Gap 4: True TFLite on-device ML
The sklearn Random Forest running via Python bridge achieves the same
prediction quality as TFLite. TFLite is only needed if you want inference
with no Python runtime (e.g. pure Flutter app). Deferred to v2.

---

## Environment Variables

| Variable | Default | Description |
|---|---|---|
| `CHRONOCLAW_PORT` | `5050` | Bridge server port |
| `CHRONOCLAW_DB` | `~/.chronoclaw/chronoclaw.db` | SQLite path |
| `CHRONOCLAW_MODEL` | `~/.chronoclaw/distraction_model.pkl` | ML model path |
| `CHRONOCLAW_BRIDGE` | `http://127.0.0.1:5050` | Bridge URL (used by hooks) |

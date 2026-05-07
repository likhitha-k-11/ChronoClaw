"""
ChronoClaw — Decision Engine
------------------------------
Replaces the original 15-line decision_engine.py with a full
rule-based + ML hybrid intervention system.

Called by the Flask bridge API and directly by OpenClaw exec tool.
"""

import sys
import os
from datetime import datetime, timezone, timedelta
from database import get_conn

sys.path.insert(0, os.path.dirname(__file__))
from database import (
    get_events, get_recent_activities, get_or_create_session,
    get_policy, log_nudge, update_session, get_conn
)


NUDGE_VARIANTS = {
    "distraction": [
        "You might be drifting from your task — want to refocus?",
        "Heads up: looks like a distraction window is opening.",
        "Quick check-in: still working on your current task?",
        "You've been context-switching — take a breath and refocus.",
    ],
    "break": [
        "You've been working hard for 90+ minutes. A 5-min break will help.",
        "Time for a short break — your brain will thank you.",
        "90 minutes of focus deserves a reset. Step away briefly.",
        "Consider a quick break — sustained focus works best in sprints.",
    ],
    "hydration": [
        "You've been at it for 2+ hours. Have you had water recently?",
        "Hydration check — grab a glass of water before continuing.",
        "Long session alert: staying hydrated keeps you sharper.",
        "Water break? You've been working for a while.",
    ],
    "meal": [
        "It's past mealtime and you haven't stepped away. Time to eat?",
        "Don't skip meals — your focus will dip if you do.",
        "Meal reminder: you've been in work mode through lunch/dinner.",
        "Food fuels focus. Time to take a proper meal break.",
    ],
    "exam": [
        "Exam coming up in {days} day(s): {name}. Stay on track!",
        "Reminder: {name} is {days} day(s) away. Are you prepared?",
        "{name} in {days} day(s) — now's a good time to review.",
        "Heads up: {name} is approaching ({days} day(s)). Keep focused.",
    ],
}


def _cooldown_ok(nudge_type: str) -> bool:
    policy = get_policy(nudge_type)
    if not policy:
        return True
    last = policy.get("last_fired")
    if not last:
        return True
    cooldown = policy.get("cooldown_mins", 30)
    elapsed = (datetime.now(timezone.utc).replace(tzinfo=None) - datetime.fromisoformat(last)).total_seconds() / 60
    return elapsed >= cooldown


def _get_variant(nudge_type: str) -> str:
    policy  = get_policy(nudge_type)
    variant = policy.get("wording_variant", 0) if policy else 0
    options = NUDGE_VARIANTS.get(nudge_type, [""])
    return options[variant % len(options)]


def _calendar_busy_now() -> bool:
    """Return True if there is a calendar event marked as meeting happening right now."""
    now   = datetime.now(timezone.utc).replace(tzinfo=None)
    events = get_events()
    for e in events:
        if e.get("type") == "meeting":
            try:
                ev_dt = datetime.fromisoformat(e["date"])
                # treat meetings as 1-hour blocks
                if ev_dt <= now <= ev_dt + timedelta(hours=1):
                    return True
            except Exception:
                continue
    return False


def earned_gate_ok(session) -> bool:
    """Intervention only allowed after configured productive threshold (default 30 min)."""
    productive_mins = session.get("productive_mins", 0)
    return productive_mins >= 30


def check_distraction_alert(session_id: int = None) -> dict | None:
    """
    Call the ML predictor. If probability >= 0.8 and not in deep work,
    fire a pre-emptive distraction alert.
    """
    if _calendar_busy_now():
        return None
    if not _cooldown_ok("distraction"):
        return None

    session = get_or_create_session()
    if not earned_gate_ok(session):
        return None

    try:
        from distraction_model import predict_from_db
        result = predict_from_db()
    except Exception as e:
        return {"error": str(e)}

    if result.get("should_alert"):
        msg = _get_variant("distraction")
        log_nudge("distraction", msg, session.get("id"))
        return {
            "nudge_type":  "distraction",
            "message":     msg,
            "probability": result["probability"],
            "action":      "send_message",
        }
    return None


def check_break_suggestion(session) -> dict | None:
    """After 90 min continuous productive work, suggest a break."""
    if session.get("break_suggested"):
        return None
    if _calendar_busy_now():
        return None
    if not _cooldown_ok("break"):
        return None

    productive_mins = session.get("productive_mins", 0)
    if productive_mins >= 90:
        msg = _get_variant("break")
        log_nudge("break", msg, session.get("id"))
        update_session(session["id"], break_suggested=1)
        return {
            "nudge_type": "break",
            "message":    msg,
            "action":     "send_message",
        }
    return None


def check_hydration(session) -> dict | None:
    """After 2h session, fire hydration alert if not already sent."""
    if session.get("hydration_sent"):
        return None
    if _calendar_busy_now():
        return None
    if not _cooldown_ok("hydration"):
        return None

    start = datetime.fromisoformat(session["start_time"])
    elapsed_h = (datetime.now(timezone.utc).replace(tzinfo=None) - start).total_seconds() / 3600
    if elapsed_h >= 2.0:
        msg = _get_variant("hydration")
        log_nudge("hydration", msg, session.get("id"))
        update_session(session["id"], hydration_sent=1)
        return {
            "nudge_type": "hydration",
            "message":    msg,
            "action":     "send_message",
        }
    return None


def check_meal_reminder(session) -> dict | None:
    """If past meal time and user hasn't stepped away, remind them."""
    if session.get("meal_sent"):
        return None
    if _calendar_busy_now():
        return None
    if not _cooldown_ok("meal"):
        return None

    now   = datetime.now(timezone.utc).replace(tzinfo=None)
    hour  = now.hour
    is_meal_time = (12 <= hour <= 14) or (18 <= hour <= 20)
    if not is_meal_time:
        return None

    recent = get_recent_activities(minutes=20)
    non_work = [a for a in recent if a["type"] not in ("study", "idle")]
    if non_work:
        return None  # user already stepped away

    msg = _get_variant("meal")
    log_nudge("meal", msg, session.get("id"))
    update_session(session["id"], meal_sent=1)
    return {
        "nudge_type": "meal",
        "message":    msg,
        "action":     "send_message",
    }


def check_exam_reminders() -> list[dict]:
    """
    Escalating exam reminders: 7 days, 1 day, 1 hour out.
    Returns list of nudges to fire (may be multiple exams).
    """
    nudges  = []
    events  = get_events()
    now     = datetime.now(timezone.utc).replace(tzinfo=None)

    for event in events:
        try:
            ev_date  = datetime.fromisoformat(event["date"])
            days_left = (ev_date - now).total_seconds() / 86400
            hours_left = days_left * 24

            fire = False
            if hours_left <= 1 and not event.get("notified_1h"):
                fire    = True
                col     = "notified_1h"
                days_str = "less than 1 hour"
            elif hours_left <= 24 and not event.get("notified_1d"):
                fire    = True
                col     = "notified_1d"
                days_str = "1 day"
            elif days_left <= 7 and not event.get("notified_1w"):
                fire    = True
                col     = "notified_1w"
                days_str = f"{int(days_left)} days"
            else:
                continue

            if fire:
                variant = _get_variant("exam")
                msg = variant.format(name=event["name"], days=days_str)
                log_nudge("exam", msg)
                with get_conn() as conn:
                    conn.execute(f"UPDATE events SET {col}=1 WHERE id=?", (event["id"],))
                nudges.append({
                    "nudge_type": "exam",
                    "message":    msg,
                    "event":      event["name"],
                    "days_left":  round(days_left, 2),
                    "action":     "send_message",
                })
        except Exception:
            continue

    return nudges


def check_task_nudge(task: str, session_id: int) -> dict | None:
    """
    If user set a task and recent activity shows unrelated app usage,
    ask 'Still on <task>?'
    """
    if not task or _calendar_busy_now():
        return None
    if not _cooldown_ok("distraction"):
        return None

    recent = get_recent_activities(minutes=10)
    distracted = [a for a in recent if a["type"] == "distraction"]
    if len(distracted) >= 2:
        msg = f"You set a task: \"{task}\" — still on it, or do you need to refocus?"
        log_nudge("distraction", msg, session_id)
        return {
            "nudge_type": "task_check",
            "message":    msg,
            "task":       task,
            "action":     "send_message",
        }
    return None


def run_full_check(task: str = None) -> dict:
    """
    Master check — called by OpenClaw cron every 5 minutes.
    Returns all nudges that should fire right now.
    """
    session = get_or_create_session()
    nudges  = []

    distraction = check_distraction_alert(session.get("id"))
    if distraction and "error" not in distraction:
        nudges.append(distraction)

    brk = check_break_suggestion(session)
    if brk:
        nudges.append(brk)

    hydration = check_hydration(session)
    if hydration:
        nudges.append(hydration)

    meal = check_meal_reminder(session)
    if meal:
        nudges.append(meal)

    exam_nudges = check_exam_reminders()
    nudges.extend(exam_nudges)

    if task:
        task_nudge = check_task_nudge(task, session.get("id"))
        if task_nudge:
            nudges.append(task_nudge)
    
    if len(nudges) == 0:
        try:
            with get_conn() as conn:
                 row = conn.execute("""
                SELECT * FROM activities
                ORDER BY id DESC LIMIT 1
            """).fetchone()
           

            if row:
                duration = row["duration_s"]
                app = row["app_name"]
                print("DEBUG ROW:", dict(row))
                if duration > 1800:
                    nudges.append({
                        "nudge_type": "distraction",
                        "message": f"You've been on {app} for a long time. Take a break and get back to work!",
                        "action": "send_message"
                    })
        except Exception as e:
            print("Fallback Error:", str(e))

    return {
        "timestamp":     datetime.now(timezone.utc).replace(tzinfo=None).isoformat(),
        "session_id":    session["id"],
        "nudges":        nudges,
        "nudge_count":   len(nudges),
        "productive_mins": session.get("productive_mins", 0),
    }


if __name__ == "__main__":
    import json
    task = sys.argv[1] if len(sys.argv) > 1 else None
    result = run_full_check(task=task)
    print(json.dumps(result, indent=2))

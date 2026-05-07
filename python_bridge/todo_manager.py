"""
ChronoClaw — Todo & Calendar Manager
Features covered:
  - Create/complete todos linked to calendar dates
  - End-of-day reminder for incomplete todos
  - Streak tracking (daily focus goal, todo completion)
  - Smart silence: suppress notifications when using productive apps
  - Productive vs entertainment app classification
"""

import os, sys, json
from datetime import datetime, timezone, date, timedelta
sys.path.insert(0, os.path.dirname(__file__))
from database import get_conn, init_db


# ─── DB SETUP ────────────────────────────────────────────────────────────────

def init_todo_tables():
    with get_conn() as conn:
        conn.executescript("""
        CREATE TABLE IF NOT EXISTS todos (
            id          INTEGER PRIMARY KEY AUTOINCREMENT,
            title       TEXT NOT NULL,
            description TEXT,
            due_date    TEXT,           -- ISO date YYYY-MM-DD
            due_time    TEXT,           -- HH:MM optional
            subject     TEXT,           -- e.g. 'Maths', 'DSA'
            priority    INTEGER DEFAULT 2,  -- 1=high 2=medium 3=low
            completed   INTEGER DEFAULT 0,
            created_at  TEXT NOT NULL,
            completed_at TEXT
        );

        CREATE TABLE IF NOT EXISTS streaks (
            id              INTEGER PRIMARY KEY AUTOINCREMENT,
            date            TEXT UNIQUE NOT NULL,   -- YYYY-MM-DD
            todos_due       INTEGER DEFAULT 0,
            todos_completed INTEGER DEFAULT 0,
            focus_mins      INTEGER DEFAULT 0,
            goal_met        INTEGER DEFAULT 0       -- 1 if daily goal achieved
        );

        CREATE TABLE IF NOT EXISTS app_rules (
            package_name    TEXT PRIMARY KEY,
            category        TEXT NOT NULL,  -- 'productive'|'entertainment'|'neutral'
            silence_nudges  INTEGER DEFAULT 0  -- 1 = suppress all nudges while this app active
        );
        """)
        # Seed default app classifications
        productive = [
            ("com.google.android.apps.docs",    "productive", 1),
            ("com.microsoft.office.word",        "productive", 1),
            ("com.microsoft.office.excel",       "productive", 1),
            ("com.adobe.reader",                 "productive", 1),
            ("com.ankiapp.ankidroid",            "productive", 1),
            ("com.duolingo",                     "productive", 1),
            ("org.khanacademy.android",          "productive", 1),
            ("com.vscode.android",               "productive", 1),
            ("org.jupyter.android",              "productive", 1),
        ]
        entertainment = [
            ("com.instagram.android",            "entertainment", 0),
            ("com.twitter.android",              "entertainment", 0),
            ("com.zhiliaoapp.musically",         "entertainment", 0),
            ("com.snapchat.android",             "entertainment", 0),
            ("com.reddit.frontpage",             "entertainment", 0),
            ("com.google.android.youtube",       "entertainment", 0),
            ("com.netflix.mediaclient",          "entertainment", 0),
            ("com.spotify.music",                "neutral",        0),
        ]
        for row in productive + entertainment:
            conn.execute(
                "INSERT OR IGNORE INTO app_rules (package_name, category, silence_nudges) VALUES (?,?,?)",
                row
            )


# ─── TODOS ───────────────────────────────────────────────────────────────────

def add_todo(title: str, due_date: str = None, due_time: str = None,
             subject: str = None, priority: int = 2, description: str = None) -> dict:
    with get_conn() as conn:
        conn.execute(
            """INSERT INTO todos (title, description, due_date, due_time,
               subject, priority, created_at)
               VALUES (?,?,?,?,?,?,?)""",
            (title, description, due_date, due_time, subject, priority,
             datetime.now(timezone.utc).replace(tzinfo=None).isoformat())
        )
        row = conn.execute("SELECT * FROM todos ORDER BY id DESC LIMIT 1").fetchone()
    return dict(row)


def complete_todo(todo_id: int) -> dict:
    with get_conn() as conn:
        conn.execute(
            "UPDATE todos SET completed=1, completed_at=? WHERE id=?",
            (datetime.now(timezone.utc).replace(tzinfo=None).isoformat(), todo_id)
        )
        _update_streak_completion()
        row = conn.execute("SELECT * FROM todos WHERE id=?", (todo_id,)).fetchone()
    return dict(row) if row else {}


def get_todos(due_date: str = None, completed: bool = None) -> list[dict]:
    query  = "SELECT * FROM todos WHERE 1=1"
    params = []
    if due_date:
        query += " AND due_date=?"; params.append(due_date)
    if completed is not None:
        query += " AND completed=?"; params.append(1 if completed else 0)
    query += " ORDER BY priority ASC, due_date ASC"
    with get_conn() as conn:
        rows = conn.execute(query, params).fetchall()
    return [dict(r) for r in rows]


def get_todays_todos() -> dict:
    today  = date.today().isoformat()
    due    = get_todos(due_date=today, completed=False)
    done   = get_todos(due_date=today, completed=True)
    return {
        "date":       today,
        "pending":    due,
        "completed":  done,
        "total":      len(due) + len(done),
        "done_count": len(done),
        "all_done":   len(due) == 0,
    }


def get_end_of_day_summary() -> dict:
    """Called by 9pm cron — returns incomplete todos needing reminder."""
    today    = date.today().isoformat()
    pending  = get_todos(due_date=today, completed=False)
    overdue  = [t for t in get_todos(completed=False)
                if t.get("due_date") and t["due_date"] < today]
    return {
        "pending_today":  pending,
        "overdue":        overdue,
        "needs_reminder": len(pending) > 0 or len(overdue) > 0,
        "message": _build_eod_message(pending, overdue),
    }


def _build_eod_message(pending: list, overdue: list) -> str:
    if not pending and not overdue:
        return "🎉 You completed everything on your list today! Great work."
    parts = []
    if pending:
        titles = ", ".join(f'"{t["title"]}"' for t in pending[:3])
        parts.append(f"Still pending today: {titles}")
    if overdue:
        titles = ", ".join(f'"{t["title"]}"' for t in overdue[:2])
        parts.append(f"Overdue tasks: {titles}")
    return "End of day check-in — " + " | ".join(parts) + ". Want to reschedule or mark them done?"


# ─── STREAKS ─────────────────────────────────────────────────────────────────

def _update_streak_completion():
    today = date.today().isoformat()
    todos = get_todays_todos()
    with get_conn() as conn:
        conn.execute(
            """INSERT INTO streaks (date, todos_due, todos_completed, goal_met)
               VALUES (?,?,?,?)
               ON CONFLICT(date) DO UPDATE SET
                 todos_completed=excluded.todos_completed,
                 goal_met=excluded.goal_met""",
            (today, todos["total"], todos["done_count"],
             1 if todos["all_done"] else 0)
        )


def update_focus_streak(focus_mins: int):
    today = date.today().isoformat()
    goal_met = 1 if focus_mins >= 120 else 0  # 2h daily goal
    with get_conn() as conn:
        conn.execute(
            """INSERT INTO streaks (date, focus_mins, goal_met)
               VALUES (?,?,?)
               ON CONFLICT(date) DO UPDATE SET
                 focus_mins=excluded.focus_mins,
                 goal_met=CASE WHEN excluded.focus_mins>=120 THEN 1 ELSE goal_met END""",
            (today, focus_mins, goal_met)
        )


def get_streak() -> dict:
    with get_conn() as conn:
        rows = conn.execute(
            "SELECT * FROM streaks ORDER BY date DESC LIMIT 30"
        ).fetchall()
    if not rows:
        return {"current_streak": 0, "longest_streak": 0, "total_days": 0, "history": []}

    rows = [dict(r) for r in rows]
    # Count current consecutive streak
    current = 0
    check   = date.today()
    for row in rows:
        if row["date"] == check.isoformat() and row["goal_met"]:
            current += 1
            check   -= timedelta(days=1)
        elif row["date"] == check.isoformat() and not row["goal_met"]:
            break
        else:
            break

    # Longest streak
    longest, run = 0, 0
    for row in reversed(rows):
        if row["goal_met"]:
            run += 1
            longest = max(longest, run)
        else:
            run = 0

    return {
        "current_streak": current,
        "longest_streak": longest,
        "total_days":     len(rows),
        "today_goal_met": rows[0]["goal_met"] if rows else 0,
        "history":        rows[:7],
    }


# ─── SMART APP SILENCE ───────────────────────────────────────────────────────

def should_silence_for_app(package_name: str) -> bool:
    """Return True if nudges should be suppressed for this app."""
    if not package_name:
        return False
    with get_conn() as conn:
        row = conn.execute(
            "SELECT silence_nudges, category FROM app_rules WHERE package_name=?",
            (package_name,)
        ).fetchone()
    if row:
        return bool(row["silence_nudges"])
    # Heuristic: if package contains productivity keywords, silence
    prod_keywords = ["docs", "office", "code", "study", "learn", "edu", "notes", "pdf"]
    return any(k in package_name.lower() for k in prod_keywords)


def is_entertainment_app(package_name: str) -> bool:
    if not package_name:
        return False
    with get_conn() as conn:
        row = conn.execute(
            "SELECT category FROM app_rules WHERE package_name=?",
            (package_name,)
        ).fetchone()
    return row["category"] == "entertainment" if row else False


def get_current_app_category(package_name: str) -> str:
    with get_conn() as conn:
        row = conn.execute(
            "SELECT category FROM app_rules WHERE package_name=?",
            (package_name,)
        ).fetchone()
    if row:
        return row["category"]
    return "neutral"


if __name__ == "__main__":
    init_db()
    init_todo_tables()
    add_todo("Study Chapter 5 - Algorithms", due_date=date.today().isoformat(), subject="DSA", priority=1)
    add_todo("Review lecture notes",          due_date=date.today().isoformat(), subject="Maths", priority=2)
    print("Todays todos:", json.dumps(get_todays_todos(), indent=2))
    print("Streak:",       json.dumps(get_streak(), indent=2))
    print("EOD summary:",  json.dumps(get_end_of_day_summary(), indent=2))
    print("Silence for Instagram:", should_silence_for_app("com.instagram.android"))
    print("Silence for Docs:",      should_silence_for_app("com.google.android.apps.docs"))

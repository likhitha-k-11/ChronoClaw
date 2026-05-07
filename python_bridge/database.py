"""
ChronoClaw — SQLite database layer.
Replaces the flat data.json with a proper schema.
"""

import sqlite3
import os
from datetime import datetime, timezone
from contextlib import contextmanager

DB_PATH = os.environ.get("CHRONOCLAW_DB", os.path.expanduser("~/.chronoclaw/chronoclaw.db"))


def init_db():
    os.makedirs(os.path.dirname(DB_PATH), exist_ok=True)
    with get_conn() as conn:
        conn.executescript("""
        CREATE TABLE IF NOT EXISTS activities (
            id          INTEGER PRIMARY KEY AUTOINCREMENT,
            timestamp   TEXT    NOT NULL,
            type        TEXT    NOT NULL,        -- 'study' | 'distraction' | 'break' | 'idle'
            app_name    TEXT,
            duration_s  INTEGER DEFAULT 0,
            source      TEXT DEFAULT 'manual'    -- 'manual' | 'bridge' | 'android'
        );

        CREATE TABLE IF NOT EXISTS events (
            id          INTEGER PRIMARY KEY AUTOINCREMENT,
            name        TEXT NOT NULL,
            date        TEXT NOT NULL,           -- ISO 8601
            type        TEXT DEFAULT 'exam',     -- 'exam' | 'meeting' | 'deadline'
            notified_1w INTEGER DEFAULT 0,
            notified_1d INTEGER DEFAULT 0,
            notified_1h INTEGER DEFAULT 0
        );

        CREATE TABLE IF NOT EXISTS sessions (
            id              INTEGER PRIMARY KEY AUTOINCREMENT,
            start_time      TEXT NOT NULL,
            end_time        TEXT,
            productive_mins INTEGER DEFAULT 0,
            distraction_cnt INTEGER DEFAULT 0,
            break_suggested INTEGER DEFAULT 0,
            hydration_sent  INTEGER DEFAULT 0,
            meal_sent       INTEGER DEFAULT 0
        );

        CREATE TABLE IF NOT EXISTS nudge_log (
            id          INTEGER PRIMARY KEY AUTOINCREMENT,
            timestamp   TEXT NOT NULL,
            nudge_type  TEXT NOT NULL,   -- 'distraction' | 'break' | 'hydration' | 'meal' | 'exam'
            message     TEXT,
            accepted    INTEGER,         -- 1=accepted, 0=dismissed, NULL=no response
            session_id  INTEGER REFERENCES sessions(id)
        );

        CREATE TABLE IF NOT EXISTS policy_state (
            nudge_type      TEXT PRIMARY KEY,
            dismiss_count   INTEGER DEFAULT 0,
            accept_count    INTEGER DEFAULT 0,
            last_fired      TEXT,
            cooldown_mins   INTEGER DEFAULT 30,
            wording_variant INTEGER DEFAULT 0    -- cycles through message variants
        );

        CREATE TABLE IF NOT EXISTS ml_features (
            id              INTEGER PRIMARY KEY AUTOINCREMENT,
            timestamp       TEXT NOT NULL,
            hour_of_day     INTEGER,
            day_of_week     INTEGER,
            prev_app_switches INTEGER DEFAULT 0,
            session_duration_m REAL DEFAULT 0,
            last_break_m    REAL DEFAULT 0,
            productive_ratio REAL DEFAULT 0,
            label           INTEGER             -- 1=distracted_soon, 0=not — filled by retrain
        );

        INSERT OR IGNORE INTO policy_state (nudge_type, cooldown_mins)
        VALUES
            ('distraction', 30),
            ('break',        90),
            ('hydration',   120),
            ('meal',         60),
            ('exam',         60);
        """)


@contextmanager
def get_conn():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    try:
        yield conn
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


def log_activity(type_: str, app_name: str = None, duration_s: int = 0, source: str = "manual"):
    with get_conn() as conn:
        conn.execute(
            "INSERT INTO activities (timestamp, type, app_name, duration_s, source) VALUES (?,?,?,?,?)",
            (datetime.now(timezone.utc).replace(tzinfo=None).isoformat(), type_, app_name, duration_s, source)
        )


def add_event(name: str, date: str, type_: str = "exam"):
    with get_conn() as conn:
        conn.execute(
            "INSERT INTO events (name, date, type) VALUES (?,?,?)",
            (name, date, type_)
        )


def get_events():
    with get_conn() as conn:
        rows = conn.execute(
            "SELECT * FROM events WHERE date >= date('now') ORDER BY date ASC"
        ).fetchall()
    return [dict(r) for r in rows]


def get_recent_activities(minutes: int = 60):
    with get_conn() as conn:
        rows = conn.execute(
            """SELECT * FROM activities
               WHERE timestamp >= datetime('now', ? || ' minutes')
               ORDER BY timestamp DESC""",
            (f"-{minutes}",)
        ).fetchall()
    return [dict(r) for r in rows]


def get_or_create_session():
    with get_conn() as conn:
        row = conn.execute(
            "SELECT * FROM sessions WHERE end_time IS NULL ORDER BY id DESC LIMIT 1"
        ).fetchone()
        if row:
            return dict(row)
        conn.execute(
            "INSERT INTO sessions (start_time) VALUES (?)",
            (datetime.now(timezone.utc).replace(tzinfo=None).isoformat(),)
        )
        row = conn.execute("SELECT * FROM sessions ORDER BY id DESC LIMIT 1").fetchone()
    return dict(row)


def update_session(session_id: int, **kwargs):
    if not kwargs:
        return
    sets = ", ".join(f"{k}=?" for k in kwargs)
    vals = list(kwargs.values()) + [session_id]
    with get_conn() as conn:
        conn.execute(f"UPDATE sessions SET {sets} WHERE id=?", vals)


def close_session(session_id: int):
    with get_conn() as conn:
        conn.execute(
            "UPDATE sessions SET end_time=? WHERE id=?",
            (datetime.now(timezone.utc).replace(tzinfo=None).isoformat(), session_id)
        )


def log_nudge(nudge_type: str, message: str, session_id: int = None):
    with get_conn() as conn:
        conn.execute(
            "INSERT INTO nudge_log (timestamp, nudge_type, message, session_id) VALUES (?,?,?,?)",
            (datetime.now(timezone.utc).replace(tzinfo=None).isoformat(), nudge_type, message, session_id)
        )
        conn.execute(
            """UPDATE policy_state
               SET last_fired=?, dismiss_count=dismiss_count
               WHERE nudge_type=?""",
            (datetime.now(timezone.utc).replace(tzinfo=None).isoformat(), nudge_type)
        )


def record_nudge_response(nudge_type: str, accepted: bool):
    with get_conn() as conn:
        if accepted:
            conn.execute(
                "UPDATE policy_state SET accept_count=accept_count+1 WHERE nudge_type=?",
                (nudge_type,)
            )
        else:
            conn.execute(
                """UPDATE policy_state
                   SET dismiss_count=dismiss_count+1,
                       cooldown_mins=MIN(cooldown_mins+15, 180),
                       wording_variant=(wording_variant+1) % 4
                   WHERE nudge_type=?""",
                (nudge_type,)
            )


def get_policy(nudge_type: str):
    with get_conn() as conn:
        row = conn.execute(
            "SELECT * FROM policy_state WHERE nudge_type=?", (nudge_type,)
        ).fetchone()
    return dict(row) if row else {}


def get_analytics(days: int = 7):
    with get_conn() as conn:
        focus = conn.execute(
            """SELECT date(timestamp) as day,
                      SUM(CASE WHEN type='study' THEN duration_s ELSE 0 END)/60.0 as focus_mins,
                      SUM(CASE WHEN type='distraction' THEN 1 ELSE 0 END) as distractions
               FROM activities
               WHERE timestamp >= datetime('now', ? || ' days')
               GROUP BY day ORDER BY day""",
            (f"-{days}",)
        ).fetchall()

        nudge_stats = conn.execute(
            """SELECT nudge_type,
                      COUNT(*) as total,
                      SUM(CASE WHEN accepted=1 THEN 1 ELSE 0 END) as accepted
               FROM nudge_log
               WHERE timestamp >= datetime('now', ? || ' days')
               GROUP BY nudge_type""",
            (f"-{days}",)
        ).fetchall()

    return {
        "focus_by_day": [dict(r) for r in focus],
        "nudge_stats":  [dict(r) for r in nudge_stats],
    }

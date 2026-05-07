"""
ChronoClaw Python Bridge API v2
---------------------------------
Complete REST server — all features in one file.
Run: python3 app.py
Dashboard: http://127.0.0.1:5050/dashboard.html
"""

import os, sys, json
from datetime import datetime, timezone
from flask import Flask, request, jsonify, Response

sys.path.insert(0, os.path.dirname(__file__))

def seed_app_rules():
    with get_conn() as conn:
        conn.execute("INSERT OR IGNORE INTO app_rules (package_name, category) VALUES (?, ?)", ("instagram", "entertainment"))
        conn.execute("INSERT OR IGNORE INTO app_rules (package_name, category) VALUES (?, ?)", ("youtube", "entertainment"))
        conn.execute("INSERT OR IGNORE INTO app_rules (package_name, category) VALUES (?, ?)", ("netflix", "entertainment"))
        conn.execute("INSERT OR IGNORE INTO app_rules (package_name, category) VALUES (?, ?)", ("spotify", "entertainment"))

        conn.execute("INSERT OR IGNORE INTO app_rules (package_name, category) VALUES (?, ?)", ("vscode", "productive"))
        conn.execute("INSERT OR IGNORE INTO app_rules (package_name, category) VALUES (?, ?)", ("notion", "productive"))

        conn.commit()

from database import (
    init_db, log_activity, add_event, get_events,
    get_or_create_session, close_session, update_session,
    record_nudge_response, get_analytics, get_conn
)
from decision_engine import run_full_check
from distraction_model import predict_from_db
from todo_manager import (
    init_todo_tables, add_todo, complete_todo, get_todos,
    get_todays_todos, get_end_of_day_summary, get_streak,
    update_focus_streak, should_silence_for_app, get_current_app_category
)
from ai_reference_engine import get_resources, get_stress_tip, generate_study_plan
from analytics import render_html_dashboard

app = Flask(__name__)
_active_task: str | None = None


@app.before_request
def setup():
    init_db(); init_todo_tables()


@app.route("/status")
def status():
    session = get_or_create_session()
    streak  = get_streak()
    return jsonify({
        "status": "ChronoClaw v2 running", "version": "2.0.0",
        "session_id": session["id"],
        "productive_mins": session.get("productive_mins", 0),
        "active_task": _active_task,
        "current_streak": streak["current_streak"],
        "timestamp": datetime.now(timezone.utc).replace(tzinfo=None).isoformat(),
    })


@app.route("/activity", methods=["POST"])
def activity():
    data = request.json
    if not data or "type" not in data:
        return jsonify({"error": "Missing type"}), 400
    pkg = data.get("app_name","")
    print("ACTIVITY RECEIVED:", data)
    print("APP NAME:", pkg)
    if should_silence_for_app(pkg):
        return jsonify({"logged": False, "reason": "silenced_productive_app"})
    log_activity(data["type"], pkg, int(data.get("duration_s", 0)), data.get("source", "manual"))
    if data["type"] == "study":
        session  = get_or_create_session()
        new_mins = session["productive_mins"] + int(data.get("duration_s", 0)) // 60
        update_session(session["id"], productive_mins=new_mins)
        update_focus_streak(new_mins)
    return jsonify({"logged": True, "type": data["type"], "category": get_current_app_category(pkg)})


@app.route("/check", methods=["GET"])
def check():
    task = request.args.get("task") or _active_task
    pkg  = request.args.get("app", "")
    if pkg and should_silence_for_app(pkg):
        return jsonify({"nudges": [], "nudge_count": 0, "reason": "silenced_productive_app"})
    return jsonify(run_full_check(task=task))


@app.route("/predict", methods=["GET"])
def predict():
    return jsonify(predict_from_db())


@app.route("/events", methods=["GET"])
def list_events():
    return jsonify(get_events())


@app.route("/events", methods=["POST"])
def create_event():
    data = request.json
    if not data or "name" not in data or "date" not in data:
        return jsonify({"error": "Missing name or date"}), 400
    add_event(data["name"], data["date"], data.get("type", "exam"))
    return jsonify({"created": True, "name": data["name"]})


@app.route("/todos", methods=["POST"])
def create_todo():
    data = request.json
    if not data or "title" not in data:
        return jsonify({"error": "Missing title"}), 400
    return jsonify(add_todo(
        title=data["title"], due_date=data.get("due_date"),
        due_time=data.get("due_time"), subject=data.get("subject"),
        priority=int(data.get("priority", 2)), description=data.get("description")
    ))


@app.route("/todos", methods=["GET"])
def list_todos():
    due_date  = request.args.get("date")
    completed = request.args.get("completed")
    c_bool = None if completed is None else completed == "1"
    return jsonify(get_todos(due_date=due_date, completed=c_bool))


@app.route("/todos/<int:todo_id>/done", methods=["POST"])
def done_todo(todo_id):
    return jsonify(complete_todo(todo_id))


@app.route("/todos/today", methods=["GET"])
def todos_today():
    return jsonify(get_todays_todos())


@app.route("/todos/eod", methods=["GET"])
def todos_eod():
    return jsonify(get_end_of_day_summary())


@app.route("/streak", methods=["GET"])
def streak():
    return jsonify(get_streak())


@app.route("/session/start", methods=["POST"])
def session_start():
    s = get_or_create_session()
    return jsonify({"session_id": s["id"], "started": s["start_time"]})


@app.route("/session/end", methods=["POST"])
def session_end():
    s = get_or_create_session()
    close_session(s["id"])
    return jsonify({"closed": True})


@app.route("/session/productive", methods=["POST"])
def session_productive():
    data = request.json or {}
    mins = int(data.get("minutes", 1))
    s    = get_or_create_session()
    new  = s["productive_mins"] + mins
    update_session(s["id"], productive_mins=new)
    update_focus_streak(new)
    return jsonify({"productive_mins": new})


@app.route("/nudge/response", methods=["POST"])
def nudge_response():
    data = request.json
    if not data or "nudge_type" not in data or "accepted" not in data:
        return jsonify({"error": "Missing fields"}), 400
    record_nudge_response(data["nudge_type"], bool(data["accepted"]))
    return jsonify({"recorded": True})


@app.route("/task", methods=["POST"])
def set_task():
    global _active_task
    data = request.json
    if not data or "task" not in data:
        return jsonify({"error": "Missing task"}), 400
    _active_task = data["task"]
    return jsonify({"task": _active_task})


@app.route("/task", methods=["GET"])
def get_task_route():
    return jsonify({"task": _active_task})


@app.route("/app/check", methods=["GET"])
def app_check():
    pkg = request.args.get("pkg", "")
    return jsonify({
        "package": pkg,
        "should_silence": should_silence_for_app(pkg),
        "category": get_current_app_category(pkg),
    })


@app.route("/deep_work", methods=["POST"])
def deep_work():
    active = bool((request.json or {}).get("active", True))
    with get_conn() as conn:
        if active:
            conn.execute("UPDATE policy_state SET cooldown_mins=999 WHERE nudge_type IN ('distraction','break')")
        else:
            conn.execute("UPDATE policy_state SET cooldown_mins=30 WHERE nudge_type='distraction'")
            conn.execute("UPDATE policy_state SET cooldown_mins=90 WHERE nudge_type='break'")
    return jsonify({"deep_work_active": active})


@app.route("/resources", methods=["GET"])
def resources():
    topic = request.args.get("topic", "")
    if not topic:
        return jsonify({"error": "Missing topic"}), 400
    return jsonify(get_resources(topic))


@app.route("/stress", methods=["GET"])
def stress():
    idx = request.args.get("index")
    return jsonify(get_stress_tip(int(idx) if idx else None))


@app.route("/study_plan", methods=["POST"])
def study_plan():
    data = request.json
    if not data or "subjects" not in data or "exam_date" not in data:
        return jsonify({"error": "Missing subjects or exam_date"}), 400
    return jsonify(generate_study_plan(
        subjects=data["subjects"], exam_date=data["exam_date"],
        daily_hours=float(data.get("daily_hours", 3.0)),
        off_days=data.get("off_days", [])
    ))


@app.route("/retrain", methods=["POST"])
def retrain():
    try:
        from distraction_model import train
        train(use_real_data=True, verbose=False)
        return jsonify({"retrained": True})
    except Exception as e:
        return jsonify({"error": str(e)}), 500


@app.route("/analytics", methods=["GET"])
def analytics():
    return jsonify(get_analytics(int(request.args.get("days", 7))))


@app.route("/dashboard.html")
def dashboard_html():
    html = render_html_dashboard(int(request.args.get("days", 7)))
    return Response(html, mimetype="text/html")


if __name__ == "__main__":
    init_db()
    init_todo_tables()
    seed_app_rules()
    port = int(os.environ.get("CHRONOCLAW_PORT", 5050))
    print(f"ChronoClaw v2  →  http://127.0.0.1:{port}")
    print(f"Dashboard      →  http://127.0.0.1:{port}/dashboard.html")
    app.run(host="127.0.0.1", port=port, debug=False)

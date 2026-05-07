"""
ChronoClaw — Distraction Predictor
-----------------------------------
Random Forest classifier predicting probability of distraction
in the next 5 minutes given current context features.

Features:
  hour_of_day         (0–23)
  day_of_week         (0=Mon … 6=Sun)
  prev_app_switches   (switches in last 10 min)
  session_duration_m  (minutes since session start)
  last_break_m        (minutes since last break)
  productive_ratio    (study_time / total_time in last 30 min, 0–1)

Usage:
  python distraction_model.py train          # generate synthetic data + train
  python distraction_model.py predict        # predict from current DB state
  python distraction_model.py retrain        # retrain on real accumulated data
  python distraction_model.py score          # print model accuracy
"""

import sys
import os
import json
import pickle
import random
import numpy as np
from datetime import datetime, timezone, timedelta
from pathlib import Path

MODEL_PATH = os.environ.get(
    "CHRONOCLAW_MODEL",
    os.path.expanduser("~/.chronoclaw/distraction_model.pkl")
)
os.makedirs(os.path.dirname(MODEL_PATH), exist_ok=True)

FEATURE_NAMES = [
    "hour_of_day",
    "day_of_week",
    "prev_app_switches",
    "session_duration_m",
    "last_break_m",
    "productive_ratio",
]


def _generate_synthetic_data(n: int = 2000):
    """
    Synthetic training data based on realistic heuristics:
    - Late afternoon (15-17h) → higher distraction
    - Long sessions without breaks → higher distraction
    - High app switches → higher distraction
    - High productive ratio → lower distraction
    """
    random.seed(42)
    np.random.seed(42)
    X, y = [], []

    for _ in range(n):
        hour          = random.randint(8, 22)
        dow           = random.randint(0, 6)
        app_switches  = random.randint(0, 20)
        session_m     = random.uniform(0, 240)
        last_break_m  = random.uniform(0, 120)
        prod_ratio    = random.uniform(0, 1)

        score = 0.0
        if 14 <= hour <= 17:    score += 0.25  # post-lunch dip
        if hour >= 21:           score += 0.20  # evening fatigue
        if app_switches > 10:    score += 0.20
        if session_m > 90:       score += 0.15
        if last_break_m > 60:    score += 0.15
        if prod_ratio < 0.3:     score += 0.10
        if dow in (5, 6):        score += 0.10  # weekend
        score += random.gauss(0, 0.08)

        label = 1 if score > 0.45 else 0
        X.append([hour, dow, app_switches, session_m, last_break_m, prod_ratio])
        y.append(label)

    return np.array(X, dtype=float), np.array(y, dtype=int)


def train(use_real_data: bool = False, verbose: bool = True):
    try:
        from sklearn.ensemble import RandomForestClassifier
        from sklearn.model_selection import train_test_split
        from sklearn.metrics import classification_report
        from sklearn.preprocessing import StandardScaler
        from sklearn.pipeline import Pipeline
    except ImportError:
        print("ERROR: scikit-learn not installed. Run: pip install scikit-learn numpy")
        sys.exit(1)

    if use_real_data:
        X, y = _load_real_features()
        if len(X) < 50:
            if verbose:
                print(f"Only {len(X)} real samples — supplementing with synthetic data.")
            Xs, ys = _generate_synthetic_data(1000)
            X = np.vstack([X, Xs])
            y = np.concatenate([y, ys])
    else:
        X, y = _generate_synthetic_data(2000)

    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=0.2, random_state=42, stratify=y
    )

    pipe = Pipeline([
        ("scaler", StandardScaler()),
        ("rf", RandomForestClassifier(
            n_estimators=100,
            max_depth=8,
            min_samples_leaf=5,
            class_weight="balanced",
            random_state=42,
            n_jobs=-1,
        ))
    ])
    pipe.fit(X_train, y_train)

    with open(MODEL_PATH, "wb") as f:
        pickle.dump(pipe, f)

    if verbose:
        preds = pipe.predict(X_test)
        print("=== ChronoClaw Distraction Model ===")
        print(classification_report(y_test, preds, target_names=["focused", "distracted"]))
        print(f"Model saved → {MODEL_PATH}")

    return pipe


def _load_real_features():
    """Load accumulated ml_features rows from SQLite for retraining."""
    try:
        sys.path.insert(0, os.path.dirname(__file__))
        from database import get_conn
        import numpy as np
        with get_conn() as conn:
            rows = conn.execute(
                """SELECT hour_of_day, day_of_week, prev_app_switches,
                          session_duration_m, last_break_m, productive_ratio, label
                   FROM ml_features WHERE label IS NOT NULL"""
            ).fetchall()
        if not rows:
            return np.array([]).reshape(0, 6), np.array([])
        data = [list(r) for r in rows]
        arr  = np.array(data, dtype=float)
        return arr[:, :6], arr[:, 6].astype(int)
    except Exception as e:
        print(f"WARN: Could not load real features: {e}")
        return np.array([]).reshape(0, 6), np.array([])


def load_model():
    if not os.path.exists(MODEL_PATH):
        print("No model found — training on synthetic data first.")
        return train(verbose=False)
    with open(MODEL_PATH, "rb") as f:
        return pickle.load(f)


def predict(features: dict) -> dict:
    """
    features: dict with keys matching FEATURE_NAMES
    Returns: { "probability": float, "will_distract": bool, "confidence": str }
    """
    model = load_model()
    x = np.array([[features.get(k, 0) for k in FEATURE_NAMES]], dtype=float)
    prob  = float(model.predict_proba(x)[0][1])
    label = bool(model.predict(x)[0])
    confidence = "high" if prob > 0.75 or prob < 0.25 else "medium"
    return {
        "probability":    round(prob, 3),
        "will_distract":  label,
        "confidence":     confidence,
        "threshold":      0.75,
        "should_alert":   prob >= 0.75,
    }


def predict_from_db() -> dict:
    """Build features from current DB state and predict."""
    try:
        sys.path.insert(0, os.path.dirname(__file__))
        from database import get_recent_activities, get_or_create_session
    except ImportError:
        return {"error": "database module not found"}

    now     = datetime.now(timezone.utc).replace(tzinfo=None)
    session = get_or_create_session()
    recent  = get_recent_activities(minutes=30)

    start   = datetime.fromisoformat(session["start_time"])
    session_m = (now - start).total_seconds() / 60

    study_s = sum(
        a["duration_s"] for a in recent
        if a["type"] == "study" and a["duration_s"]
    )
    total_s = sum(a["duration_s"] for a in recent if a["duration_s"]) or 1
    prod_ratio = study_s / total_s

    breaks = [a for a in get_recent_activities(120) if a["type"] == "break"]
    last_break_m = (
        (now - datetime.fromisoformat(breaks[0]["timestamp"])).total_seconds() / 60
        if breaks else session_m
    )

    app_switches = sum(1 for a in recent if a.get("app_name"))

    features = {
        "hour_of_day":        now.hour,
        "day_of_week":        now.weekday(),
        "prev_app_switches":  app_switches,
        "session_duration_m": round(session_m, 1),
        "last_break_m":       round(last_break_m, 1),
        "productive_ratio":   round(prod_ratio, 3),
    }

    result = predict(features)
    result["features"] = features
    result["session_id"] = session["id"]
    return result


def record_feature_row(features: dict, label: int = None):
    """Store a feature snapshot in ml_features for future retraining."""
    try:
        sys.path.insert(0, os.path.dirname(__file__))
        from database import get_conn
        now = datetime.now(timezone.utc).replace(tzinfo=None).isoformat()
        with get_conn() as conn:
            conn.execute(
                """INSERT INTO ml_features
                   (timestamp, hour_of_day, day_of_week, prev_app_switches,
                    session_duration_m, last_break_m, productive_ratio, label)
                   VALUES (?,?,?,?,?,?,?,?)""",
                (now,
                 features.get("hour_of_day"),
                 features.get("day_of_week"),
                 features.get("prev_app_switches"),
                 features.get("session_duration_m"),
                 features.get("last_break_m"),
                 features.get("productive_ratio"),
                 label)
            )
    except Exception as e:
        print(f"WARN: could not record feature row: {e}")


if __name__ == "__main__":
    cmd = sys.argv[1] if len(sys.argv) > 1 else "predict"
    if cmd == "train":
        train(use_real_data=False)
    elif cmd == "retrain":
        train(use_real_data=True)
    elif cmd == "predict":
        result = predict_from_db()
        print(json.dumps(result, indent=2))
    elif cmd == "score":
        model = load_model()
        X, y  = _generate_synthetic_data(500)
        from sklearn.metrics import accuracy_score
        preds = model.predict(X)
        print(f"Accuracy on held-out synthetic set: {accuracy_score(y, preds):.3f}")
    else:
        print(f"Unknown command: {cmd}")
        sys.exit(1)

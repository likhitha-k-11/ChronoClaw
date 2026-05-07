"""
ChronoClaw — Behavioural Pattern Detector
------------------------------------------
Clusters app usage sequences into habit patterns using
time-series analysis and KMeans clustering.

Patterns detected:
  - morning_social_scroll
  - post_lunch_dip
  - late_night_session
  - deep_work_block
  - distraction_spiral
  - productive_flow

Called by OpenClaw via exec or weekly cron.
"""

import sys
import os
import json
from datetime import datetime, timedelta
from collections import defaultdict

sys.path.insert(0, os.path.dirname(__file__))
from database import get_conn


PATTERN_RULES = {
    "morning_social_scroll": {
        "hour_range": (6, 10),
        "activity_types": ["distraction"],
        "min_duration_m": 15,
        "description": "Habitual distraction in the morning window (6–10am)",
    },
    "post_lunch_dip": {
        "hour_range": (13, 15),
        "activity_types": ["distraction", "idle"],
        "min_duration_m": 10,
        "description": "Regular drop in productivity after lunch (1–3pm)",
    },
    "late_night_session": {
        "hour_range": (22, 24),
        "activity_types": ["study"],
        "min_duration_m": 30,
        "description": "Habitual late-night work sessions",
    },
    "deep_work_block": {
        "hour_range": (0, 24),
        "activity_types": ["study"],
        "min_duration_m": 90,
        "description": "Long uninterrupted productive blocks",
    },
    "distraction_spiral": {
        "hour_range": (0, 24),
        "activity_types": ["distraction"],
        "min_duration_m": 30,
        "description": "Extended uninterrupted distraction",
    },
}


def _get_activity_windows(days: int = 14):
    """Group activities into hourly windows for the past N days."""
    with get_conn() as conn:
        rows = conn.execute(
            """SELECT timestamp, type, duration_s, app_name
               FROM activities
               WHERE timestamp >= datetime('now', ? || ' days')
               ORDER BY timestamp""",
            (f"-{days}",)
        ).fetchall()
    return [dict(r) for r in rows]


def detect_patterns(days: int = 14) -> list[dict]:
    """
    Rule-based pattern detection over the last N days.
    Returns list of detected patterns with frequency stats.
    """
    activities = _get_activity_windows(days)
    if not activities:
        return []

    pattern_hits = defaultdict(list)

    for activity in activities:
        try:
            ts   = datetime.fromisoformat(activity["timestamp"])
            hour = ts.hour
            dur_m = (activity["duration_s"] or 0) / 60

            for name, rule in PATTERN_RULES.items():
                h_start, h_end = rule["hour_range"]
                if (h_start <= hour < h_end and
                        activity["type"] in rule["activity_types"] and
                        dur_m >= rule["min_duration_m"]):
                    pattern_hits[name].append({
                        "timestamp": activity["timestamp"],
                        "duration_m": round(dur_m, 1),
                        "app_name": activity.get("app_name"),
                    })
        except Exception:
            continue

    results = []
    for name, hits in pattern_hits.items():
        if len(hits) >= 3:
            results.append({
                "pattern":     name,
                "description": PATTERN_RULES[name]["description"],
                "occurrences": len(hits),
                "frequency":   f"{len(hits)} times in {days} days",
                "last_seen":   hits[-1]["timestamp"],
                "avg_duration_m": round(
                    sum(h["duration_m"] for h in hits) / len(hits), 1
                ),
            })

    results.sort(key=lambda x: x["occurrences"], reverse=True)
    return results


def cluster_patterns(days: int = 14) -> dict:
    """
    KMeans clustering of activity vectors for deeper pattern discovery.
    Returns cluster centroids and their human-readable interpretation.
    """
    try:
        import numpy as np
        from sklearn.cluster import KMeans
        from sklearn.preprocessing import StandardScaler
    except ImportError:
        return {"error": "scikit-learn required for clustering"}

    activities = _get_activity_windows(days)
    if len(activities) < 20:
        return {"error": "Not enough data for clustering", "minimum_required": 20}

    vectors = []
    for a in activities:
        try:
            ts  = datetime.fromisoformat(a["timestamp"])
            vec = [
                ts.hour,
                ts.weekday(),
                1 if a["type"] == "study" else 0,
                1 if a["type"] == "distraction" else 0,
                (a["duration_s"] or 0) / 60,
            ]
            vectors.append(vec)
        except Exception:
            continue

    if len(vectors) < 10:
        return {"error": "Not enough valid vectors"}

    X      = np.array(vectors)
    scaler = StandardScaler()
    Xs     = scaler.fit_transform(X)

    n_clusters = min(4, len(vectors) // 5)
    km = KMeans(n_clusters=n_clusters, random_state=42, n_init=10)
    labels = km.fit_predict(Xs)

    clusters = []
    for cid in range(n_clusters):
        mask   = labels == cid
        subset = X[mask]
        avg_hour = float(subset[:, 0].mean())
        productive_ratio = float(subset[:, 2].mean())
        distraction_ratio = float(subset[:, 3].mean())
        avg_duration = float(subset[:, 4].mean())

        if productive_ratio > 0.6:
            cluster_type = "productive_block"
        elif distraction_ratio > 0.5:
            cluster_type = "distraction_window"
        elif avg_hour < 10:
            cluster_type = "morning_routine"
        elif avg_hour > 20:
            cluster_type = "evening_pattern"
        else:
            cluster_type = "mixed_activity"

        clusters.append({
            "cluster_id":        cid,
            "cluster_type":      cluster_type,
            "size":              int(mask.sum()),
            "avg_hour":          round(avg_hour, 1),
            "productive_ratio":  round(productive_ratio, 2),
            "distraction_ratio": round(distraction_ratio, 2),
            "avg_duration_m":    round(avg_duration, 1),
        })

    return {
        "clusters": clusters,
        "total_activities": len(vectors),
        "days_analysed": days,
    }


def get_pattern_summary(days: int = 14) -> dict:
    """Full pattern analysis — combines rule-based and clustering."""
    rules    = detect_patterns(days)
    clusters = cluster_patterns(days)
    return {
        "rule_based_patterns": rules,
        "ml_clusters":         clusters,
        "generated_at":        datetime.utcnow().isoformat(),
        "days_analysed":       days,
    }


if __name__ == "__main__":
    days = int(sys.argv[1]) if len(sys.argv) > 1 else 14
    result = get_pattern_summary(days)
    print(json.dumps(result, indent=2))

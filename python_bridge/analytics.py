"""
ChronoClaw — Analytics Dashboard
-----------------------------------
Generates dashboard data for OpenClaw Canvas rendering.
Called via: python analytics.py [--days 7] [--format json|html]
"""

import sys
import os
import json
from datetime import datetime, timezone

sys.path.insert(0, os.path.dirname(__file__))
from database import get_analytics, get_conn


def get_full_dashboard(days: int = 7) -> dict:
    base = get_analytics(days)

    with get_conn() as conn:
        total_sessions = conn.execute(
            "SELECT COUNT(*) as c FROM sessions WHERE start_time >= datetime('now', ? || ' days')",
            (f"-{days}",)
        ).fetchone()["c"]

        avg_productive = conn.execute(
            """SELECT AVG(productive_mins) as avg
               FROM sessions
               WHERE start_time >= datetime('now', ? || ' days')""",
            (f"-{days}",)
        ).fetchone()["avg"] or 0

        total_nudges = conn.execute(
            "SELECT COUNT(*) as c FROM nudge_log WHERE timestamp >= datetime('now', ? || ' days')",
            (f"-{days}",)
        ).fetchone()["c"]

        accepted_nudges = conn.execute(
            """SELECT COUNT(*) as c FROM nudge_log
               WHERE accepted=1 AND timestamp >= datetime('now', ? || ' days')""",
            (f"-{days}",)
        ).fetchone()["c"]

    acceptance_rate = round(
        (accepted_nudges / total_nudges * 100) if total_nudges > 0 else 0, 1
    )

    return {
        "summary": {
            "total_sessions":      total_sessions,
            "avg_productive_mins": round(avg_productive, 1),
            "total_nudges":        total_nudges,
            "acceptance_rate_pct": acceptance_rate,
        },
        "focus_by_day":   base["focus_by_day"],
        "nudge_stats":    base["nudge_stats"],
        "generated_at":   datetime.now(timezone.utc).replace(tzinfo=None).isoformat(),
        "days":           days,
    }


def render_html_dashboard(days: int = 7) -> str:
    data = get_full_dashboard(days)
    s    = data["summary"]
    focus_labels = json.dumps([r["day"] for r in data["focus_by_day"]])
    focus_values = json.dumps([round(r["focus_mins"] or 0, 1) for r in data["focus_by_day"]])
    dist_values  = json.dumps([r["distractions"] or 0 for r in data["focus_by_day"]])

    return f"""<!DOCTYPE html>
<html><head>
<meta charset="utf-8">
<title>ChronoClaw Dashboard</title>
<script src="https://cdnjs.cloudflare.com/ajax/libs/Chart.js/4.4.1/chart.umd.js"></script>
<style>
  body{{font-family:sans-serif;background:#f9f9f7;margin:0;padding:24px;color:#222}}
  h1{{font-size:22px;font-weight:500;margin-bottom:24px}}
  .cards{{display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:12px;margin-bottom:28px}}
  .card{{background:#fff;border:0.5px solid #ddd;border-radius:12px;padding:16px}}
  .card-label{{font-size:12px;color:#888;margin-bottom:6px}}
  .card-value{{font-size:26px;font-weight:500;color:#222}}
  .chart-wrap{{background:#fff;border:0.5px solid #ddd;border-radius:12px;padding:20px;margin-bottom:16px}}
  .chart-title{{font-size:14px;font-weight:500;margin-bottom:16px;color:#444}}
</style>
</head><body>
<h1>ChronoClaw — {days}-Day Focus Report</h1>
<div class="cards">
  <div class="card"><div class="card-label">Sessions</div><div class="card-value">{s['total_sessions']}</div></div>
  <div class="card"><div class="card-label">Avg focus / session</div><div class="card-value">{s['avg_productive_mins']}m</div></div>
  <div class="card"><div class="card-label">Nudges sent</div><div class="card-value">{s['total_nudges']}</div></div>
  <div class="card"><div class="card-label">Acceptance rate</div><div class="card-value">{s['acceptance_rate_pct']}%</div></div>
</div>
<div class="chart-wrap">
  <div class="chart-title">Daily focus time (minutes)</div>
  <div style="position:relative;height:220px">
    <canvas id="focusChart" role="img" aria-label="Daily focus minutes bar chart"></canvas>
  </div>
</div>
<div class="chart-wrap">
  <div class="chart-title">Daily distraction count</div>
  <div style="position:relative;height:180px">
    <canvas id="distChart" role="img" aria-label="Daily distraction count chart"></canvas>
  </div>
</div>
<script>
new Chart(document.getElementById('focusChart'),{{
  type:'bar',
  data:{{labels:{focus_labels},datasets:[{{label:'Focus mins',data:{focus_values},backgroundColor:'#1D9E75'}}]}},
  options:{{responsive:true,maintainAspectRatio:false,plugins:{{legend:{{display:false}}}}}}
}});
new Chart(document.getElementById('distChart'),{{
  type:'line',
  data:{{labels:{focus_labels},datasets:[{{label:'Distractions',data:{dist_values},borderColor:'#E24B4A',tension:.3,fill:false}}]}},
  options:{{responsive:true,maintainAspectRatio:false,plugins:{{legend:{{display:false}}}}}}
}});
</script>
</body></html>"""


if __name__ == "__main__":
    import argparse
    parser = argparse.ArgumentParser()
    parser.add_argument("--days",   type=int, default=7)
    parser.add_argument("--format", choices=["json", "html"], default="json")
    args = parser.parse_args()

    if args.format == "html":
        print(render_html_dashboard(args.days))
    else:
        print(json.dumps(get_full_dashboard(args.days), indent=2))

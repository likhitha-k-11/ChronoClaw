"""
ChronoClaw — AI Reference Engine
Features:
  - Suggest books, papers, online resources for any topic
  - Stress cooldown tips (context-aware)
  - Study plan generator from syllabus + available time
  - Integrates with OpenAI/Anthropic/Google search fallback
"""

import os, sys, json, re
from datetime import datetime, timezone, date, timedelta
from typing import Optional

sys.path.insert(0, os.path.dirname(__file__))


# ─── REFERENCE SUGGESTIONS ───────────────────────────────────────────────────

TOPIC_RESOURCES = {
    "algorithms": {
        "books":   ["Introduction to Algorithms – CLRS", "Algorithm Design – Kleinberg & Tardos",
                    "The Algorithm Design Manual – Skiena"],
        "online":  ["https://visualgo.net", "https://leetcode.com", "https://cp-algorithms.com"],
        "papers":  ["Dijkstra (1959) – A note on two problems", "Knuth (1968) – The Art of Computer Programming"],
    },
    "machine learning": {
        "books":   ["Hands-On ML – Aurélien Géron", "Pattern Recognition – Bishop",
                    "Deep Learning – Goodfellow et al."],
        "online":  ["https://fast.ai", "https://coursera.org/learn/machine-learning",
                    "https://d2l.ai"],
        "papers":  ["Attention Is All You Need – Vaswani et al.", "ImageNet – Krizhevsky et al."],
    },
    "data structures": {
        "books":   ["Data Structures & Algorithms in Python – Goodrich", "Cracking the Coding Interview"],
        "online":  ["https://visualgo.net", "https://neetcode.io"],
        "papers":  [],
    },
    "mathematics": {
        "books":   ["Calculus – James Stewart", "Linear Algebra – Gilbert Strang",
                    "Discrete Mathematics – Rosen"],
        "online":  ["https://khanacademy.org", "https://3blue1brown.com", "https://brilliant.org"],
        "papers":  [],
    },
    "physics": {
        "books":   ["University Physics – Young & Freedman", "The Feynman Lectures – Feynman"],
        "online":  ["https://hyperphysics.phy-astr.gsu.edu", "https://ocw.mit.edu/physics"],
        "papers":  [],
    },
    "programming": {
        "books":   ["Clean Code – Robert Martin", "The Pragmatic Programmer",
                    "Structure and Interpretation of Computer Programs"],
        "online":  ["https://roadmap.sh", "https://exercism.org", "https://theodinproject.com"],
        "papers":  [],
    },
    "chemistry": {
        "books":   ["Chemistry: The Central Science – Brown et al.", "Organic Chemistry – Clayden"],
        "online":  ["https://khanacademy.org/science/chemistry", "https://chemguide.co.uk"],
        "papers":  [],
    },
    "biology": {
        "books":   ["Campbell Biology", "Molecular Biology of the Cell – Alberts"],
        "online":  ["https://khanacademy.org/science/biology", "https://ncbi.nlm.nih.gov"],
        "papers":  [],
    },
}

STRESS_TIPS = [
    {
        "technique": "Box Breathing",
        "steps": "Inhale 4s → Hold 4s → Exhale 4s → Hold 4s. Repeat 4 times.",
        "duration": "2 minutes",
        "science": "Activates parasympathetic nervous system, lowers cortisol."
    },
    {
        "technique": "5-4-3-2-1 Grounding",
        "steps": "Name 5 things you see, 4 you hear, 3 you can touch, 2 you smell, 1 you taste.",
        "duration": "3 minutes",
        "science": "Interrupts anxiety spiral by anchoring to present sensory experience."
    },
    {
        "technique": "Progressive Muscle Relaxation",
        "steps": "Tense each muscle group for 5s then release, starting from toes to forehead.",
        "duration": "5 minutes",
        "science": "Reduces physical tension that amplifies psychological stress."
    },
    {
        "technique": "Pomodoro Reset",
        "steps": "Close all tabs. Set a 25-min timer. Work on ONE thing only. No exceptions.",
        "duration": "25 minutes",
        "science": "Time-boxing reduces decision fatigue and perceived overwhelm."
    },
    {
        "technique": "Cold Water Face Splash",
        "steps": "Splash cold water on your face 3 times. Drink a glass of water after.",
        "duration": "1 minute",
        "science": "Triggers the diving reflex — immediately lowers heart rate."
    },
    {
        "technique": "Brain Dump",
        "steps": "Open a blank page. Write every worry/task in your head for 5 minutes. Don't organise it.",
        "duration": "5 minutes",
        "science": "Externalising reduces working memory load and perceived stress."
    },
]


def get_resources(topic: str) -> dict:
    """Return curated books, papers, and online resources for a topic."""
    topic_lower = topic.lower()
    matched_key = None
    for key in TOPIC_RESOURCES:
        if key in topic_lower or topic_lower in key:
            matched_key = key
            break

    if matched_key:
        resources = TOPIC_RESOURCES[matched_key]
        return {
            "topic":     topic,
            "matched":   matched_key,
            "books":     resources["books"],
            "online":    resources["online"],
            "papers":    resources["papers"],
            "google_search": f"https://www.google.com/search?q={topic.replace(' ', '+')}+best+resources+site:reddit.com+OR+site:arxiv.org",
            "scholar_search": f"https://scholar.google.com/scholar?q={topic.replace(' ', '+')}",
        }

    # Fallback: generate search links for unknown topic
    return {
        "topic":   topic,
        "matched": None,
        "books":   [],
        "online":  [],
        "papers":  [],
        "message": f"No curated resources for '{topic}' yet. Here are search links:",
        "google_search":   f"https://www.google.com/search?q={topic.replace(' ','+')}+best+books+resources",
        "scholar_search":  f"https://scholar.google.com/scholar?q={topic.replace(' ','+')}",
        "youtube_search":  f"https://www.youtube.com/results?search_query={topic.replace(' ','+')}+tutorial",
    }


def get_stress_tip(index: int = None) -> dict:
    """Return a stress cooldown technique. Rotates through all 6."""
    if index is None:
        # rotate based on hour of day
        index = datetime.now().hour % len(STRESS_TIPS)
    tip = STRESS_TIPS[index % len(STRESS_TIPS)]
    tip["all_count"] = len(STRESS_TIPS)
    tip["index"]     = index % len(STRESS_TIPS)
    return tip


# ─── STUDY PLAN GENERATOR ────────────────────────────────────────────────────

def generate_study_plan(
    subjects: list[dict],   # [{"name": "DSA", "chapters": 12, "weight": "high"}]
    exam_date: str,         # YYYY-MM-DD
    daily_hours: float = 3.0,
    off_days: list[str] = None,  # ["Saturday", "Sunday"] optional
) -> dict:
    """
    Generate a day-by-day study plan from syllabus and available time.
    subjects: list of {name, chapters, weight (high/medium/low)}
    exam_date: ISO date string
    daily_hours: hours available per day
    """
    today      = date.today()
    exam       = date.fromisoformat(exam_date)
    days_left  = (exam - today).days

    if days_left <= 0:
        return {"error": "Exam date is today or in the past"}

    off_days = off_days or []

    # Calculate available study days
    study_days = []
    for i in range(days_left):
        d = today + timedelta(days=i)
        if d.strftime("%A") not in off_days:
            study_days.append(d)

    if not study_days:
        return {"error": "No study days available with current off-day settings"}

    total_hours = len(study_days) * daily_hours

    # Allocate time by weight
    weight_map = {"high": 3, "medium": 2, "low": 1}
    total_weight = sum(weight_map.get(s.get("weight", "medium"), 2) for s in subjects)

    allocations = []
    for subj in subjects:
        w        = weight_map.get(subj.get("weight", "medium"), 2)
        hours    = round((w / total_weight) * total_hours, 1)
        chapters = subj.get("chapters", 1)
        hrs_per_chapter = round(hours / chapters, 1) if chapters else hours
        allocations.append({
            "subject":          subj["name"],
            "total_hours":      hours,
            "chapters":         chapters,
            "hrs_per_chapter":  hrs_per_chapter,
            "sessions_needed":  max(1, int(hours / daily_hours)),
        })

    # Build day schedule
    schedule  = []
    subj_idx  = 0
    ch_idx    = 1

    for study_day in study_days:
        if subj_idx >= len(allocations):
            break
        alloc = allocations[subj_idx]
        session = {
            "date":    study_day.isoformat(),
            "day":     study_day.strftime("%A %d %b"),
            "subject": alloc["subject"],
            "topic":   f"Chapter {ch_idx}" if ch_idx <= alloc["chapters"] else "Revision",
            "hours":   min(daily_hours, alloc["hrs_per_chapter"]),
        }
        schedule.append(session)
        ch_idx += 1
        if ch_idx > alloc["chapters"]:
            subj_idx += 1
            ch_idx = 1

    # Add revision days in last 20% of time
    rev_start = len(schedule) - max(1, len(schedule) // 5)
    for i in range(rev_start, min(len(schedule), len(study_days))):
        if i < len(schedule):
            schedule[i]["topic"] = "REVISION — " + schedule[i]["subject"]

    return {
        "exam_date":       exam_date,
        "days_left":       days_left,
        "study_days":      len(study_days),
        "total_hours":     round(total_hours, 1),
        "daily_hours":     daily_hours,
        "allocations":     allocations,
        "schedule":        schedule[:days_left],  # one entry per day
        "revision_from":   schedule[rev_start]["date"] if schedule else None,
        "generated_at":    datetime.now().isoformat(),
    }


if __name__ == "__main__":
    print("=== Resources for 'algorithms' ===")
    print(json.dumps(get_resources("algorithms"), indent=2))

    print("\n=== Stress tip ===")
    print(json.dumps(get_stress_tip(0), indent=2))

    print("\n=== Study Plan ===")
    plan = generate_study_plan(
        subjects=[
            {"name": "Data Structures", "chapters": 8,  "weight": "high"},
            {"name": "Mathematics",     "chapters": 6,  "weight": "medium"},
            {"name": "Physics",         "chapters": 5,  "weight": "low"},
        ],
        exam_date=(date.today() + timedelta(days=14)).isoformat(),
        daily_hours=3.0,
        off_days=["Sunday"]
    )
    print(f"Days left: {plan['days_left']}, Total hours: {plan['total_hours']}")
    for day in plan["schedule"][:5]:
        print(f"  {day['day']} → {day['subject']}: {day['topic']} ({day['hours']}h)")

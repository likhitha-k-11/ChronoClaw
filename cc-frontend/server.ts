import express from "express";
import { createServer as createViteServer } from "vite";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const app = express();
  app.use(express.json());
  const PORT = 3000;

  // --- Mock State ---
  let activeTask: string | null = null;
  let isDeepWork = false;
  let productiveMins = 45;
  let currentStreak = 3;
  let sessionStartTime = Date.now();
  let lastActivityTime = Date.now();
  
  let todos = [
    { id: 1, title: "Finish Algorithm Homework", priority: 1, completed: false, due_date: new Date().toISOString().split('T')[0] },
    { id: 2, title: "Read UX Design Principles", priority: 2, completed: true, due_date: new Date().toISOString().split('T')[0] },
    { id: 3, title: "Meeting with Team", priority: 1, completed: false, due_date: new Date().toISOString().split('T')[0] },
  ];
  let nudges: any[] = [];
  
  // --- Analytics Data ---
  const focusData = [
    { day: "Mon", focus_mins: 120, distractions: 2 },
    { day: "Tue", focus_mins: 150, distractions: 1 },
    { day: "Wed", focus_mins: 90, distractions: 4 },
    { day: "Thu", focus_mins: 200, distractions: 0 },
    { day: "Fri", focus_mins: 180, distractions: 2 },
    { day: "Today", focus_mins: productiveMins, distractions: 1 },
  ];

  let events = [
    { id: 1, name: "Data Science Exam", date: new Date(Date.now() + 86400000).toISOString(), type: "exam" },
    { id: 2, name: "UX Presentation", date: new Date(Date.now() + 604800000).toISOString(), type: "deadline" }
  ];

  // --- API Routes ---

  app.get("/api/events", (req, res) => {
    res.json(events);
  });

  app.post("/api/events", (req, res) => {
    const { name, date, type } = req.body;
    const newEvent = { id: events.length + 1, name, date, type: type || "exam" };
    events.push(newEvent);
    res.json(newEvent);
  });

  app.get("/api/status", (req, res) => {
    // Increment productive mins based on session if deep work is active
    const now = Date.now();
    if (isDeepWork) {
      const diff = Math.floor((now - lastActivityTime) / 60000);
      if (diff > 0) {
        productiveMins += diff;
        lastActivityTime = now;
      }
    } else {
      lastActivityTime = now;
    }

    res.json({
      status: "ChronoClaw v2 running",
      session_id: 123,
      productive_mins: productiveMins,
      active_task: activeTask,
      current_streak: currentStreak,
      timestamp: new Date().toISOString(),
    });
  });

  app.post("/api/activity", (req, res) => {
    const { type, duration_s } = req.body;
    if (type === "study") {
      productiveMins += Math.floor((duration_s || 0) / 60);
    }
    lastActivityTime = Date.now();
    res.json({ logged: true, type, category: "productive" });
  });

  app.get("/api/check", (req, res) => {
    const now = Date.now();
    const sessionDurationMins = Math.floor((now - sessionStartTime) / 60000);
    let activeNudges: any[] = [];
    
    // 1. Prediction Nudge: Based on session length (Demo logic)
    // If working for > 25 mins, predict a lapse in focus
    if (isDeepWork && sessionDurationMins >= 25 && sessionDurationMins < 30) {
      activeNudges.push({ 
        nudge_type: "prediction", 
        message: "Neural Engine Alert: Your internal focus metrics are dipping. Habit pattern suggests a 82% chance of distraction in the next 5 minutes. Take a 2-min breath?", 
        action: "suggest_break",
        probability: 0.82
      });
    }

    // 2. Proactive "Distraction Shield" Nudge
    if (isDeepWork && sessionDurationMins >= 45) {
      activeNudges.push({ 
        nudge_type: "shield", 
        message: "ChronoClaw Shield: You've been focused for 45m. We are now auto-blocking high-frequency distractions to preserve your flow state.", 
        action: "enable_shield",
        probability: 0.95
      });
    }

    // 3. Hydration / Wellness (Purely based on random probability + time)
    if (!isDeepWork && sessionDurationMins % 15 === 0 && Math.random() > 0.7) {
       activeNudges.push({ 
         nudge_type: "wellness", 
         message: "Session Refresh: Hydraulic levels low. Consider a quick hydrate to reset your neural pathways.", 
         action: "message" 
       });
    }

    res.json({
      timestamp: new Date().toISOString(),
      session_id: 123,
      nudges: activeNudges,
      nudge_count: activeNudges.length,
      productive_mins: productiveMins,
    });
  });

  app.get("/api/predict", (req, res) => {
    const now = Date.now();
    const sessionDurationMins = Math.floor((now - sessionStartTime) / 60000);
    
    // Probability increases as time goes by in deep work, then drops after a break
    let prob = 0.15; // baseline
    if (isDeepWork) {
      prob = Math.min(0.95, 0.15 + (sessionDurationMins * 0.02));
    } else {
      prob = 0.45; // higher if not focusing
    }

    res.json({
      probability: prob,
      will_distract: prob > 0.75,
      confidence: "high",
      threshold: 0.75,
      should_alert: prob > 0.70,
    });
  });

  app.get("/api/todos", (req, res) => {
    res.json(todos);
  });

  app.post("/api/todos", (req, res) => {
    const { title, priority } = req.body;
    const newTodo = {
      id: todos.length + 1,
      title,
      priority: priority || 2,
      completed: false,
      due_date: new Date().toISOString().split('T')[0]
    };
    todos.unshift(newTodo);
    res.json(newTodo);
  });

  app.post("/api/todos/:id/done", (req, res) => {
    const id = parseInt(req.params.id);
    todos = todos.map(t => t.id === id ? { ...t, completed: true } : t);
    res.json({ success: true });
  });

  app.get("/api/streak", (req, res) => {
    res.json({
      current_streak: currentStreak,
      longest_streak: 7,
      today_goal_met: productiveMins >= 120,
    });
  });

  app.post("/api/task", (req, res) => {
    activeTask = req.body.task;
    lastActivityTime = Date.now();
    res.json({ task: activeTask });
  });

  app.post("/api/deep_work", (req, res) => {
    const wasDeepWork = isDeepWork;
    isDeepWork = req.body.active;
    lastActivityTime = Date.now();
    
    // Reset session start when entering deep work for demo clarity
    if (isDeepWork && !wasDeepWork) {
      sessionStartTime = Date.now();
    }
    
    res.json({ deep_work_active: isDeepWork });
  });

  app.get("/api/analytics", (req, res) => {
    // Enhanced analytics with heatmaps
    const heatData = [
      { hour: "18:00", risk: 20 },
      { hour: "19:00", risk: 30 },
      { hour: "20:00", risk: 45 },
      { hour: "21:00", risk: 85 }, // Pattern: 9 PM Daily Distraction
      { hour: "22:00", risk: 60 },
    ];

    res.json({
      focus_by_day: focusData,
      habit_heat: heatData,
      nudge_stats: [
        { nudge_type: "hydration", total: 10, accepted: 8 },
        { nudge_type: "break", total: 5, accepted: 3 },
      ]
    });
  });

  app.get("/api/stress", (req, res) => {
    const tips = [
      { technique: "Box Breathing", steps: "Inhale 4s -> Hold 4s -> Exhale 4s -> Hold 4s", duration: "2m" },
      { technique: "Grounding", steps: "Focus on 5 things you see, 4 you feel...", duration: "3m" }
    ];
    res.json(tips[Math.floor(Math.random() * tips.length)]);
  });

  app.post("/api/study_plan", (req, res) => {
    const { subjects, exam_date, daily_hours, off_days } = req.body;
    
    if (!subjects || !exam_date) {
      return res.status(400).json({ error: "Missing required fields" });
    }

    const today = new Date();
    const exam = new Date(exam_date);
    const diffTime = exam.getTime() - today.getTime();
    const daysLeft = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

    if (daysLeft <= 0) {
      return res.status(400).json({ error: "Exam date must be in the future" });
    }

    // Allocation Logic
    const weightMap: Record<string, number> = { high: 3, medium: 2, low: 1 };
    const totalWeight = subjects.reduce((acc: number, s: any) => acc + (weightMap[s.weight] || 2), 0);
    const totalStudyHours = daysLeft * (daily_hours || 3);

    const schedule = [];
    let currentDay = new Date(today);

    for (let i = 0; i < daysLeft; i++) {
      currentDay.setDate(currentDay.getDate() + 1);
      const dayName = currentDay.toLocaleDateString('en-US', { weekday: 'long' });
      
      if (off_days?.includes(dayName)) continue;

      // Assign a subject for this day based on index
      const subj = subjects[i % subjects.length];
      schedule.push({
        date: currentDay.toISOString().split('T')[0],
        day: dayName,
        subject: subj.name,
        topic: `Chapter ${Math.floor(i / subjects.length) + 1}`,
        hours: daily_hours || 3
      });
    }

    res.json({
      exam_date,
      days_left: daysLeft,
      total_hours: totalStudyHours,
      schedule: schedule
    });
  });

  // --- Vite Middleware ---
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();

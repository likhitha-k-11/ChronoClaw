export interface StatusResponse {
  productive_mins: number;
  active_task: string | null;
  current_streak: number;
  timestamp: string;
}

export interface Nudge {
  nudge_type: string;
  message: string;
  action: string;
  probability?: number;
}

export interface CheckResponse {
  nudges: Nudge[];
  productive_mins: number;
}

export interface Todo {
  id: number;
  title: string;
  priority: number;
  completed: boolean;
  due_date: string;
}

export interface AnalyticsResponse {
  focus_by_day: { day: string; focus_mins: number; distractions: number }[];
  nudge_stats: { nudge_type: string; total: number; accepted: number }[];
}

const API_BASE = "/api";

export const api = {
  async getStatus(): Promise<StatusResponse> {
    const res = await fetch(`${API_BASE}/status`);
    return res.json();
  },
  async logActivity(type: string, duration_s: number) {
    const res = await fetch(`${API_BASE}/activity`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type, duration_s }),
    });
    return res.json();
  },
  async check(): Promise<CheckResponse> {
    const res = await fetch(`${API_BASE}/check`);
    return res.json();
  },
  async predict() {
    const res = await fetch(`${API_BASE}/predict`);
    return res.json();
  },
  async getTodos(): Promise<Todo[]> {
    const res = await fetch(`${API_BASE}/todos`);
    return res.json();
  },
  async addTodo(title: string, priority: number) {
    const res = await fetch(`${API_BASE}/todos`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title, priority }),
    });
    return res.json();
  },
  async completeTodo(id: number) {
    const res = await fetch(`${API_BASE}/todos/${id}/done`, {
      method: "POST",
    });
    return res.json();
  },
  async getStreak() {
    const res = await fetch(`${API_BASE}/streak`);
    return res.json();
  },
  async setTask(task: string) {
    const res = await fetch(`${API_BASE}/task`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ task }),
    });
    return res.json();
  },
  async toggleDeepWork(active: boolean) {
    const res = await fetch(`${API_BASE}/deep_work`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ active }),
    });
    return res.json();
  },
  async getAnalytics(): Promise<AnalyticsResponse> {
    const res = await fetch(`${API_BASE}/analytics`);
    return res.json();
  },
  async getStressTip() {
    const res = await fetch(`${API_BASE}/stress`);
    return res.json();
  },
  async getEvents() {
    const res = await fetch(`${API_BASE}/events`);
    return res.json();
  },
  async addEvent(name: string, date: string, type: string) {
    const res = await fetch(`${API_BASE}/events`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, date, type }),
    });
    return res.json();
  },
  async generateStudyPlan(data: { 
    subjects: { name: string; chapters: number; weight: string }[];
    exam_date: string;
    daily_hours: number;
    off_days: string[];
  }) {
    const res = await fetch(`${API_BASE}/study_plan`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    return res.json();
  }
};

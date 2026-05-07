import React, { useState, useEffect } from "react";
import { motion, AnimatePresence } from "motion/react";
import { LayoutDashboard, Target, BarChart3, Bell, Brain, Zap, Droplets, Utensils, Moon, Sun, Settings, LogOut, ChevronRight, Plus, CheckCircle2, Circle, ShieldAlert, BookOpen, Timer } from "lucide-react";
import { api, StatusResponse, Nudge, Todo } from "./services/api";
import { cn } from "./lib/utils";
import FocusController from "./components/FocusController";
import TodoList from "./components/TodoList";
import Analytics from "./components/Analytics";
import InteractionHub from "./components/InteractionHub";
import WellnessBar from "./components/WellnessBar";
import StudyPlanGenerator from "./components/StudyPlanGenerator";
import EventsList from "./components/EventsList";

const Snowfall = () => {
  return (
    <div className="fixed inset-0 pointer-events-none z-[60]">
      {[...Array(25)].map((_, i) => (
        <div
          key={i}
          className="snowflake"
          style={{
            left: `${Math.random() * 100}%`,
            width: `${Math.random() * 5 + 3}px`,
            height: `${Math.random() * 5 + 3}px`,
            animationDuration: `${Math.random() * 12 + 6}s`,
            animationDelay: `${Math.random() * 5}s`,
            opacity: Math.random() * 0.4 + 0.3
          }}
        />
      ))}
    </div>
  );
};

export default function App() {
  const [activeTab, setActiveTab] = useState<"dashboard" | "analytics" | "tasks" | "planner">("dashboard");
  const [status, setStatus] = useState<StatusResponse | null>(null);
  const [nudges, setNudges] = useState<Nudge[]>([]);
  const [prediction, setPrediction] = useState<any>(null);
  const [theme, setTheme] = useState<"light" | "dark">("dark");

  useEffect(() => {
    // Check if user has a preference, otherwise default to dark
    const savedTheme = localStorage.getItem("chrono-theme") as "light" | "dark";
    if (savedTheme) setTheme(savedTheme);
  }, []);

  const toggleTheme = () => {
    const newTheme = theme === "dark" ? "light" : "dark";
    setTheme(newTheme);
    localStorage.setItem("chrono-theme", newTheme);
  };

  useEffect(() => {
    fetchStatus();
    const interval = setInterval(fetchStatus, 15000); // 15s poll
    const checkInterval = setInterval(checkForNudges, 5000); // 5s for demo responsiveness
    const predictInterval = setInterval(fetchPrediction, 5000);
    return () => {
      clearInterval(interval);
      clearInterval(checkInterval);
      clearInterval(predictInterval);
    };
  }, []);

  const fetchStatus = async () => {
    try {
      const data = await api.getStatus();
      setStatus(data);
    } catch (error) {
      console.error("Failed to fetch status", error);
    }
  };

  const fetchPrediction = async () => {
    try {
      const data = await api.predict();
      setPrediction(data);
    } catch (error) {}
  };

  const checkForNudges = async () => {
    try {
      const data = await api.check();
      if (data.nudges.length > 0) {
        setNudges(prev => [...data.nudges, ...prev]);
      }
    } catch (error) {
      console.error("Failed to check nudges", error);
    }
  };

  const navItems = [
    { id: "dashboard", icon: LayoutDashboard, label: "Command", emoji: "🏠" },
    { id: "tasks", icon: Target, label: "Neural Core", emoji: "🧠" },
    { id: "planner", icon: BookOpen, label: "Strategy", emoji: "🛰️" },
    { id: "analytics", icon: BarChart3, label: "Pulse", emoji: "📊" },
  ];

  const isDark = theme === "dark";

  return (
    <div className={cn(
      "min-h-screen font-sans selection:bg-orange-500/30 flex flex-col md:flex-row transition-all duration-1000 relative overflow-hidden",
      isDark ? "bg-slate-main text-slate-100" : "bg-slate-50 text-slate-800"
    )}>
      {/* Dynamic Background Aura */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden">
        <motion.div 
          animate={{ 
            scale: [1, 1.4, 1],
            rotate: [0, 90, 0],
            opacity: isDark ? [0.1, 0.2, 0.1] : [0.3, 0.5, 0.3]
          }}
          transition={{ duration: 25, repeat: Infinity, ease: "linear" }}
          className={cn(
            "absolute -top-[10%] -right-[5%] w-[60%] h-[60%] rounded-full blur-[120px]",
            isDark ? "bg-sky-500/10" : "bg-sky-200"
          )}
        />
        <motion.div 
          animate={{ 
            scale: [1.4, 1, 1.4],
            rotate: [0, -90, 0],
            opacity: isDark ? [0.1, 0.15, 0.1] : [0.2, 0.4, 0.2]
          }}
          transition={{ duration: 30, repeat: Infinity, ease: "linear" }}
          className={cn(
            "absolute -bottom-[10%] -left-[5%] w-[70%] h-[70%] rounded-full blur-[130px]",
            isDark ? "bg-orange-500/5" : "bg-orange-100"
          )}
        />
      </div>

      {/* Sidebar */}
      <aside className={cn(
        "hidden md:flex w-80 flex-col p-10 space-y-12 z-50 transition-all border-r relative",
        isDark ? "bg-slate-main/60 border-slate-800/50 backdrop-blur-3xl" : "bg-sky-50/50 border-sky-100 backdrop-blur-3xl"
      )}>
        <motion.div 
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex items-center space-x-5"
        >
          <div className="w-14 h-14 bg-gradient-to-br from-orange-400 via-orange-500 to-amber-500 rounded-[24px] flex items-center justify-center p-2 bubbly-shadow rotate-6 border-white border-2">
            <Timer className="text-white w-8 h-8" />
          </div>
          <div>
            <h1 className="text-3xl font-display font-black tracking-tighter">ChronoClaw</h1>
            <p className="text-[10px] font-extrabold uppercase tracking-widest opacity-40 text-orange-500">Neural Engine v2</p>
          </div>
        </motion.div>

        <nav className="flex-1 space-y-3">
          {navItems.map((item, idx) => (
            <motion.button
              key={item.id}
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.1 + idx * 0.05 }}
              onClick={() => setActiveTab(item.id as any)}
              className={cn(
                "w-full flex items-center space-x-5 px-6 py-5 rounded-[28px] transition-all duration-700 group relative bubbly-hover",
                activeTab === item.id 
                  ? (isDark ? "bg-orange-500/10 text-orange-400" : "bg-sky-400/20 text-sky-700 bubbly-shadow border border-sky-200")
                  : (isDark ? "text-slate-500 hover:text-slate-300" : "text-slate-500 hover:text-sky-600 hover:bg-sky-100/50")
              )}
            >
              <div className={cn(
                "w-12 h-12 rounded-[18px] flex items-center justify-center transition-all duration-500",
                activeTab === item.id 
                  ? (isDark ? "bg-orange-500/20" : "bg-sky-500/10")
                  : "bg-transparent"
              )}>
                <span className={cn("text-2xl transition-transform duration-500", activeTab === item.id ? "scale-125 rotate-6 filter-none" : "grayscale opacity-50 group-hover:grayscale-0 group-hover:opacity-100 group-hover:scale-110")}>
                  {item.emoji}
                </span>
              </div>
              <span className="font-extrabold text-base tracking-tight">{item.label}</span>
              {activeTab === item.id && (
                <motion.div layoutId="nav-active" className="absolute left-1 w-1.5 h-8 bg-orange-500 rounded-full" />
              )}
            </motion.button>
          ))}
        </nav>

        <div className="space-y-6">
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className={cn("p-8 rounded-[35px] border bubbly-shadow relative overflow-hidden group", isDark ? "bg-sky-900/10 border-sky-500/10" : "bg-sky-400/10 border-sky-200 shadow-sm shadow-sky-500/5")}
          >
            <div className="absolute top-0 right-0 p-4 opacity-10 group-hover:opacity-30 transition-opacity">
              <Brain size={40} className="text-orange-500" />
            </div>
            <div className="flex items-center space-x-3 mb-4">
              <div className="w-2 h-2 rounded-full bg-orange-500 animate-ping" />
              <span className="text-[11px] font-extrabold text-orange-500 uppercase tracking-widest text-[8px]">Neural Pulse</span>
            </div>
            <p className={cn("text-sm leading-relaxed italic font-bold", isDark ? "text-slate-300" : "text-slate-700")}>
              "Syncing mission parameters for peak performance."
            </p>
          </motion.div>
          
          <button 
            onClick={toggleTheme}
            className={cn(
              "w-full flex items-center justify-between px-8 py-5 rounded-[28px] font-extrabold text-sm transition-all duration-700 bubbly-hover bubbly-shadow border",
              isDark ? "bg-slate-main text-slate-300 border-slate-700/50" : "bg-sky-100 text-sky-800 border-sky-200"
            )}
          >
            <div className="flex items-center space-x-4">
              {isDark ? "🌙" : "🌞"}
              <span>{isDark ? "Cyber" : "Sol"}</span>
            </div>
            <div className={cn("w-12 h-6 rounded-full relative p-1 transition-colors duration-500", isDark ? "bg-orange-500/20" : "bg-slate-300")}>
              <motion.div 
                animate={{ x: isDark ? 0 : 24 }} 
                transition={{ type: "spring", stiffness: 300, damping: 20 }}
                className="w-4 h-4 bg-orange-500 rounded-full bubbly-shadow" 
              />
            </div>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="flex-1 relative overflow-y-auto custom-scrollbar z-10 px-6 md:px-16 py-10 md:py-16 pb-40 md:pb-16">
        <div className="max-w-7xl mx-auto space-y-16">
          <header className="flex flex-col md:flex-row md:items-center justify-between gap-8">
            <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
              <div className="flex items-center gap-3 mb-4">
                <span className="text-4xl">
                  {activeTab === "dashboard" && "🏠"}
                  {activeTab === "tasks" && "🧠"}
                  {activeTab === "planner" && "🛰️"}
                  {activeTab === "analytics" && "📊"}
                </span>
                <span className={cn("text-[10px] font-extrabold uppercase tracking-[4px] opacity-60", isDark ? "text-sky-400" : "text-sky-600")}>
                  System Online
                </span>
              </div>
              <h2 className="text-5xl md:text-7xl font-display font-black tracking-tighter leading-none mb-6">
                {activeTab === "dashboard" && "Study Hub"}
                {activeTab === "tasks" && "Neural Core"}
                {activeTab === "planner" && "Strategy Map"}
                {activeTab === "analytics" && "Synapses"}
              </h2>
              <div className={cn(
                "inline-flex items-center space-x-4 px-6 py-3 rounded-full bubbly-shadow border transition-all",
                isDark ? "glass-dark" : "glass-light shadow-lg shadow-sky-500/10"
              )}>
                <div className="w-3 h-3 rounded-full bg-orange-500 shadow-[0_0_10px_rgba(249,115,22,0.5)] animate-pulse" />
                <p className="text-sm font-extrabold">
                  {status?.active_task ? `Session Active: ${status.active_task}` : "Awaiting directive..."}
                </p>
              </div>
            </motion.div>

            <div className="flex items-center space-x-6">
              <div className="text-right hidden md:block">
                <p className="text-[10px] font-extrabold uppercase tracking-widest opacity-30">Mental Charge</p>
                <div className="text-2xl font-display font-black text-orange-500">92%</div>
              </div>
              <motion.div 
                whileHover={{ scale: 1.1, rotate: 5 }}
                className={cn("p-1.5 rounded-[28px] border bubbly-shadow cursor-pointer", isDark ? "bg-sky-400/5 border-sky-400/10" : "bg-white border-white shadow-xl shadow-sky-500/5")}
              >
                <img 
                  src={`https://api.dicebear.com/7.x/notionists/svg?seed=likhitha&backgroundColor=${isDark ? '1A1A24' : 'FFFFFF'}`} 
                  alt="Avatar" 
                  className="w-16 h-16 rounded-[24px]"
                />
              </motion.div>
            </div>
          </header>

          <AnimatePresence mode="wait">
            <motion.div
              key={activeTab}
              initial={{ opacity: 0, scale: 0.98, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 1.02, y: -20 }}
              transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
            >
              {activeTab === "dashboard" && (
                <div className="grid grid-cols-12 gap-10">
                  {/* Dashboard Cards with staggered entrance */}
                  {[
                    { label: "Streak", value: status?.current_streak || 0, unit: "days", icon: "⚡", color: "from-orange-400 to-orange-600", meta: "Elite focus" },
                    { label: "Uptime", value: status?.productive_mins || 0, unit: "mins", icon: "⏱️", color: "from-sky-400 to-indigo-500", meta: "Target: 180m" }
                  ].map((card, i) => (
                    <motion.div 
                      key={i}
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: 0.2 + i * 0.1 }}
                      className={cn(
                        "col-span-12 md:col-span-4 p-10 rounded-[50px] bubbly-shadow border bubbly-hover relative overflow-hidden group",
                        isDark ? "bg-slate-card border-white/5" : "bg-sky-50 border-sky-100"
                      )}
                    >
                      <div className={cn("absolute -right-4 -top-4 text-7xl opacity-5 group-hover:scale-125 transition-transform duration-1000")}>
                        {card.icon}
                      </div>
                      <div className="flex items-center justify-between mb-8">
                        <div className={cn("w-14 h-14 rounded-2xl flex items-center justify-center text-3xl bg-white/5 bubbly-shadow")}>
                          <span className="filter-none">{card.icon}</span>
                        </div>
                        <span className="text-[11px] font-black uppercase tracking-[3px] opacity-30">{card.label}</span>
                      </div>
                      <p className="text-6xl font-display font-black tracking-tighter mb-2">
                        {card.value}
                        <span className="text-lg ml-2 opacity-30 font-sans font-extrabold">{card.unit}</span>
                      </p>
                      <p className={cn("text-xs font-extrabold tracking-tight", isDark ? "text-slate-500" : "text-sky-600")}>{card.meta}</p>
                    </motion.div>
                  ))}

                  <motion.div 
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.4 }}
                    className="col-span-12 md:col-span-4 rounded-[50px]"
                  >
                     <WellnessBar isDark={isDark} />
                  </motion.div>

                  <div className="col-span-12 lg:col-span-8">
                    <FocusController theme={theme} activeTask={status?.active_task || ""} onTaskChange={fetchStatus} isDeepWork={false} />
                  </div>

                  <div className="col-span-12 lg:col-span-4">
                    <EventsList isDark={isDark} />
                  </div>

                  <div className="col-span-12 lg:col-span-12 grid grid-cols-12 gap-10">
                    <div className="col-span-12 lg:col-span-7">
                      <TodoList isDark={isDark} />
                    </div>
                    <div className="col-span-12 lg:col-span-5">
                      <InteractionHub isDark={isDark} />
                    </div>
                  </div>
                </div>
              )}

              {activeTab === "analytics" && <Analytics isDark={isDark} />}
              {activeTab === "planner" && <StudyPlanGenerator isDark={isDark} />}
              {activeTab === "tasks" && (
                 <div className="space-y-12">
                    <FocusController theme={theme} activeTask={status?.active_task || ""} onTaskChange={fetchStatus} variant="expanded" isDeepWork={false} />
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-12">
                       <TodoList isDark={isDark} />
                       <div className={cn(
                         "p-16 rounded-[60px] border bubbly-shadow flex flex-col items-center justify-center text-center relative overflow-hidden",
                         isDark ? "bg-[#1A1A24]/60 border-white/5" : "bg-white/80 backdrop-blur-xl border-white/60 shadow-sm shadow-pink-500/10"
                       )}>
                          <div className="absolute inset-0 bg-gradient-to-br from-rose-500/5 to-pink-500/5 pointer-events-none" />
                          <div className="w-24 h-24 bg-gradient-to-br from-rose-400 to-pink-500 rounded-[35px] flex items-center justify-center text-white bubbly-shadow mb-10 rotate-6 group border-4 border-white/40">
                            <Brain size={48} className="transition-transform group-hover:scale-110" />
                          </div>
                          <h3 className="text-4xl font-display font-black tracking-tighter mb-4 text-orange-500">Neural Shield 🛡️</h3>
                          <p className="font-bold opacity-60 text-slate-500 text-base leading-relaxed mb-10 max-w-sm">Distractions are being isolated at the sub-process level to maximize current thread depth.</p>
                          <button className={cn(
                            "px-12 py-5 rounded-[22px] font-black uppercase text-xs tracking-widest transition-all bubbly-hover bubbly-shadow border",
                            isDark ? "bg-white/5 border-white/10 text-slate-300" : "bg-orange-500 border-orange-400 text-white shadow-lg shadow-orange-500/30"
                          )}>Neural Config</button>
                       </div>
                    </div>
                 </div>
              )}
            </motion.div>
          </AnimatePresence>
        </div>
      </main>

      {/* Mobile Bottom Nav */}
      <nav className={cn(
        "md:hidden fixed bottom-6 left-6 right-6 h-20 rounded-[30px] border backdrop-blur-2xl flex items-center justify-around px-8 z-[100] bubbly-shadow transition-all",
        isDark ? "bg-[#12121A]/90 border-white/10" : "bg-white/90 border-slate-200"
      )}>
        {navItems.map((item) => (
          <button
            key={item.id}
            onClick={() => setActiveTab(item.id as any)}
            className={cn(
              "flex flex-col items-center space-y-1 transition-all duration-500 relative",
              activeTab === item.id ? "text-orange-500 scale-110" : "text-slate-400"
            )}
          >
            <div className={cn(
              "w-12 h-12 rounded-[18px] flex items-center justify-center transition-all",
              activeTab === item.id ? (isDark ? "bg-orange-500/20" : "bg-sky-500/10") : ""
            )}>
              <item.icon size={24} />
            </div>
            {activeTab === item.id && (
              <motion.div layoutId="mobile-dot" className="absolute -bottom-1 w-1.5 h-1.5 rounded-full bg-orange-500" />
            )}
          </button>
        ))}
      </nav>

      {/* Nudge Notifications Overlay */}
      <div className="fixed bottom-24 md:bottom-8 right-4 md:right-8 z-[200] space-y-4 max-w-sm pointer-events-none">
        <AnimatePresence>
          {nudges.map((nudge, i) => (
            <motion.div
              key={`${nudge.nudge_type}-${i}`}
              initial={{ x: 100, opacity: 0, scale: 0.9 }}
              animate={{ x: 0, opacity: 1, scale: 1 }}
              exit={{ x: 100, opacity: 0, scale: 0.9 }}
              className={cn(
                "pointer-events-auto border p-6 rounded-3xl backdrop-blur-2xl shadow-2xl flex items-start space-x-5",
                isDark ? "bg-slate-900/90 border-orange-500/30" : "bg-white/90 border-orange-200"
              )}
            >
              <div className="p-3 bg-orange-500/10 text-orange-500 rounded-2xl bubbly-shadow">
                {nudge.nudge_type === "prediction" ? <Brain size={24} /> : <Bell size={24} />}
              </div>
              <div className="flex-1">
                <div className="flex items-center justify-between mb-1">
                  <h4 className="font-black text-xs uppercase tracking-widest text-orange-500">
                    {nudge.nudge_type === "prediction" ? "Neural Prediction" : "System Update"}
                  </h4>
                  {nudge.probability && (
                     <span className="text-[10px] font-bold bg-orange-500/10 text-orange-500 px-2 py-0.5 rounded-full">
                       {Math.round(nudge.probability * 100)}% Risk
                     </span>
                  )}
                </div>
                <p className={cn("text-xs font-bold leading-relaxed", isDark ? "text-slate-300" : "text-slate-700")}>{nudge.message}</p>
                <div className="flex space-x-6 mt-4">
                  <button className="text-[11px] font-black uppercase text-orange-500 hover:scale-110 transition-transform">Execute</button>
                  <button 
                    onClick={() => setNudges(prev => prev.filter((_, idx) => idx !== i))}
                    className="text-[11px] font-black uppercase opacity-40 hover:opacity-100 transition-opacity"
                  >Dismiss</button>
                </div>
              </div>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </div>
  );
}

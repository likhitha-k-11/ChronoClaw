import React, { useState, useEffect } from "react";
import { motion } from "motion/react";
import { Play, Pause, Zap, Flame, Shield, ShieldAlert, Target, CheckCircle2 } from "lucide-react";
import { api } from "../services/api";
import { cn } from "../lib/utils";

interface FocusControllerProps {
  activeTask: string;
  onTaskChange: () => void;
  variant?: "compact" | "expanded";
  isDeepWork: boolean;
}

export default function FocusController({ theme, activeTask: initialTask, onTaskChange, variant = "compact", isDeepWork: initialDeepWork }: FocusControllerProps & { theme: string }) {
  const [task, setTask] = useState(initialTask);
  const [isDeepWork, setIsDeepWork] = useState(initialDeepWork);
  const [risk, setRisk] = useState({ probability: 0, should_alert: false });

  const isDark = theme === "dark";

  useEffect(() => {
    setTask(initialTask);
  }, [initialTask]);

  useEffect(() => {
    const checkRisk = async () => {
      const data = await api.predict();
      setRisk(data);
    };
    checkRisk();
    const interval = setInterval(checkRisk, 15000);
    return () => clearInterval(interval);
  }, []);

  const handleTaskSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await api.setTask(task);
    onTaskChange();
  };

  const toggleDeepWork = async () => {
    const next = !isDeepWork;
    setIsDeepWork(next);
    await api.toggleDeepWork(next);
  };

  return (
    <div className={cn(
      "rounded-[40px] border h-full bubbly-shadow relative overflow-hidden transition-all duration-700",
      isDark ? "bg-slate-card/80 border-slate-700/50 backdrop-blur-xl" : "bg-sky-50/70 backdrop-blur-xl border-sky-200/50",
      variant === "expanded" ? "p-12" : "p-8"
    )}>
      {isDeepWork && (
        <motion.div 
          animate={{ scale: [1, 1.2, 1], opacity: [0.1, 0.2, 0.1] }}
          transition={{ duration: 5, repeat: Infinity }}
          className="absolute inset-0 bg-orange-400 blur-[100px] pointer-events-none"
        />
      )}

      <div className="relative z-10">
        <div className="flex items-center justify-between mb-10">
          <div className="flex items-center space-x-3">
             <div className={cn(
               "w-3 h-3 rounded-full bubbly-shadow", 
               isDeepWork ? "bg-orange-500 animate-pulse shadow-[0_0_10px_rgba(249,115,22,0.5)]" : "bg-sky-500"
             )} />
             <span className="text-[11px] font-extrabold uppercase tracking-widest opacity-40">
               {isDeepWork ? "Cyber Focus Mode" : "Standard Interface"}
             </span>
          </div>

          <button 
            onClick={toggleDeepWork}
            className={cn(
              "px-6 py-3 rounded-full text-[11px] font-extrabold uppercase tracking-widest transition-all bubbly-hover bubbly-shadow border",
              isDeepWork 
                ? "bg-gradient-to-r from-orange-500 to-orange-600 text-white border-orange-400" 
                : (isDark ? "bg-white/5 text-slate-300 border-white/10" : "bg-sky-400 text-white border-sky-300 shadow-lg shadow-sky-500/20")
            )}
          >
            {isDeepWork ? "🔥 Engaged" : "⚡ Initialize"}
          </button>
        </div>

        <form onSubmit={handleTaskSubmit} className="space-y-10">
          <div className="relative">
            <label className="block text-[11px] font-extrabold uppercase tracking-widest opacity-30 mb-2">Primary Objective (Task)</label>
            <input 
              type="text" 
              value={task}
              onChange={(e) => setTask(e.target.value)}
              placeholder="System directive required..."
              className={cn(
                "w-full bg-transparent text-4xl md:text-5xl font-display font-extrabold focus:outline-none transition-all placeholder:opacity-10",
                isDark ? "text-white" : "text-sky-900"
              )}
            />
            {task && task !== initialTask && (
              <motion.button 
                initial={{ scale: 0 }} animate={{ scale: 1 }}
                type="submit"
                className="absolute right-0 bottom-1 w-12 h-12 rounded-full bg-orange-500 text-white bubbly-shadow flex items-center justify-center bubbly-hover"
              >
                <CheckCircle2 size={24} />
              </motion.button>
            )}
          </div>

          <div className="flex items-center justify-between gap-4 flex-wrap">
            <div className="flex items-center space-x-8">
              <div className="space-y-1">
                <span className="text-[10px] uppercase font-extrabold opacity-30 tracking-wider">Mission Window</span>
                <div className="flex items-center space-x-2">
                   <div className="w-8 h-8 rounded-xl bg-sky-500/10 text-sky-500 flex items-center justify-center bubbly-shadow">⏱️</div>
                   <span className="font-bold text-sm leading-none">60m Thread</span>
                </div>
              </div>
              <div className="space-y-1">
                <span className="text-[10px] uppercase font-extrabold opacity-30 tracking-wider">Processing Tier</span>
                <div className="flex items-center space-x-2">
                   <div className="w-8 h-8 rounded-xl bg-orange-500/10 text-orange-500 flex items-center justify-center bubbly-shadow">🔥</div>
                   <span className="font-bold text-sm leading-none">Peak Performance</span>
                </div>
              </div>
            </div>

            <div className="flex items-center space-x-6">
              <div className="text-right">
                <span className="text-[10px] uppercase font-extrabold opacity-30 tracking-wider block">Fatigue Ratio</span>
                <div className={cn(
                  "font-display font-extrabold text-2xl tracking-tighter",
                  risk.should_alert ? "text-orange-600" : "text-sky-500"
                )}>
                  {risk.should_alert ? "⚠️" : "✔️"} {Math.round(risk.probability * 100)}%
                </div>
              </div>
              <div className={cn(
                "w-16 h-16 rounded-[24px] bubbly-shadow flex items-center justify-center transition-all duration-500 rotate-6",
                risk.should_alert ? "bg-orange-500 text-white scale-110" : (isDark ? "bg-sky-400/10 text-sky-400" : "bg-sky-400 text-white shadow-lg shadow-sky-500/10")
              )}>
                <Zap size={28} className={cn(risk.should_alert && "animate-bounce")} />
              </div>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}

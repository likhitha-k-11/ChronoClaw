import React, { useState, useEffect } from "react";
import { motion, AnimatePresence } from "motion/react";
import { MessageSquare, ChevronRight, Cpu, Activity, ShieldCheck, Zap } from "lucide-react";
import { api } from "../services/api";
import { cn } from "../lib/utils";

export default function InteractionHub({ isDark }: { isDark?: boolean }) {
  const [logs, setLogs] = useState<{ id: string; type: string; message: string; time: string }[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    // Initial logs showing behavioral intelligence
    setLogs([
      { id: "1", type: "system", message: "Neural Kernel online. Synchronizing telemetry...", time: "09:00 AM" },
      { id: "2", type: "nudge", message: "Deep Work active. Distraction filtering at 98% efficiency.", time: "10:30 AM" },
      { id: "3", type: "pattern", message: "Predictive Guard: Session fatigue detected. Neural risk elevated to 72%.", time: "Now" },
    ]);
  }, []);

  const getRealTimeTip = async () => {
    setLoading(true);
    try {
      const tip = await api.getStressTip();
      const newLog = {
        id: Date.now().toString(),
        type: "instruction",
        message: `Optimization Tip: ${tip.technique} - ${tip.steps}`,
        time: "Now"
      };
      setLogs(prev => [newLog, ...prev]);
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className={cn(
      "p-10 rounded-[40px] border h-full bubbly-shadow relative overflow-hidden transition-all duration-700",
      isDark ? "bg-slate-card border-white/5 shadow-xl" : "bg-sky-50/50 backdrop-blur-xl border-sky-100"
    )}>
      <div className="flex items-center space-x-4 mb-10">
        <div className="w-12 h-12 rounded-2xl bg-orange-500 text-white flex items-center justify-center bubbly-shadow">
          <Cpu size={24} />
        </div>
        <div>
          <h3 className="text-xl font-display font-extrabold tracking-tight">Neural Intelligence 🧠</h3>
          <p className="text-[10px] font-black uppercase opacity-40 tracking-widest text-orange-500">Live Telemetry</p>
        </div>
      </div>

      <div className="space-y-8 overflow-y-auto max-h-[350px] pr-4 custom-scrollbar">
        <AnimatePresence initial={false}>
          {logs.map((log, i) => (
            <motion.div 
              key={log.id}
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              className="relative pl-10 group"
            >
              <div className={cn(
                "absolute left-0 top-1.5 w-5 h-5 rounded-lg bubbly-shadow border flex items-center justify-center transition-transform group-hover:rotate-12",
                log.type === "system" ? "bg-sky-500 border-sky-300" : 
                log.type === "pattern" ? "bg-orange-500 border-orange-300" : 
                "bg-emerald-500 border-emerald-300"
              )}>
                 <div className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
              </div>
              <div className="flex items-center justify-between mb-2">
                <span className={cn(
                  "text-[10px] font-black uppercase tracking-[3px] opacity-60",
                  log.type === "system" ? "text-sky-500" : 
                  log.type === "pattern" ? "text-orange-500" :
                  "text-emerald-500"
                )}>
                  {log.type === "system" ? "Kernel Update" : 
                   log.type === "pattern" ? "Neural Engine" :
                   "Neural Guard"}
                </span>
                <span className="text-[10px] font-black opacity-30 tracking-widest">{log.time}</span>
              </div>
              <p className={cn("text-xs font-bold leading-relaxed", isDark ? "text-slate-300" : "text-sky-900")}>
                {log.message}
              </p>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>

      <div className={cn("mt-12 pt-8 border-t", isDark ? "border-white/10" : "border-sky-100")}>
        <motion.div 
          onClick={getRealTimeTip}
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.98 }}
          className={cn(
            "rounded-[32px] p-6 flex items-center justify-between group/btn cursor-pointer transition-all border bubbly-shadow bubbly-hover",
            isDark ? "bg-slate-main border-white/5 hover:border-orange-500/50" : "bg-white border-sky-100 hover:border-sky-400"
          )}
        >
          <div className="flex items-center space-x-5">
             <div className="w-14 h-14 bg-orange-500 rounded-[20px] text-white flex items-center justify-center bubbly-shadow">
               {loading ? <Zap size={24} className="animate-spin" /> : <MessageSquare size={24} />}
             </div>
             <div>
               <p className={cn("text-base font-black tracking-tight", isDark ? "text-slate-100" : "text-sky-900")}>Neural Consultation ⚙️</p>
               <p className="text-[10px] font-black uppercase opacity-40 tracking-widest text-orange-500">Request Optimization Hack</p>
             </div>
          </div>
          <ChevronRight size={20} className="opacity-40 group-hover/btn:opacity-100 transition-opacity text-orange-500" />
        </motion.div>
      </div>
    </div>
  );
}

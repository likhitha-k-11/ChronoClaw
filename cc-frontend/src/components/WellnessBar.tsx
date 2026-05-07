import React from "react";
import { motion } from "motion/react";
import { CheckCircle2 } from "lucide-react";
import { cn } from "../lib/utils";

export default function WellnessBar({ isDark }: { isDark?: boolean }) {
  const needs = [
    { label: "Recharge", emoji: "🔋", color: "text-orange-500", bg: "bg-orange-50", border: "border-orange-100", done: true },
    { label: "Optimize", emoji: "⚙️", color: "text-sky-500", bg: "bg-sky-50", border: "border-sky-100", done: false },
    { label: "Standby", emoji: "💤", color: "text-slate-400", bg: "bg-slate-50", border: "border-slate-100", done: true },
  ];

  return (
    <div className={cn(
      "p-8 rounded-[40px] border h-full bubbly-shadow transition-all duration-700",
      isDark ? "bg-slate-card/60 border-white/5" : "bg-sky-50/50 backdrop-blur-md border-sky-100"
    )}>
      <h3 className={cn("text-[11px] font-extrabold uppercase tracking-[3px] mb-8 opacity-40 uppercase", isDark ? "text-slate-300" : "text-sky-600")}>System Health 🛡️</h3>
      <div className="space-y-8">
        {needs.map((need, i) => (
          <motion.div 
            key={i} 
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: i * 0.1 }}
            className="flex items-center justify-between group cursor-pointer bubbly-hover"
          >
            <div className="flex items-center space-x-5">
              <div className={cn(
                "w-14 h-14 rounded-[24px] flex items-center justify-center text-2xl bubbly-shadow border transition-transform group-hover:rotate-6", 
                isDark ? "bg-slate-main border-white/10" : "bg-white border-sky-100 shadow-sm"
              )}>
                {need.emoji}
              </div>
              <span className="text-base font-extrabold tracking-tight">{need.label}</span>
            </div>
            {need.done ? (
              <motion.div 
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                className="w-10 h-10 rounded-full bg-orange-500 text-white flex items-center justify-center bubbly-shadow"
              >
                <CheckCircle2 size={18} />
              </motion.div>
            ) : (
              <div className={cn("w-10 h-10 rounded-full flex items-center justify-center border animate-pulse", isDark ? "bg-white/5 border-white/10" : "bg-white border-sky-100")}>
                 <div className="w-2 h-2 rounded-full bg-sky-500 shadow-[0_0_10px_rgba(14,165,233,0.5)]" />
              </div>
            )}
          </motion.div>
        ))}
      </div>
      <div className={cn("mt-12 pt-8 border-t flex items-center justify-between", isDark ? "border-white/5" : "border-slate-100")}>
         <div className="space-y-1">
            <span className="text-[10px] font-extrabold uppercase opacity-30 tracking-widest block font-bold">Latency</span>
            <div className="flex gap-1">
              {[1,2,3,4].map(i => <div key={i} className={cn("w-2 h-2 rounded-full", i < 4 ? "bg-orange-500" : "bg-slate-300")} />)}
            </div>
         </div>
         <span className="text-4xl font-display font-extrabold text-orange-500 tracking-tighter">85%</span>
      </div>
    </div>
  );
}


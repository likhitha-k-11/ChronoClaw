import React, { useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import { Plus, Trash2, Calendar, Clock, BookOpen, ChevronRight, Sparkles, Wand2 } from "lucide-react";
import { api } from "../services/api";
import { cn } from "../lib/utils";

interface Subject {
  name: string;
  chapters: number;
  weight: "high" | "medium" | "low";
}

export default function StudyPlanGenerator({ isDark }: { isDark?: boolean }) {
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [examDate, setExamDate] = useState("");
  const [dailyHours, setDailyHours] = useState(3);
  const [plan, setPlan] = useState<any>(null);
  const [loading, setLoading] = useState(false);

  const [newSubj, setNewSubj] = useState({ name: "", chapters: 5, weight: "medium" as const });

  const addSubject = () => {
    if (!newSubj.name) return;
    setSubjects([...subjects, newSubj]);
    setNewSubj({ name: "", chapters: 5, weight: "medium" });
  };

  const removeSubject = (index: number) => {
    setSubjects(subjects.filter((_, i) => i !== index));
  };

  const generatePlan = async () => {
    if (subjects.length === 0 || !examDate) return;
    setLoading(true);
    try {
      const data = await api.generateStudyPlan({
        subjects,
        exam_date: examDate,
        daily_hours: dailyHours,
        off_days: ["Sunday"]
      });
      setPlan(data);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="grid grid-cols-12 gap-8">
      {/* Configuration Panel */}
      <div className="col-span-12 lg:col-span-5 space-y-6">
        <div className={cn(
          "p-10 rounded-[40px] border bubbly-shadow transition-all duration-700",
          isDark ? "bg-slate-card border-white/5 shadow-xl" : "bg-sky-50 border-sky-100 shadow-xl shadow-sky-500/5"
        )}>
          <div className="flex items-center space-x-4 mb-10">
            <div className="w-12 h-12 bg-orange-500 rounded-[20px] text-white flex items-center justify-center bubbly-shadow">
              <BookOpen size={24} />
            </div>
            <h3 className="text-2xl font-display font-extrabold tracking-tight">Curriculum Map 🗺️</h3>
          </div>

          <div className="space-y-8">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-3">
                <label className="text-[10px] font-extrabold uppercase tracking-widest opacity-40 px-2">Objective Date</label>
                <input 
                  type="date" 
                  value={examDate}
                  onChange={(e) => setExamDate(e.target.value)}
                  className={cn(
                    "w-full rounded-[22px] px-6 py-4 text-xs focus:outline-none border bubbly-shadow transition-all",
                    isDark ? "bg-white/5 border-white/5 focus:bg-white/10" : "bg-white border-sky-100 focus:border-sky-300"
                  )}
                />
              </div>
              <div className="space-y-3">
                <label className="text-[10px] font-extrabold uppercase tracking-widest opacity-40 px-2">Daily Intake (h)</label>
                <input 
                  type="number" 
                  value={dailyHours}
                  onChange={(e) => setDailyHours(Number(e.target.value))}
                  className={cn(
                    "w-full rounded-[22px] px-6 py-4 text-xs focus:outline-none border bubbly-shadow transition-all",
                    isDark ? "bg-white/5 border-white/5 focus:bg-white/10" : "bg-white border-sky-100 focus:border-sky-300"
                  )}
                />
              </div>
            </div>

            <div className="pt-8 border-t border-slate-700/50 space-y-4">
              <label className="text-[10px] font-extrabold uppercase tracking-widest opacity-40 px-2">Add Study Module</label>
              <div className="flex gap-4">
                <input 
                  type="text" 
                  placeholder="Module Name"
                  value={newSubj.name}
                  onChange={(e) => setNewSubj({...newSubj, name: e.target.value})}
                  className={cn(
                    "flex-1 rounded-[22px] px-6 py-4 text-sm focus:outline-none border bubbly-shadow transition-all",
                    isDark ? "bg-white/5 border-white/5 focus:bg-white/10" : "bg-white border-sky-100 focus:border-sky-300"
                  )}
                />
                <button 
                  onClick={addSubject}
                  className="bg-orange-500 text-white w-14 h-14 rounded-[22px] flex items-center justify-center bubbly-shadow hover:bg-orange-600 transition-all bubbly-hover"
                >
                  <Plus size={24} />
                </button>
              </div>

              <div className="flex gap-4">
                <select 
                  value={newSubj.weight}
                  onChange={(e: any) => setNewSubj({...newSubj, weight: e.target.value})}
                  className={cn(
                    "rounded-[22px] px-6 py-4 text-xs focus:outline-none border bubbly-shadow transition-all",
                    isDark ? "bg-slate-main border-white/5" : "bg-white border-sky-100"
                  )}
                >
                  <option value="low">Low Priority</option>
                  <option value="medium">Standard Priority</option>
                  <option value="high">Critical Mass</option>
                </select>
                <div className={cn(
                  "flex items-center space-x-3 rounded-[22px] px-6 py-4 flex-1 border bubbly-shadow",
                  isDark ? "bg-white/5 border-white/5" : "bg-white border-sky-100"
                )}>
                  <span className="text-[10px] font-extrabold opacity-40 tracking-widest">Units:</span>
                  <input 
                    type="number" 
                    value={newSubj.chapters}
                    onChange={(e) => setNewSubj({...newSubj, chapters: Number(e.target.value)})}
                    className="bg-transparent w-full text-xs font-bold focus:outline-none"
                  />
                </div>
              </div>
            </div>

            <div className="space-y-3 max-h-[250px] overflow-y-auto pr-2 custom-scrollbar">
              <AnimatePresence>
                {subjects.map((s, i) => (
                  <motion.div 
                    key={i} 
                    initial={{ opacity: 0, scale: 0.9 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.9 }}
                    className={cn(
                      "flex items-center justify-between p-5 rounded-[28px] border bubbly-shadow group bubbly-hover",
                      isDark ? "bg-white/[0.02] border-white/5" : "bg-white border-sky-50 shadow-sm"
                    )}
                  >
                    <div className="flex items-center space-x-4">
                      <div className={cn(
                        "w-3 h-3 rounded-full",
                        s.weight === "high" ? "bg-orange-600 bubbly-shadow" : s.weight === "medium" ? "bg-orange-400 bubbly-shadow" : "bg-sky-400 bubbly-shadow"
                      )} />
                      <div>
                        <p className="text-sm font-extrabold">{s.name}</p>
                        <p className="text-[10px] font-bold opacity-30 uppercase tracking-widest">{s.chapters} Units • {s.weight}</p>
                      </div>
                    </div>
                    <button onClick={() => removeSubject(i)} className="p-3 text-orange-500 opacity-0 group-hover:opacity-100 transition-all bubbly-hover">
                      <Trash2 size={16} />
                    </button>
                  </motion.div>
                ))}
              </AnimatePresence>
            </div>

            <button 
              onClick={generatePlan}
              disabled={loading || subjects.length === 0}
              className="w-full py-5 bg-gradient-to-r from-orange-500 to-orange-600 text-white rounded-[25px] font-bold shadow-lg shadow-orange-500/20 hover:shadow-orange-500/40 active:scale-[0.98] transition-all disabled:opacity-50 disabled:scale-100 flex items-center justify-center space-x-3 bubbly-shadow bubbly-hover"
            >
              {loading ? (
                <div className="w-6 h-6 border-3 border-white/20 border-t-white rounded-full animate-spin" />
              ) : (
                <>
                  <Wand2 size={22} />
                  <span className="text-lg text-white">Synthesize Strategy</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Results Panel */}
      <div className="col-span-12 lg:col-span-7">
        {!plan ? (
          <div className={cn(
            "h-full border-[3px] border-dashed rounded-[50px] flex flex-col items-center justify-center p-16 text-center transition-all duration-700",
            isDark ? "border-slate-800 bg-slate-main/50" : "border-sky-100 bg-sky-50/10"
          )}>
            <div className={cn(
              "w-24 h-24 rounded-[32px] flex items-center justify-center mb-10 bubbly-shadow rotate-6",
              isDark ? "bg-slate-card" : "bg-white"
            )}>
              <Sparkles className="text-orange-500" size={48} />
            </div>
            <h4 className="text-2xl font-display font-extrabold tracking-tight mb-4 text-slate-400">Core Matrix Ready</h4>
            <p className="opacity-50 text-sm max-w-sm leading-relaxed font-bold uppercase tracking-[2px]">
              Initialize subject modules to generate an optimized success pathway.
            </p>
          </div>
        ) : (
          <motion.div 
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            className={cn(
              "p-10 rounded-[50px] border h-full bubbly-shadow transition-all duration-700 flex flex-col",
              isDark ? "bg-slate-card/60 border-white/5" : "bg-sky-50/50 border-sky-100"
            )}
          >
            <div className="flex items-center justify-between mb-12">
              <div>
                <h3 className="text-3xl font-display font-extrabold tracking-tight">Active Strategy 🧠</h3>
                <p className="text-sm font-bold text-sky-500 mt-2 uppercase tracking-widest">{plan.days_left} Cycles to Deadline</p>
              </div>
              <div className={cn("px-6 py-4 rounded-[25px] border bubbly-shadow flex items-center space-x-3", isDark ? "bg-white/5 border-white/10" : "bg-white border-sky-100")}>
                <Clock className="text-orange-500" size={18} />
                <span className="font-extrabold text-sm">{plan.total_hours}h Total Payload</span>
              </div>
            </div>

            <div className="flex-1 space-y-5 overflow-y-auto max-h-[500px] pr-4 custom-scrollbar">
              {plan.schedule.map((day: any, i: number) => (
                <motion.div 
                  key={i}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.03 }}
                  className={cn(
                    "p-6 rounded-[32px] flex items-center justify-between border bubbly-shadow bubbly-hover transition-all duration-300",
                    isDark ? "bg-slate-main/40 border-white/5 hover:bg-slate-main" : "bg-white border-sky-50 hover:shadow-lg"
                  )}
                >
                  <div className="flex items-center space-x-5">
                    <div className="w-14 h-14 bg-sky-500 rounded-[22px] text-white flex flex-col items-center justify-center bubbly-shadow">
                      <span className="text-[10px] font-extrabold text-white/70 uppercase">{day.day.slice(0,3)}</span>
                      <span className="text-xl font-display font-extrabold">{day.date.split('-')[2]}</span>
                    </div>
                    <div>
                      <p className="text-base font-extrabold">{day.subject}</p>
                      <p className="text-xs opacity-40 font-bold italic">"{day.topic}"</p>
                    </div>
                  </div>
                  <div className="px-5 py-2.5 rounded-2xl bg-orange-500/10 text-orange-500 text-sm font-extrabold bubbly-shadow">
                    {day.hours}h
                  </div>
                </motion.div>
              ))}
            </div>
          </motion.div>
        )}
      </div>
    </div>
  );
}

import React, { useState, useEffect } from "react";
import { motion, AnimatePresence } from "motion/react";
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, BarChart, Bar, Cell } from "recharts";
import { api, AnalyticsResponse } from "../services/api";
import { Brain, TrendingUp, AlertCircle, Calendar, ShieldCheck } from "lucide-react";
import { cn } from "../lib/utils";

export default function Analytics({ isDark }: { isDark?: boolean }) {
  const [data, setData] = useState<AnalyticsResponse | null>(null);

  useEffect(() => {
    api.getAnalytics().then(setData);
  }, []);

  if (!data) return (
    <div className="flex flex-col items-center justify-center py-40 animate-pulse space-y-4">
      <div className="w-16 h-16 bg-orange-500/20 rounded-[24px] flex items-center justify-center">
        <Brain className="text-orange-500" size={32} />
      </div>
      <p className="font-extrabold text-orange-500/40 tracking-widest uppercase text-xs">Neural Synapse Syncing...</p>
    </div>
  );

  const chartTheme = {
    stroke: isDark ? "#ffffff" : "#0f172a",
    grid: isDark ? "rgba(255,255,255,0.05)" : "rgba(15,23,42,0.05)",
    text: isDark ? "#ffffff" : "#475569"
  };

  return (
    <div className="space-y-8 pb-12">
      <div className="grid grid-cols-12 gap-8">
        {/* Main Chart */}
        <div className={cn(
          "col-span-12 lg:col-span-8 p-10 rounded-[50px] border bubbly-shadow transition-all duration-700",
          isDark ? "bg-slate-card border-white/5 shadow-xl" : "bg-white border-sky-100"
        )}>
          <div className="flex items-center justify-between mb-10">
            <div>
              <h3 className="text-2xl font-display font-extrabold tracking-tight">Neural Momentum 📈</h3>
              <p className="text-xs font-bold opacity-30 uppercase tracking-widest mt-1">Sustained Processing Depth</p>
            </div>
            <div className="flex items-center space-x-3 text-emerald-500 bg-emerald-500/10 px-4 py-2 rounded-2xl border border-emerald-500/20 bubbly-shadow">
              <TrendingUp size={16} />
              <span className="text-[10px] font-extrabold uppercase tracking-widest">+12.5%</span>
            </div>
          </div>
          
          <div className="h-[350px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data.focus_by_day}>
                <defs>
                  <linearGradient id="colorFocus" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#f97316" stopOpacity={0.3}/>
                    <stop offset="95%" stopColor="#f97316" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke={chartTheme.grid} vertical={false} />
                <XAxis 
                  dataKey="day" 
                  stroke={chartTheme.text}
                  fontSize={10} 
                  fontWeight="bold"
                  tickLine={false}
                  axisLine={false}
                  tickFormatter={(val) => val.slice(0,3).toUpperCase()}
                />
                <YAxis 
                  stroke={chartTheme.text}
                  fontSize={10} 
                  fontWeight="bold"
                  tickLine={false}
                  axisLine={false}
                  tickFormatter={(val) => `${val}m`}
                />
                <Tooltip 
                  contentStyle={{ 
                    backgroundColor: isDark ? "#1e1b4b" : "#ffffff", 
                    borderRadius: "24px", 
                    border: "none", 
                    fontSize: "12px", 
                    boxShadow: "0 20px 40px rgba(0,0,0,0.1)",
                    padding: "16px"
                  }}
                  itemStyle={{ color: isDark ? "#ffffff" : "#f97316", fontWeight: "900" }}
                  cursor={{ stroke: "#f97316", strokeWidth: 2 }}
                />
                <Area 
                  type="monotone" 
                  dataKey="focus_mins" 
                  stroke="#f97316" 
                  strokeWidth={4}
                  fillOpacity={1} 
                  fill="url(#colorFocus)" 
                  animationDuration={2000}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Side Metrics */}
        <div className="col-span-12 lg:col-span-4 flex flex-col gap-8">
          <div className={cn(
            "p-8 rounded-[40px] border bubbly-shadow flex flex-col transition-all duration-700",
            isDark ? "bg-slate-main/60 border-white/5" : "bg-white border-sky-100 shadow-sm"
          )}>
            <h4 className="text-[10px] font-extrabold opacity-30 uppercase tracking-widest mb-8">Signal Interferences</h4>
            <div className="h-[220px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.focus_by_day}>
                  <Bar dataKey="distractions" radius={[12, 12, 12, 12]}>
                    {data.focus_by_day.map((entry, index) => (
                      <Cell 
                        key={`cell-${index}`} 
                        fill={entry.distractions > 2 ? "#f97316" : (isDark ? "rgba(255,255,255,0.05)" : "rgba(14, 165, 233, 0.1)")} 
                        className="transition-all duration-500 hover:fill-orange-500"
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
            <div className="flex items-center space-x-3 mt-6 text-orange-500">
              <AlertCircle size={16} />
              <p className="text-[10px] font-extrabold uppercase tracking-widest">Mid-week patterns detected</p>
            </div>
          </div>

          <div className="bg-gradient-to-br from-orange-500 p-1 to-amber-600 rounded-[40px] text-white h-full relative overflow-hidden group bubbly-shadow">
            <div className="p-8 h-full flex flex-col justify-between relative z-10">
              <Brain className="absolute -right-8 -bottom-8 w-40 h-40 opacity-10 group-hover:scale-110 transition-transform duration-1000" />
              <div>
                <h4 className="text-[10px] font-extrabold uppercase tracking-widest opacity-60 mb-2">Efficiency Payload</h4>
                <h3 className="text-3xl font-display font-extrabold leading-tight">Neural output: 4.5h sustained this week.</h3>
              </div>
              <div className="flex items-center space-x-8 mt-8">
                <div>
                  <p className="text-[10px] font-extrabold uppercase opacity-60">Focus Score</p>
                  <p className="text-2xl font-display font-extrabold">88</p>
                </div>
                <div className="w-px h-10 bg-white/20" />
                <div>
                  <p className="text-[10px] font-extrabold uppercase opacity-60">Efficiency</p>
                  <p className="text-2xl font-display font-extrabold">92%</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
        <div className={cn(
          "p-8 rounded-[40px] border bubbly-shadow bubbly-hover transition-all duration-700",
          isDark ? "bg-white/5 border-white/5" : "bg-sky-50 border-sky-100 shadow-sm shadow-sky-500/5"
        )}>
          <div className="flex items-center space-x-3 mb-6">
            <div className="w-10 h-10 rounded-[14px] bg-orange-500/10 flex items-center justify-center text-orange-500 bubbly-shadow">
              <Calendar size={20} />
            </div>
            <h4 className="font-extrabold text-xs uppercase tracking-widest opacity-40">Peak Optimization</h4>
          </div>
          <p className="text-3xl font-display font-extrabold text-sky-500">Thursday 🛰️</p>
          <p className="text-[10px] font-bold opacity-30 mt-2 uppercase tracking-widest">200m Deep Segment</p>
        </div>

        {data.nudge_stats.map((stat, i) => (
          <div key={i} className={cn(
            "p-8 rounded-[40px] border bubbly-shadow bubbly-hover transition-all duration-700",
            isDark ? "bg-white/5 border-white/5" : "bg-white border-sky-100 shadow-sm shadow-sky-500/5"
          )}>
            <div className="flex items-center space-x-3 mb-6">
              <div className="w-10 h-10 rounded-[14px] bg-sky-500/10 flex items-center justify-center text-sky-500 bubbly-shadow">
                <ShieldCheck size={20} />
              </div>
              <h4 className="font-extrabold text-xs uppercase tracking-widest opacity-40">{stat.nudge_type} Pulse</h4>
            </div>
            <div className="flex items-end justify-between">
               <div>
                  <p className="text-3xl font-display font-extrabold text-orange-500">{Math.round((stat.accepted / stat.total) * 100)}%</p>
                  <span className="text-[10px] font-extrabold opacity-30 uppercase tracking-widest">Compliance Rate</span>
               </div>
               <div className="w-12 h-12 rounded-full border-2 border-orange-500/10 flex items-center justify-center">
                  <div className="w-1.5 h-1.5 bg-orange-500 rounded-full animate-ping" />
               </div>
            </div>
            <div className="w-full bg-orange-500/5 h-2 rounded-full mt-6 overflow-hidden">
              <motion.div 
                initial={{ width: 0 }}
                animate={{ width: `${(stat.accepted / stat.total) * 100}%` }}
                transition={{ duration: 1.5, ease: "easeOut" }}
                className="h-full bg-orange-500 bubbly-shadow"
              />
            </div>
          </div>
        ))}
      </div>

      {/* Behavioral intelligence section */}
      <div className={cn(
        "p-10 rounded-[50px] border bubbly-shadow transition-all duration-700",
        isDark ? "bg-slate-card border-white/5 shadow-xl" : "bg-sky-50/50 border-sky-100"
      )}>
        <div className="flex items-center space-x-4 mb-10">
           <div className="w-12 h-12 bg-orange-500/10 rounded-[18px] text-orange-500 flex items-center justify-center bubbly-shadow">
             <Brain size={24} />
           </div>
           <div>
              <h3 className="text-2xl font-display font-extrabold tracking-tight">Neural Risk Profile 🔮</h3>
              <p className="text-xs font-bold opacity-30 uppercase tracking-widest mt-1">AI-detected periods of high susceptibility</p>
           </div>
        </div>
        <div className="flex justify-between items-end h-32 gap-3">
           {data.habit_heat?.map((point: any, i: number) => (
             <div key={i} className="flex-1 flex flex-col items-center group/heat">
                <motion.div 
                  initial={{ height: 0 }}
                  animate={{ height: `${point.risk}%` }}
                  transition={{ delay: i * 0.05, duration: 1 }}
                  className={cn(
                    "w-full rounded-t-2xl transition-all duration-500 cursor-pointer bubbly-hover",
                    point.risk > 70 ? "bg-orange-500" : point.risk > 40 ? "bg-sky-500/40" : (isDark ? "bg-white/5" : "bg-sky-100")
                  )}
                />
                <span className="text-[9px] font-extrabold opacity-30 mt-3 group-hover/heat:opacity-100 transition-opacity uppercase">{point.hour}</span>
             </div>
           ))}
        </div>
        <div className={cn("mt-12 p-6 rounded-[32px] border flex items-start space-x-5 transition-all duration-700", isDark ? "bg-orange-500/5 border-orange-500/20" : "bg-white border-sky-200")}>
           <div className="w-10 h-10 bg-orange-500 text-white rounded-2xl flex items-center justify-center bubbly-shadow shrink-0 rotate-3">
             <AlertCircle size={20} />
           </div>
           <p className={cn("text-xs font-bold leading-relaxed italic", isDark ? "text-slate-400" : "text-sky-900")}>
             <span className="text-orange-500 font-extrabold">Predictive Pattern Identified:</span> ChronoClaw identifies an recurring interference spike at 9:00 PM. This correlates strongly with historical behavioral lapses. Neural Shield protocols will be suggested 10 minutes prior to this interference window.
           </p>
        </div>
      </div>
    </div>
  );
}

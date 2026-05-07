import React, { useState, useEffect } from "react";
import { motion, AnimatePresence } from "motion/react";
import { Bell, Calendar, Clock, Plus, Trash2 } from "lucide-react";
import { api } from "../services/api";
import { cn } from "../lib/utils";

export default function EventsList({ isDark }: { isDark?: boolean }) {
  const [events, setEvents] = useState<any[]>([]);
  const [name, setName] = useState("");
  const [date, setDate] = useState("");

  useEffect(() => {
    api.getEvents().then(setEvents);
  }, []);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name || !date) return;
    const added = await api.addEvent(name, date, "exam");
    setEvents([...events, added]);
    setName("");
    setDate("");
  };

  return (
    <div className={cn(
      "p-8 rounded-[40px] border h-full bubbly-shadow transition-all duration-700",
      isDark ? "bg-white/5 border-white/5" : "bg-white/80 backdrop-blur-xl border-white/40"
    )}>
      <h3 className="text-xl font-display font-extrabold mb-8 flex items-center space-x-3">
        <Bell size={24} className="text-pink-500" />
        <span>Floral Timeline 📅</span>
      </h3>

      <form onSubmit={handleAdd} className="space-y-4 mb-8">
        <div className="flex flex-col gap-4">
          <input 
            type="text" 
            placeholder="Occasion (e.g. Blossom Festival)"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className={cn(
              "w-full rounded-[22px] px-6 py-4 text-sm focus:outline-none transition-all bubbly-shadow border",
              isDark ? "bg-white/5 border-white/5 focus:bg-white/10" : "bg-floral-cream border-pink-100 focus:bg-white"
            )}
          />
          <div className="flex gap-4">
            <input 
              type="date" 
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className={cn(
                "flex-1 rounded-[22px] px-6 py-4 text-xs focus:outline-none border bubbly-shadow",
                isDark ? "bg-white/5 border-white/5" : "bg-white border-pink-100"
              )}
            />
            <button className="bg-pink-500 text-white p-4 rounded-[22px] bubbly-shadow hover:bg-pink-600 transition-all bubbly-hover">
              <Plus size={24} />
            </button>
          </div>
        </div>
      </form>

      <div className="space-y-4 max-h-[300px] overflow-y-auto pr-2 custom-scrollbar">
        {events.map((event) => {
          const daysLeft = Math.ceil((new Date(event.date).getTime() - new Date().getTime()) / (1000 * 3600 * 24));
          return (
            <motion.div 
              key={event.id} 
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              className={cn(
                "p-5 rounded-[28px] flex items-center justify-between border bubbly-shadow bubbly-hover transition-all duration-300",
                isDark ? "bg-white/[0.02] border-white/5" : "bg-white border-slate-50"
              )}
            >
              <div className="flex items-center space-x-5">
                <div className={cn(
                  "w-12 h-12 rounded-[18px] flex items-center justify-center text-xl bubbly-shadow border",
                  daysLeft <= 1 ? "bg-pastel-rose border-pink-200" : "bg-floral-lavender border-purple-200"
                )}>
                  {daysLeft <= 1 ? "⚠️" : "🌸"}
                </div>
                <div>
                  <h4 className={cn("text-base font-extrabold tracking-tight", isDark ? "text-slate-200" : "text-slate-800")}>{event.name}</h4>
                  <div className="flex items-center gap-2">
                    <Clock size={10} className="opacity-30" />
                    <p className="text-[10px] font-black uppercase opacity-30 tracking-widest">{new Date(event.date).toLocaleDateString()}</p>
                  </div>
                </div>
              </div>
              <div className={cn(
                "px-5 py-2.5 rounded-[18px] text-[10px] font-black uppercase tracking-widest border transition-all duration-500 bubbly-shadow",
                daysLeft <= 1 ? "text-pink-500 border-pink-500/20 bg-pink-500/5 pulse" : "text-purple-500 border-purple-500/20 bg-purple-500/5"
              )}>
                {daysLeft} Days
              </div>
            </motion.div>
          );
        })}
      </div>
    </div>
  );
}

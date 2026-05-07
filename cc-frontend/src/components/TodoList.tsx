import React, { useState, useEffect } from "react";
import { motion, AnimatePresence } from "motion/react";
import { Plus, CheckCircle2, Circle, Clock, Tag, ChevronRight } from "lucide-react";
import { api, Todo } from "../services/api";
import { cn } from "../lib/utils";

export default function TodoList({ isDark }: { isDark?: boolean }) {
  const [todos, setTodos] = useState<Todo[]>([]);
  const [newTodo, setNewTodo] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchTodos();
  }, []);

  const fetchTodos = async () => {
    try {
      const data = await api.getTodos();
      setTodos(data);
    } finally {
      setLoading(false);
    }
  };

  const handleAddTodo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTodo.trim()) return;
    const added = await api.addTodo(newTodo, 2);
    setTodos(prev => [added, ...prev]);
    setNewTodo("");
  };

  const toggleTodo = async (id: number) => {
    await api.completeTodo(id);
    setTodos(prev => prev.map(t => t.id === id ? { ...t, completed: true } : t));
  };

  return (
    <div className={cn(
      "p-8 rounded-[40px] border h-full bubbly-shadow transition-all duration-700 overflow-hidden flex flex-col",
      isDark ? "bg-slate-card border-white/5 shadow-xl" : "bg-sky-50/50 backdrop-blur-xl border-sky-100"
    )}>
      <div className="flex items-center justify-between mb-8">
        <h3 className="text-xl font-display font-extrabold flex items-center gap-2">Protocol Queue ⚡</h3>
        <span className={cn("text-[10px] font-extrabold uppercase px-3 py-1 rounded-full", isDark ? "bg-orange-500/20 text-orange-400" : "bg-sky-500/10 text-sky-600")}>
          {todos.filter(t => !t.completed).length} Pending
        </span>
      </div>

      <form onSubmit={handleAddTodo} className="relative mb-8 group">
        <input 
          type="text" 
          value={newTodo}
          onChange={(e) => setNewTodo(e.target.value)}
          placeholder="Inject new sequence... ⚙️" 
          className={cn(
            "w-full rounded-[25px] py-5 px-6 pr-16 focus:outline-none transition-all bubbly-shadow border font-sans",
            isDark ? "bg-slate-main border-white/5 focus:border-orange-500/50" : "bg-white border-sky-100 focus:border-sky-400"
          )}
        />
        <button type="submit" className="absolute right-3 top-1/2 -translate-y-1/2 w-10 h-10 bg-orange-500 text-white rounded-full flex items-center justify-center bubbly-shadow bubbly-hover">
          <Plus size={20} />
        </button>
      </form>

      <div className="flex-1 space-y-4 overflow-y-auto max-h-[450px] pr-2 custom-scrollbar">
        <AnimatePresence initial={false}>
          {todos.map((todo, i) => (
            <motion.div
              key={todo.id}
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, scale: 0.9 }}
              transition={{ delay: i * 0.05, type: "spring", stiffness: 200, damping: 20 }}
              className={cn(
                "group flex items-center justify-between p-6 rounded-[32px] border transition-all duration-700 bubbly-hover bubbly-shadow",
                todo.completed 
                  ? "bg-transparent border-transparent opacity-40 grayscale" 
                  : (isDark ? "bg-slate-main/40 border-white/5" : "bg-white border-sky-50 shadow-sm shadow-sky-500/5")
              )}
            >
              <div className="flex items-center space-x-6">
                <button 
                  onClick={() => !todo.completed && toggleTodo(todo.id)}
                  className={cn(
                    "w-10 h-10 rounded-[16px] flex items-center justify-center border-2 transition-all duration-500",
                    todo.completed 
                      ? "bg-orange-500 border-orange-500 text-white shadow-[0_0_15px_rgba(249,115,22,0.3)]" 
                      : (isDark ? "border-white/10 text-white/20 hover:border-orange-500 hover:text-orange-500" : "border-sky-100 bg-sky-50 text-sky-300 hover:border-sky-500 hover:text-sky-500")
                  )}
                >
                  <CheckCircle2 size={20} className={cn("transition-transform", todo.completed ? "scale-100" : "scale-0")} />
                </button>
                <div className="space-y-1">
                  <h4 className={cn(
                    "text-base font-extrabold transition-all tracking-tight",
                    todo.completed ? "line-through opacity-50" : (isDark ? "text-slate-100" : "text-sky-900")
                  )}>
                    {todo.title}
                  </h4>
                  <div className="flex items-center space-x-4">
                    <span className={cn(
                      "text-[9px] font-black px-3 py-1 rounded-full uppercase tracking-widest",
                      isDark ? "bg-white/5 text-slate-400" : "bg-sky-500/10 text-sky-600"
                    )}>
                      Protocol
                    </span>
                    <span className={cn(
                      "text-[9px] font-black uppercase tracking-widest opacity-30",
                      todo.priority === 1 ? "text-orange-500 opacity-100" : ""
                    )}>
                      {todo.priority === 1 ? "Priority High" : "Standard Module"}
                    </span>
                  </div>
                </div>
              </div>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </div>
  );
}

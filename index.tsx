import React, { useState, useEffect, useCallback, useRef } from 'react';
import { createRoot } from 'react-dom/client';
import { GoogleGenAI, Type } from "@google/genai";

// --- Types ---
interface Task {
  id: string;
  title: string;
  completed: boolean;
  subTasks: SubTask[];
  createdAt: number;
}

interface SubTask {
  id: string;
  text: string;
  completed: boolean;
}

// --- Icons (SVG Components) ---
const IconSparkles = () => (
  <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m12 3-1.912 5.813a2 2 0 0 1-1.275 1.275L3 12l5.813 1.912a2 2 0 0 1 1.275 1.275L12 21l1.912-5.813a2 2 0 0 1 1.275-1.275L21 12l-5.813-1.912a2 2 0 0 1-1.275-1.275L12 3Z"/><path d="M5 3v4"/><path d="M19 17v4"/><path d="M3 5h4"/><path d="M17 19h4"/></svg>
);

const IconCheck = () => (
  <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
);

const IconTrash = () => (
  <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/><line x1="10" x2="10" y1="11" y2="17"/><line x1="14" x2="14" y1="11" y2="17"/></svg>
);

// --- App Component ---
const App = () => {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [inputValue, setInputValue] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Load from localStorage on mount
  useEffect(() => {
    const saved = localStorage.getItem('catalyst_tasks');
    if (saved) {
      try {
        setTasks(JSON.parse(saved));
      } catch (e) {
        console.error("Failed to parse saved tasks", e);
      }
    }
  }, []);

  // Save to localStorage whenever tasks change
  useEffect(() => {
    localStorage.setItem('catalyst_tasks', JSON.stringify(tasks));
  }, [tasks]);

  const generateActionPlan = async (mainTask: string) => {
    setIsLoading(true);
    setError(null);
    try {
      const ai = new GoogleGenAI({ apiKey: process.env.API_KEY! });
      const response = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: `Break down this task into exactly 5 logical, high-impact actionable sub-steps for someone to "finish what they were doing": "${mainTask}"`,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              subTasks: {
                type: Type.ARRAY,
                items: {
                  type: Type.STRING
                }
              }
            },
            required: ["subTasks"]
          }
        }
      });

      const data = JSON.parse(response.text);
      const newSubTasks: SubTask[] = data.subTasks.map((text: string) => ({
        id: Math.random().toString(36).substring(7),
        text,
        completed: false
      }));

      const newTask: Task = {
        id: Date.now().toString(),
        title: mainTask,
        completed: false,
        subTasks: newSubTasks,
        createdAt: Date.now()
      };

      setTasks(prev => [newTask, ...prev]);
      setInputValue('');
    } catch (err) {
      setError("The AI is recharging. Please try again in a moment.");
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  };

  const handleAddTask = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputValue.trim()) return;
    generateActionPlan(inputValue.trim());
  };

  const toggleSubTask = (taskId: string, subTaskId: string) => {
    setTasks(prev => prev.map(task => {
      if (task.id === taskId) {
        const updatedSubTasks = task.subTasks.map(st => 
          st.id === subTaskId ? { ...st, completed: !st.completed } : st
        );
        const allCompleted = updatedSubTasks.every(st => st.completed);
        return { ...task, subTasks: updatedSubTasks, completed: allCompleted };
      }
      return task;
    }));
  };

  const deleteTask = (taskId: string) => {
    setTasks(prev => prev.filter(t => t.id !== taskId));
  };

  return (
    <div className="max-w-4xl mx-auto px-4 py-12">
      {/* Header */}
      <header className="mb-12 text-center fade-in">
        <div className="inline-flex items-center justify-center p-3 mb-4 rounded-2xl bg-indigo-500/20 text-indigo-400 glow-violet">
          <IconSparkles />
        </div>
        <h1 className="text-4xl font-bold tracking-tight mb-2 bg-gradient-to-r from-white to-indigo-300 bg-clip-text text-transparent">
          Task Catalyst
        </h1>
        <p className="text-slate-400 text-lg">Finish what you started with AI-powered clarity.</p>
      </header>

      {/* Main Input */}
      <section className="mb-12 fade-in" style={{ animationDelay: '0.1s' }}>
        <form onSubmit={handleAddTask} className="relative group">
          <input
            type="text"
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            disabled={isLoading}
            placeholder="What were you doing? (e.g. Building a React app)"
            className="w-full px-6 py-5 rounded-2xl glass focus:outline-none focus:ring-2 focus:ring-indigo-500/50 text-lg transition-all pr-32 placeholder:text-slate-500"
          />
          <button
            type="submit"
            disabled={isLoading || !inputValue.trim()}
            className={`absolute right-3 top-3 bottom-3 px-6 rounded-xl font-semibold transition-all flex items-center gap-2 
              ${isLoading ? 'bg-slate-700 text-slate-400 cursor-not-allowed' : 'bg-indigo-600 hover:bg-indigo-500 text-white shadow-lg active:scale-95 group-hover:glow-violet'}`}
          >
            {isLoading ? (
              <span className="flex items-center gap-2">
                <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                Planning...
              </span>
            ) : (
              'Catalyze'
            )}
          </button>
        </form>
        {error && <p className="mt-3 text-red-400 text-sm flex items-center gap-2 px-2"><span className="w-1 h-1 bg-red-400 rounded-full"></span> {error}</p>}
      </section>

      {/* Tasks List */}
      <div className="space-y-6">
        {tasks.length === 0 && !isLoading && (
          <div className="text-center py-20 glass rounded-3xl opacity-50 border-dashed border-2">
            <p className="text-slate-500">No active goals. Start by typing something above.</p>
          </div>
        )}

        {tasks.map((task, idx) => (
          <div 
            key={task.id} 
            className="glass rounded-3xl p-6 fade-in shadow-xl hover:border-white/20 transition-colors"
            style={{ animationDelay: `${0.1 + (idx * 0.1)}s` }}
          >
            <div className="flex justify-between items-start mb-6">
              <div>
                <h3 className={`text-xl font-bold mb-1 ${task.completed ? 'text-slate-500 line-through' : 'text-indigo-100'}`}>
                  {task.title}
                </h3>
                <span className="text-xs font-medium uppercase tracking-wider text-slate-500">
                  {new Date(task.createdAt).toLocaleDateString()} • {task.subTasks.filter(st => st.completed).length}/{task.subTasks.length} Done
                </span>
              </div>
              <button 
                onClick={() => deleteTask(task.id)}
                className="p-2 text-slate-500 hover:text-red-400 hover:bg-red-400/10 rounded-lg transition-all"
                title="Delete Strategy"
              >
                <IconTrash />
              </button>
            </div>

            <div className="space-y-3">
              {task.subTasks.map((subTask) => (
                <div 
                  key={subTask.id}
                  onClick={() => toggleSubTask(task.id, subTask.id)}
                  className={`group flex items-center gap-4 p-4 rounded-xl cursor-pointer border transition-all
                    ${subTask.completed 
                      ? 'bg-emerald-500/5 border-emerald-500/10' 
                      : 'bg-white/5 border-white/5 hover:bg-white/10'}`}
                >
                  <div className={`flex-shrink-0 w-6 h-6 rounded-lg flex items-center justify-center transition-all border-2
                    ${subTask.completed 
                      ? 'bg-emerald-500 border-emerald-500 text-white' 
                      : 'border-slate-600 text-transparent group-hover:border-indigo-400'}`}
                  >
                    {subTask.completed && <IconCheck />}
                  </div>
                  <span className={`flex-1 transition-all ${subTask.completed ? 'text-slate-500 line-through font-normal' : 'text-slate-200 font-medium'}`}>
                    {subTask.text}
                  </span>
                </div>
              ))}
            </div>

            {task.completed && (
              <div className="mt-6 pt-6 border-t border-white/5 flex items-center justify-center gap-2 text-emerald-400 font-semibold animate-bounce">
                <IconSparkles />
                <span>Goal Accomplished!</span>
              </div>
            )}
          </div>
        ))}
      </div>

      <footer className="mt-20 py-8 border-t border-white/5 text-center text-slate-600 text-xs">
        Nexus Flow v1.0 • Built with Gemini 3 Pro • Privacy Optimized
      </footer>
    </div>
  );
};

// --- Mount Logic ---
const root = createRoot(document.getElementById('root')!);
root.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
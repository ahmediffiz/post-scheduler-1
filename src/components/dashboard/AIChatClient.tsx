"use client";

import { useState, useRef, useEffect } from "react";
import {
  Send,
  Sparkles,
  Loader2,
  Copy,
  Check,
  Lightbulb,
  Hash,
  Clock,
  Wand2,
  MessageSquare,
  AlertCircle,
} from "lucide-react";

interface Message {
  role: "user" | "assistant";
  content: string;
}

const quickActions = [
  { label: "Write a Twitter post about...", prompt: "Write an engaging Twitter post about ", icon: "𝕏" },
  { label: "Generate LinkedIn thought leadership", prompt: "Write a thought-leadership LinkedIn post about ", icon: "💼" },
  { label: "Create an Instagram caption", prompt: "Write a catchy Instagram caption for ", icon: "📸" },
  { label: "Give me 5 content ideas for...", prompt: "Give me 5 content ideas for the topic: ", icon: "💡" },
  { label: "Write a thread about...", prompt: "Write a Twitter/X thread (5 tweets) about ", icon: "🧵" },
  { label: "Create a product launch post", prompt: "Write an exciting product launch announcement for ", icon: "🚀" },
];

export default function AIChatClient() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState<number | null>(null);
  const [aiConfigured, setAiConfigured] = useState<boolean | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  useEffect(() => {
    fetch("/api/ai/status")
      .then((r) => r.json())
      .then((d) => setAiConfigured(!!d.configured))
      .catch(() => setAiConfigured(true));
  }, []);

  const sendMessage = async (text?: string) => {
    const msg = text || input.trim();
    if (!msg || loading) return;

    const userMsg: Message = { role: "user", content: msg };
    const newMessages = [...messages, userMsg];
    setMessages(newMessages);
    setInput("");
    setLoading(true);

    try {
      const res = await fetch("/api/ai/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: newMessages }),
      });

      const data = await res.json();

      if (!res.ok) {
        setMessages([...newMessages, { role: "assistant", content: `⚠️ ${data.error || "Something went wrong"}` }]);
      } else {
        setMessages([...newMessages, { role: "assistant", content: data.reply }]);
      }
    } catch {
      setMessages([...newMessages, { role: "assistant", content: "⚠️ Failed to connect. Please try again." }]);
    } finally {
      setLoading(false);
    }
  };

  const copyText = (text: string, idx: number) => {
    navigator.clipboard.writeText(text);
    setCopied(idx);
    setTimeout(() => setCopied(null), 2000);
  };

  return (
    <div className="flex h-[calc(100vh-7rem)] flex-col">
      {/* Header */}
      <div className="mb-4 flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-primary-500/30 to-purple-500/30">
          <Sparkles className="h-5 w-5 text-primary-400" />
        </div>
        <div>
          <h1 className="text-xl font-bold text-white">AI Assistant</h1>
          <p className="text-xs text-slate-500">Your social media copilot — powered by Gemini</p>
        </div>
      </div>

      {aiConfigured === false && (
        <div className="mb-4 flex items-center gap-2 rounded-xl border border-amber-500/20 bg-amber-500/5 px-4 py-3 text-sm text-amber-400">
          <AlertCircle className="h-4 w-4 shrink-0" />
          Set GEMINI_API_KEY in your environment to enable AI features.
        </div>
      )}

      {/* Chat area */}
      <div className="flex-1 overflow-y-auto rounded-2xl border border-white/[0.06] bg-surface-light/50 p-4">
        {messages.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center text-center">
            <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-primary-500/20 to-purple-500/20 mb-4">
              <Sparkles className="h-8 w-8 text-primary-400" />
            </div>
            <h2 className="text-lg font-semibold text-white">How can I help you today?</h2>
            <p className="mt-1 max-w-md text-sm text-slate-500">
              I can write posts, suggest hashtags, generate content ideas, and help with your social media strategy.
            </p>

            {/* Quick actions */}
            <div className="mt-8 grid w-full max-w-lg grid-cols-1 gap-2 sm:grid-cols-2">
              {quickActions.map((action) => (
                <button
                  key={action.label}
                  onClick={() => sendMessage(action.prompt)}
                  disabled={aiConfigured === false}
                  className="flex items-center gap-2.5 rounded-xl border border-white/[0.06] bg-white/[0.02] px-4 py-3 text-left text-sm text-slate-400 transition-all hover:border-primary-500/20 hover:bg-primary-500/5 hover:text-slate-300 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <span className="text-base">{action.icon}</span>
                  <span className="line-clamp-1">{action.label}</span>
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            {messages.map((msg, idx) => (
              <div
                key={idx}
                className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}
              >
                <div
                  className={`group relative max-w-[85%] rounded-2xl px-4 py-3 ${
                    msg.role === "user"
                      ? "bg-primary-600 text-white"
                      : "border border-white/[0.06] bg-white/[0.03] text-slate-300"
                  }`}
                >
                  {msg.role === "assistant" && (
                    <div className="mb-1.5 flex items-center gap-1.5">
                      <Sparkles className="h-3 w-3 text-primary-400" />
                      <span className="text-[10px] font-medium text-primary-400">Scheduliz AI</span>
                    </div>
                  )}
                  <p className="whitespace-pre-wrap text-sm leading-relaxed">{msg.content}</p>

                  {msg.role === "assistant" && (
                    <button
                      onClick={() => copyText(msg.content, idx)}
                      className="absolute -right-2 -top-2 flex h-7 w-7 items-center justify-center rounded-full border border-white/[0.08] bg-surface-card text-slate-500 opacity-0 transition-all hover:text-white group-hover:opacity-100"
                      title="Copy"
                    >
                      {copied === idx ? <Check className="h-3 w-3 text-accent-400" /> : <Copy className="h-3 w-3" />}
                    </button>
                  )}
                </div>
              </div>
            ))}

            {loading && (
              <div className="flex justify-start">
                <div className="flex items-center gap-2 rounded-2xl border border-white/[0.06] bg-white/[0.03] px-4 py-3">
                  <Loader2 className="h-4 w-4 animate-spin text-primary-400" />
                  <span className="text-sm text-slate-500">Thinking...</span>
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>
        )}
      </div>

      {/* AI tools bar */}
      <div className="mt-3 flex flex-wrap gap-2">
        {[
          { label: "Content Ideas", icon: Lightbulb, action: "Give me 5 viral content ideas for social media marketing" },
          { label: "Hashtag Help", icon: Hash, action: "Suggest 10 trending hashtags for social media marketing" },
          { label: "Best Times", icon: Clock, action: "What are the best times to post on Twitter and LinkedIn?" },
          { label: "Improve Writing", icon: Wand2, action: "Help me improve my social media writing style" },
        ].map((tool) => (
          <button
            key={tool.label}
            onClick={() => sendMessage(tool.action)}
            disabled={loading || aiConfigured === false}
            className="flex items-center gap-1.5 rounded-lg border border-white/[0.06] bg-white/[0.02] px-3 py-1.5 text-[11px] text-slate-500 transition-all hover:border-primary-500/20 hover:text-slate-300 disabled:opacity-50"
          >
            <tool.icon className="h-3 w-3" />
            {tool.label}
          </button>
        ))}
      </div>

      {/* Input */}
      <div className="mt-3 flex gap-2">
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && !e.shiftKey && sendMessage()}
          placeholder={aiConfigured === false ? "AI features are disabled — set GEMINI_API_KEY" : "Ask me to write a post, suggest hashtags, generate ideas..."}
          disabled={loading || aiConfigured === false}
          className="flex-1 rounded-xl border border-white/[0.08] bg-white/[0.03] px-4 py-3 text-sm text-white outline-none placeholder:text-slate-600 focus:border-primary-500/40 focus:ring-1 focus:ring-primary-500/20 disabled:opacity-60"
        />
        <button
          onClick={() => sendMessage()}
          disabled={loading || !input.trim() || aiConfigured === false}
          className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary-600 text-white shadow-lg shadow-primary-600/25 transition-all hover:bg-primary-500 disabled:opacity-40"
        >
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
        </button>
      </div>
    </div>
  );
}

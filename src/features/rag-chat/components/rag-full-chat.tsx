"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  Bot,
  BrainCircuit,
  HelpCircle,
  RefreshCw,
  Send,
  Sparkles,
  Trash2,
  Scale,
  ShieldCheck,
  BookOpen,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useRAGChat } from "../use-rag-chat";
import { FormattedMarkdown } from "./formatted-markdown";
import { LegalSourceCard } from "./legal-source-card";
import { QuestionDetailCard } from "./question-detail-card";

const QUICK_TOPICS = [
  {
    title: "Nồng độ cồn & Mức phạt 2024",
    query: "Nồng độ cồn khi lái xe ô tô bị xử phạt thế nào theo luật mới nhất?",
    contextType: "GENERAL" as const,
  },
  {
    title: "Quy tắc nhường đường nơi giao nhau",
    query: "Giải thích quy tắc nhường đường tại nơi đường giao nhau và vòng xuyến",
    contextType: "THEORY_SKILL" as const,
    refId: "RULE_RIGHT_OF_WAY",
  },
  {
    title: "Giải thích câu hỏi #15 (Đỗ xe)",
    query: "Tại sao câu hỏi này đáp án đúng lại là phương án B?",
    contextType: "THEORY_QUESTION" as const,
    refId: "15",
  },
  {
    title: "Hành vi bị nghiêm cấm & Điểm liệt",
    query: "Các hành vi nào là câu hỏi điểm liệt tuyệt đối không được sai?",
    contextType: "THEORY_SKILL" as const,
    refId: "RULE_PROHIBITED",
  },
];

export function RAGFullChat() {
  const [inputText, setInputText] = useState("");
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const {
    messages,
    isLoading,
    contextType,
    contextRefId,
    setContextType,
    setContextRefId,
    sendMessage,
    clearChat,
    quota,
  } = useRAGChat();

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isLoading]);

  const handleSend = () => {
    if (!inputText.trim() || isLoading) return;
    sendMessage(inputText);
    setInputText("");
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  return (
    <div className="w-full max-w-[1480px] mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 h-[calc(100vh-180px)] min-h-[640px]">
        {/* Cột trái: Sidebar chủ đề & Hạn ngạch (4 cột) */}
        <div className="lg:col-span-4 flex flex-col gap-5 h-full">
          {/* Card Thông tin Trợ lý & Hạn ngạch */}
          <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-xs space-y-4">
            <div className="flex items-center gap-3">
              <div className="size-12 rounded-2xl bg-linear-to-tr from-blue-600 to-indigo-600 text-white flex items-center justify-center shadow-md">
                <Bot className="size-6" />
              </div>
              <div>
                <h2 className="text-lg font-bold text-slate-900">Giảng viên AI DTS</h2>
                <div className="flex items-center gap-2 text-xs text-slate-500">
                  <span className="size-2 rounded-full bg-emerald-500" />
                  <span>Google Gemini 2.5 Flash Lite</span>
                </div>
              </div>
            </div>

            <p className="text-xs text-slate-600 leading-relaxed">
              Trợ lý được nạp tri thức <strong>Luật TTATGTĐB 2024 (Luật số 36/2024/QH15)</strong>, Nghị định 100 và bộ 600 câu hỏi chuẩn.
            </p>

            <div className="p-3.5 rounded-2xl bg-blue-50/70 border border-blue-100 flex items-center justify-between">
              <div>
                <span className="text-[11px] font-medium text-slate-500">Hạn ngạch câu hỏi hôm nay</span>
                <div className="text-lg font-extrabold text-blue-900">
                  {quota?.remainingDailyQueries ?? 30} <span className="text-xs font-normal text-slate-500">/ 30 lượt</span>
                </div>
              </div>
              <Badge className="bg-blue-600 text-white hover:bg-blue-600 text-[10px]">
                Miễn phí
              </Badge>
            </div>
          </div>

          {/* Card Chủ đề hỏi nhanh */}
          <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-xs flex-1 overflow-y-auto space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">
              Chủ đề hỏi nhanh
            </h3>
            <div className="space-y-2">
              {QUICK_TOPICS.map((topic, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => {
                    setContextType(topic.contextType);
                    if (topic.refId) setContextRefId(topic.refId);
                    sendMessage(topic.query, {
                      contextType: topic.contextType,
                      contextRefId: topic.refId,
                    });
                  }}
                  className="w-full text-left p-3 rounded-2xl border border-slate-100 bg-slate-50/70 hover:bg-blue-50/80 hover:border-blue-200 transition-all text-xs group"
                >
                  <div className="font-semibold text-slate-800 group-hover:text-blue-700 flex items-center gap-1.5">
                    <Sparkles className="size-3 text-blue-500 shrink-0" />
                    <span>{topic.title}</span>
                  </div>
                  <p className="text-[11px] text-slate-500 mt-1 line-clamp-2">
                    &ldquo;{topic.query}&rdquo;
                  </p>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Cột phải: Khung Chat chính (8 cột) */}
        <div className="lg:col-span-8 bg-white rounded-3xl border border-slate-200 shadow-xs flex flex-col h-full overflow-hidden">
          {/* Header Chat */}
          <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between shrink-0 bg-slate-50/50">
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-slate-500">Ngữ cảnh:</span>
              <div className="inline-flex rounded-lg bg-slate-200/70 p-0.5 text-xs font-medium">
                {(
                  [
                    { type: "GENERAL", label: "Hỏi đáp luật tự do" },
                    { type: "THEORY_QUESTION", label: "Tra cứu câu hỏi (#)" },
                    { type: "THEORY_SKILL", label: "Theo kỹ năng" },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.type}
                    type="button"
                    onClick={() => {
                      setContextType(tab.type);
                      if (tab.type === "GENERAL") setContextRefId("");
                    }}
                    className={`px-3 py-1 rounded-md text-xs transition-colors ${
                      contextType === tab.type
                        ? "bg-white text-blue-700 font-bold shadow-xs"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              {contextType === "THEORY_QUESTION" && (
                <input
                  type="number"
                  placeholder="Mã câu (vd: 15)"
                  value={contextRefId}
                  onChange={(e) => setContextRefId(e.target.value)}
                  className="w-28 px-2.5 py-1 rounded-lg border border-slate-300 text-xs bg-white focus:outline-blue-500"
                />
              )}
            </div>

            <Button
              variant="ghost"
              size="sm"
              onClick={clearChat}
              className="text-xs text-slate-500 hover:text-slate-800"
            >
              <Trash2 className="size-3.5 mr-1" /> Làm mới đoạn chat
            </Button>
          </div>

          {/* Vùng tin nhắn */}
          <div className="flex-1 overflow-y-auto p-6 space-y-5 bg-[#fbfcfe]">
            {messages.map((msg) => {
              const isUser = msg.role === "user";

              return (
                <div
                  key={msg.id}
                  className={`flex flex-col ${isUser ? "items-end" : "items-start"}`}
                >
                  <div
                    className={`max-w-[85%] rounded-3xl p-4.5 text-sm shadow-xs ${
                      isUser
                        ? "bg-[#f1f5f9] border border-[#e2e8f0] text-slate-800 font-medium rounded-tr-xs shadow-2xs"
                        : "bg-white border border-slate-200 text-slate-800 rounded-tl-xs"
                    }`}
                  >
                    {isUser ? (
                      <p className="whitespace-pre-wrap leading-relaxed text-slate-800 text-sm">
                        {msg.content}
                      </p>
                    ) : (
                      <>
                        {msg.questionDetail && (
                          <QuestionDetailCard detail={msg.questionDetail} />
                        )}

                        <FormattedMarkdown content={msg.content} />

                        {msg.sources && msg.sources.length > 0 && (
                          <LegalSourceCard sources={msg.sources} />
                        )}
                      </>
                    )}
                  </div>

                  {!isUser && msg.suggestedActions && msg.suggestedActions.length > 0 && (
                    <div className="mt-3 flex flex-wrap gap-2 max-w-[85%]">
                      {msg.suggestedActions.map((action, aIndex) => (
                        <button
                          key={aIndex}
                          type="button"
                          onClick={() => sendMessage(action)}
                          className="px-3 py-1.5 rounded-full bg-white border border-blue-200 text-blue-700 hover:bg-blue-50 text-xs font-medium shadow-2xs transition-colors flex items-center gap-1.5"
                        >
                          <Sparkles className="size-3 text-blue-500" />
                          <span>{action}</span>
                        </button>
                      ))}
                    </div>
                  )}

                  <span className="text-[11px] text-slate-400 mt-1 px-1">
                    {new Date(msg.timestamp).toLocaleTimeString([], {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </span>
                </div>
              );
            })}

            {isLoading && (
              <div className="flex items-center gap-2.5 text-xs text-slate-500 p-3 rounded-2xl bg-white border border-slate-200 w-fit shadow-xs">
                <RefreshCw className="size-4 animate-spin text-blue-600" />
                <span>Giảng viên AI đang tra cứu điều luật và soạn câu trả lời...</span>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          {/* Khung nhập tin nhắn */}
          <div className="p-4 bg-white border-t border-slate-200 shrink-0">
            <div className="flex items-end gap-3 bg-slate-50 border border-slate-300 rounded-2xl p-2 focus-within:border-blue-500 focus-within:ring-2 focus-within:ring-blue-100 transition-all">
              <textarea
                value={inputText}
                onChange={(e) => setInputText(e.target.value.slice(0, 500))}
                onKeyDown={handleKeyDown}
                placeholder="Nhập câu hỏi về luật giao thông, mức phạt, hoặc thắc mắc về câu hỏi..."
                rows={2}
                className="flex-1 bg-transparent border-none text-xs sm:text-sm px-2 py-1 focus:outline-hidden resize-none max-h-32 text-slate-900 placeholder:text-slate-400"
              />
              <Button
                type="button"
                onClick={handleSend}
                disabled={!inputText.trim() || isLoading}
                className="bg-blue-600 hover:bg-blue-700 text-white rounded-xl px-4 py-2 shrink-0 shadow-xs h-10 text-xs font-semibold"
              >
                <Send className="size-4 mr-1.5" /> Gửi
              </Button>
            </div>
            <div className="flex justify-between items-center text-[11px] text-slate-400 mt-1.5 px-2">
              <span>Nhấn Enter để gửi tin nhắn, Shift+Enter để xuống dòng</span>
              <span>{inputText.length}/500 ký tự</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

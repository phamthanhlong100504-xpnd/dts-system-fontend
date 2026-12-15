"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  Bot,
  Clock,
  History,
  MessageSquare,
  Plus,
  RefreshCw,
  Send,
  Sparkles,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { shouldShowQuestionDetail, useRAGChat } from "../use-rag-chat";
import { FormattedMarkdown } from "./formatted-markdown";
import { LegalSourceCard } from "./legal-source-card";
import { QuestionDetailCard } from "./question-detail-card";
import { AiLockedBanner } from "./ai-locked-banner";

export function RAGFullChat() {
  const [inputText, setInputText] = useState("");
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const {
    messages,
    isLoading,
    sendMessage,
    clearChat,
    quota,
    history,
    isHistoryLoading,
    selectedHistoryId,
    selectHistoryItem,
    deleteHistoryItem,
    clearAllHistory,
  } = useRAGChat();

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isLoading]);

  const handleNewQuestion = () => {
    clearChat();
    setTimeout(() => inputRef.current?.focus(), 0);
  };

  const handleSend = () => {
    if (!inputText.trim() || isLoading) return;
    sendMessage(inputText, { contextType: "GENERAL", contextRefId: "" });
    setInputText("");
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const formatTimestamp = (iso: string) => {
    try {
      return new Date(iso).toLocaleString("vi-VN", {
        day: "2-digit",
        month: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
      });
    } catch {
      return "";
    }
  };

  return (
    <div className="w-full max-w-[1480px] mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 h-[calc(100vh-180px)] min-h-[640px]">
        {/* Cột trái: Thông tin Trợ lý & Lịch sử hỏi đáp (4 cột) */}
        <div className="lg:col-span-4 flex flex-col gap-5 h-full min-h-0">
          {/* Card Thông tin Trợ lý & Hạn ngạch */}
          <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-xs space-y-4 shrink-0">
            <div className="flex items-center gap-3">
              <div className="size-12 rounded-2xl bg-linear-to-tr from-blue-600 to-indigo-600 text-white flex items-center justify-center shadow-md">
                <Bot className="size-6" />
              </div>
              <div>
                <h2 className="text-lg font-bold text-slate-900">Giảng viên AI DTS</h2>
                <div className="flex items-center gap-2 text-xs text-slate-500">
                  <span className="size-2 rounded-full bg-emerald-500" />
                  <span>Trợ lý Hỏi đáp Pháp luật Giao thông</span>
                </div>
              </div>
            </div>

            <p className="text-xs text-slate-600 leading-relaxed">
              Trợ lý được nạp tri thức <strong>Luật TTATGTĐB 2024 (Luật số 36/2024/QH15)</strong> và <strong>Nghị định 100/2019/NĐ-CP</strong>.
            </p>

            <div className="p-3.5 rounded-2xl bg-blue-50/70 border border-blue-100 flex items-center justify-between">
              <div>
                <span className="text-[11px] font-medium text-slate-500">Hạn ngạch câu hỏi hôm nay</span>
                <div className="text-lg font-extrabold text-blue-900">
                  {quota?.remainingDailyQueries ?? 30}{" "}
                  <span className="text-xs font-normal text-slate-500">
                    / {quota?.maxDailyQueries ?? 30} lượt
                  </span>
                </div>
              </div>
              <Badge className="bg-blue-600 text-white hover:bg-blue-600 text-[10px]">
                Miễn phí
              </Badge>
            </div>
          </div>

          {/* Card Lịch sử hỏi đáp theo từng câu hỏi */}
          <div className="bg-white rounded-3xl border border-slate-200 p-5 shadow-xs flex-1 min-h-0 flex flex-col gap-3">
            <Button
              type="button"
              onClick={handleNewQuestion}
              className="w-full bg-blue-600 hover:bg-blue-700 text-white rounded-2xl h-10 text-xs font-semibold shadow-xs shrink-0 cursor-pointer"
            >
              <Plus className="size-4 mr-1.5" /> Tạo câu hỏi mới
            </Button>

            <div className="flex items-center justify-between shrink-0 pt-1">
              <div className="flex items-center gap-1.5">
                <History className="size-3.5 text-slate-400" />
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Lịch sử hỏi đáp ({history.length})
                </h3>
              </div>
              {history.length > 0 && (
                <button
                  type="button"
                  onClick={clearAllHistory}
                  className="text-[11px] text-slate-400 hover:text-red-600 transition-colors cursor-pointer"
                >
                  Xóa tất cả
                </button>
              )}
            </div>

            <div className="flex-1 overflow-y-auto space-y-2 pr-1">
              {isHistoryLoading ? (
                <div className="text-xs text-slate-400 py-6 text-center">
                  Đang tải lịch sử hỏi đáp...
                </div>
              ) : history.length === 0 ? (
                <div className="text-xs text-slate-400 py-8 px-3 text-center bg-slate-50/70 rounded-2xl border border-dashed border-slate-200">
                  Chưa có lịch sử câu hỏi nào. Hãy đặt câu hỏi đầu tiên ở khung bên phải!
                </div>
              ) : (
                history.map((item) => {
                  const isActive = selectedHistoryId === item.id;
                  return (
                    <div
                      key={item.id}
                      onClick={() => selectHistoryItem(item)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          selectHistoryItem(item);
                        }
                      }}
                      className={`w-full text-left p-3 rounded-2xl border transition-all text-xs group cursor-pointer flex items-start gap-2.5 ${
                        isActive
                          ? "bg-blue-50/90 border-blue-300 shadow-2xs"
                          : "border-slate-100 bg-slate-50/70 hover:bg-blue-50/60 hover:border-blue-200"
                      }`}
                    >
                      <MessageSquare
                        className={`size-3.5 mt-0.5 shrink-0 ${
                          isActive ? "text-blue-600" : "text-slate-400 group-hover:text-blue-500"
                        }`}
                      />
                      <div className="flex-1 min-w-0">
                        <p
                          className={`font-medium line-clamp-2 leading-snug ${
                            isActive ? "text-blue-900" : "text-slate-800 group-hover:text-blue-700"
                          }`}
                        >
                          {item.question}
                        </p>
                        <div className="flex items-center gap-2 mt-1.5 text-[10px] text-slate-400">
                          <span className="inline-flex items-center gap-1">
                            <Clock className="size-2.5" />
                            {formatTimestamp(item.createdAt)}
                          </span>
                          {item.contextType === "THEORY_QUESTION" && item.contextRefId && (
                            <span className="px-1.5 py-0.5 rounded bg-slate-200/70 text-slate-600 font-medium">
                              Câu #{item.contextRefId}
                            </span>
                          )}
                        </div>
                      </div>
                      <button
                        type="button"
                        aria-label="Xóa câu hỏi khỏi lịch sử"
                        onClick={(e) => {
                          e.stopPropagation();
                          deleteHistoryItem(item.id);
                        }}
                        className="p-1 rounded-lg text-slate-300 hover:text-red-600 hover:bg-red-50 opacity-70 group-hover:opacity-100 transition-all shrink-0 cursor-pointer"
                      >
                        <Trash2 className="size-3.5" />
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>

        {/* Cột phải: Khung Chat chính (8 cột) */}
        <div className="lg:col-span-8 bg-white rounded-3xl border border-slate-200 shadow-xs flex flex-col h-full overflow-hidden">
          {/* Header Chat */}
          <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between shrink-0 bg-slate-50/50">
            <div className="flex items-center gap-2">
              <span className="text-sm font-bold text-slate-800">
                {selectedHistoryId ? "Xem lại lịch sử hỏi đáp" : "Hỏi đáp pháp luật giao thông"}
              </span>
            </div>

            <Button
              variant="outline"
              size="sm"
              onClick={clearChat}
              className="text-xs text-slate-700 hover:text-blue-700 hover:border-blue-300"
            >
              <Plus className="size-3.5 mr-1" /> Câu hỏi mới
            </Button>
          </div>

          {/* Vùng tin nhắn */}
          <div className="flex-1 overflow-y-auto p-6 space-y-5 bg-[#fbfcfe]">
            {messages.map((msg, index) => {
              const isUser = msg.role === "user";
              const showQuestionCard = shouldShowQuestionDetail(messages, index);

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
                        {showQuestionCard && msg.questionDetail && (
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
                          onClick={() =>
                            sendMessage(action, { contextType: "GENERAL", contextRefId: "" })
                          }
                          className="px-3 py-1.5 rounded-full bg-white border border-blue-200 text-blue-700 hover:bg-blue-50 text-xs font-medium shadow-2xs transition-colors flex items-center gap-1.5 cursor-pointer"
                        >
                          <Sparkles className="size-3 text-blue-500" />
                          <span>{action}</span>
                        </button>
                      ))}
                    </div>
                  )}

                  <div className="flex items-center gap-2 mt-1 px-1">
                    <span className="text-[11px] text-slate-400">
                      {formatTimestamp(msg.timestamp)}
                    </span>
                    {!isUser && msg.provider && (
                      <span
                        title={msg.modelUsed ? `Model: ${msg.modelUsed}` : undefined}
                        className="text-[10px] font-medium px-1.5 py-0.5 rounded-md bg-slate-100 text-slate-500 border border-slate-200/80"
                      >
                        {msg.provider}
                        {msg.modelUsed ? ` · ${msg.modelUsed}` : ""}
                      </span>
                    )}
                  </div>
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
            <AiLockedBanner quota={quota} />
            <div className="flex items-end gap-3 bg-slate-50 border border-slate-300 rounded-2xl p-2 focus-within:border-blue-500 focus-within:ring-2 focus-within:ring-blue-100 transition-all">
              <textarea
                ref={inputRef}
                value={inputText}
                onChange={(e) => setInputText(e.target.value.slice(0, 500))}
                onKeyDown={handleKeyDown}
                disabled={Boolean(quota?.aiLocked)}
                placeholder={
                  quota?.aiLocked
                    ? "Tài khoản đang bị tạm khóa quyền sử dụng Trợ lý AI..."
                    : "Nhập câu hỏi về luật giao thông, mức xử phạt, quy tắc nhường đường..."
                }
                rows={2}
                className="flex-1 bg-transparent border-none text-xs sm:text-sm px-2 py-1 focus:outline-hidden resize-none max-h-32 text-slate-900 placeholder:text-slate-400 disabled:opacity-60"
              />
              <Button
                type="button"
                onClick={handleSend}
                disabled={!inputText.trim() || isLoading || Boolean(quota?.aiLocked)}
                className="bg-blue-600 hover:bg-blue-700 text-white rounded-xl px-4 py-2 shrink-0 shadow-xs h-10 text-xs font-semibold cursor-pointer"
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

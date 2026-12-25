"use client";

import Link from "next/link";
import React, { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import {
  Bot,
  HelpCircle,
  ImagePlus,
  Maximize2,
  RefreshCw,
  Send,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useAuthStore, isAuthenticatedSelector, useHasHydrated } from "@/stores/auth-store";
import { usesAdminHeaderChat } from "@/features/admin/foundation/admin-navigation";
import { prepareChatImageAttachment, type PreparedChatImage } from "../image-upload";
import { useRAGStore } from "../rag-store";
import { shouldShowQuestionDetail, useRAGChat } from "../use-rag-chat";
import { AiInstructorLauncher } from "./ai-instructor-launcher";
import { FormattedMarkdown } from "./formatted-markdown";
import { LegalSourceCard } from "./legal-source-card";
import { QuestionDetailCard } from "./question-detail-card";
import { AiLockedBanner } from "./ai-locked-banner";

export function RAGChatWidget() {
  const pathname = usePathname();
  const headerChat = usesAdminHeaderChat(pathname);
  const hasHydrated = useHasHydrated();
  const isAuthenticated = useAuthStore(isAuthenticatedSelector);
  const user = useAuthStore((state) => state.user);

  const isOpen = useRAGStore((state) => state.isOpen);
  const isPillHidden = useRAGStore((state) => state.isPillHidden);
  const setIsOpen = useRAGStore((state) => state.setIsOpen);
  const setPillHidden = useRAGStore((state) => state.setPillHidden);
  const autoPrompt = useRAGStore((state) => state.autoPrompt);

  const [inputText, setInputText] = useState("");
  const [attachedImage, setAttachedImage] = useState<PreparedChatImage | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const {
    messages,
    isLoading,
    contextType,
    contextRefId,
    selectedHistoryId,
    sendMessage,
    clearChat,
    quota,
  } = useRAGChat();

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    if (isOpen) {
      scrollToBottom();
    }
  }, [messages, isOpen, isLoading]);

  // Xử lý auto-prompt khi người dùng bấm "Hỏi Giảng viên AI" từ một câu hỏi cụ thể
  useEffect(() => {
    if (isOpen && autoPrompt) {
      const promptToSend = autoPrompt;
      const currentRefId = useRAGStore.getState().contextRefId;
      const currentType = useRAGStore.getState().contextType;
      const currentSelectedAnswer = useRAGStore.getState().selectedAnswer;
      useRAGStore.setState({ autoPrompt: null });
      sendMessage(promptToSend, {
        contextType: currentType,
        contextRefId: currentRefId,
        selectedAnswer: currentSelectedAnswer,
      });
    }
  }, [isOpen, autoPrompt, sendMessage]);

  useEffect(() => {
    if (headerChat && isOpen) closeButtonRef.current?.focus();
  }, [headerChat, isOpen]);

  // Chưa đăng nhập hoặc đã logout -> ẩn hoàn toàn chatbot
  if (!hasHydrated || !isAuthenticated || !user) {
    return null;
  }

  // Ẩn chatbot trên các trang xác thực hoặc khi đang ở trang toàn màn hình Trợ lý AI
  if (
    pathname?.startsWith("/login") ||
    pathname?.startsWith("/register") ||
    pathname?.startsWith("/forgot-password") ||
    pathname?.startsWith("/reset-password") ||
    pathname?.startsWith("/verify-email") ||
    pathname?.startsWith("/ai-assistant") ||
    pathname?.startsWith("/practice/exam/")
  ) {
    return null;
  }

  const closeChat = () => {
    setIsOpen(false);
    if (headerChat) document.getElementById("admin-header-chat-toggle")?.focus();
  };

  const activeQuestionDetail = [...messages]
    .reverse()
    .find(
      (m) =>
        m.questionDetail &&
        (!contextRefId || String(m.questionDetail.questionId) === contextRefId)
    )?.questionDetail;
  const activeQuestionDisplayId =
    activeQuestionDetail?.sourceQuestionId ||
    activeQuestionDetail?.questionId ||
    contextRefId ||
    "...";
  const expandHref = selectedHistoryId
    ? `/ai-assistant?historyId=${encodeURIComponent(selectedHistoryId)}`
    : "/ai-assistant";

  const handleAttachFile = async (file: File | undefined) => {
    if (!file) return;
    try {
      const prepared = await prepareChatImageAttachment(file);
      setAttachedImage(prepared);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Không thể xử lý hình ảnh.");
    }
  };

  const handlePaste = async (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    const imageItem = Array.from(e.clipboardData?.items ?? []).find((item) => item.type.startsWith("image/"));
    if (imageItem) {
      const file = imageItem.getAsFile();
      if (file) {
        e.preventDefault();
        await handleAttachFile(file);
      }
    }
  };

  const handleSend = () => {
    if ((!inputText.trim() && !attachedImage) || isLoading) return;
    sendMessage(
      inputText,
      attachedImage
        ? {
            imageBase64: attachedImage.base64,
            imageMimeType: attachedImage.mimeType,
            imageDataUrl: attachedImage.previewUrl,
          }
        : undefined
    );
    setInputText("");
    setAttachedImage(null);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  return (
    <>
      {/* 1. Nút Floating Action Button mở Chat (Góc dưới phải - chỉ hiện ở trang học viên nếu chưa ẩn) */}
      {!isOpen && !headerChat && !isPillHidden && (
        <AiInstructorLauncher
          onOpen={() => setIsOpen(true)}
          onHide={() => setPillHidden(true)}
        />
      )}

      {/* 2. Cửa sổ Chat Widget nổi */}
      {isOpen && (
        <div
          id={headerChat ? "admin-header-chat" : undefined}
          role={headerChat ? "region" : undefined}
          aria-label={headerChat ? "Giảng viên AI DTS" : undefined}
          onKeyDown={headerChat ? (event) => {
            if (event.key === "Escape") closeChat();
          } : undefined}
          className={`fixed z-50 ${headerChat ? "top-[4.5rem] right-2 max-h-[calc(100dvh-5rem)] sm:right-6" : "bottom-6 right-6 max-h-[calc(100vh-80px)]"} w-[420px] max-w-[calc(100vw-32px)] h-[620px] rounded-3xl bg-white shadow-2xl border border-slate-200/90 flex flex-col overflow-hidden animate-in fade-in slide-in-from-bottom-5 duration-200 font-sans`}>
          {/* Header */}
          <div className="px-4 py-3 bg-linear-to-r from-blue-700 via-indigo-700 to-purple-700 text-white flex items-center justify-between shrink-0 shadow-xs">
            <div className="flex items-center gap-2.5">
              <div className="relative size-9 rounded-xl bg-white/15 backdrop-blur-md flex items-center justify-center border border-white/20">
                <Bot className="size-5 text-white" />
                <span className="absolute -bottom-0.5 -right-0.5 size-2.5 rounded-full bg-emerald-400 border-2 border-indigo-700" />
              </div>
              <div>
                <div className="flex items-center gap-1.5">
                  <h3 className="text-sm font-bold leading-tight">Giảng viên AI DTS</h3>
                  <Badge className="bg-white/20 text-blue-100 hover:bg-white/20 border-none text-[9px] px-1.5 py-0 h-4">
                    RAG Knowledge
                  </Badge>
                </div>
                <div className="flex items-center gap-2 text-[11px] text-blue-200">
                  <span>Trực tuyến</span>
                  <span>•</span>
                  <span>
                    Còn <strong>{quota?.remainingDailyQueries ?? 30}</strong>/{quota?.maxDailyQueries ?? 30} lượt hôm nay
                  </span>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1">
              <Link
                href={expandHref}
                onClick={closeChat}
                title="Mở trang Trợ lý AI"
                aria-label="Mở trang Trợ lý AI"
                className="p-1.5 rounded-lg text-blue-200 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
              >
                <Maximize2 className="size-3.5" />
              </Link>
              <button
                type="button"
                onClick={clearChat}
                title="Xóa lịch sử đoạn chat"
                className="p-1.5 rounded-lg text-blue-200 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
              >
                <Trash2 className="size-3.5" />
              </button>
              <button
                type="button"
                ref={closeButtonRef}
                onClick={closeChat}
                title="Thu nhỏ"
                aria-label="Thu nhỏ Giảng viên AI"
                className="p-1.5 rounded-lg text-blue-200 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
              >
                <X className="size-4" />
              </button>
            </div>
          </div>

          {/* Thanh hiển thị ngữ cảnh câu hỏi (nếu mở từ bài thi) */}
          {contextType === "THEORY_QUESTION" && (
            <div className="px-3 py-2 bg-slate-50 border-b border-slate-100 shrink-0 text-xs">
              <div className="flex items-center justify-between bg-blue-50/90 px-3 py-1.5 rounded-lg border border-blue-200/80 text-blue-900 animate-in fade-in duration-150">
                <div className="flex items-center gap-1.5">
                  <HelpCircle className="size-3.5 text-blue-600 shrink-0" />
                  <span className="text-[11.5px] font-semibold">
                    Đang giải đáp: <strong>Câu #{activeQuestionDisplayId}</strong>
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => useRAGStore.getState().openGeneral()}
                  className="text-[11px] font-medium text-blue-600 hover:text-blue-800 underline underline-offset-2 flex items-center gap-1 cursor-pointer transition-colors"
                >
                  <span>Chuyển sang hỏi tự do</span>
                  <X className="size-3" />
                </button>
              </div>
            </div>
          )}

          {/* Vùng tin nhắn (Scrollable Messages Area) */}
          <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-[#f8fafc]">
            {messages.map((msg, index) => {
              const isUser = msg.role === "user";
              const showQuestionCard = shouldShowQuestionDetail(messages, index);

              return (
                <div
                  key={msg.id}
                  className={`flex flex-col ${isUser ? "items-end" : "items-start"}`}
                >
                  <div
                    className={`max-w-[90%] rounded-2xl p-3 text-xs shadow-xs ${
                      isUser
                        ? "bg-[#f1f5f9] border border-[#e2e8f0] text-slate-800 font-medium rounded-tr-xs shadow-2xs"
                        : "bg-white border border-slate-200/90 text-slate-800 rounded-tl-xs"
                    }`}
                  >
                    {isUser ? (
                      <div className="space-y-1.5">
                        {msg.imageDataUrl && (
                          <img
                            src={msg.imageDataUrl}
                            alt="Ảnh đính kèm"
                            className="max-h-40 rounded-xl border border-slate-200 object-contain"
                          />
                        )}
                        <p className="whitespace-pre-wrap leading-relaxed text-slate-800 text-xs">
                          {msg.content}
                        </p>
                      </div>
                    ) : (
                      <>
                        {/* Thẻ câu hỏi (chỉ hiện lần đầu cho mỗi câu hỏi, tránh lặp khi hỏi bồi) */}
                        {showQuestionCard && msg.questionDetail && (
                          <QuestionDetailCard
                            detail={msg.questionDetail}
                            selectedAnswer={msg.selectedAnswer}
                          />
                        )}

                        {/* Nội dung tin nhắn */}
                        <FormattedMarkdown content={msg.content} />

                        {/* Căn cứ điều luật nếu có */}
                        {msg.sources && msg.sources.length > 0 && (
                          <LegalSourceCard sources={msg.sources} />
                        )}
                      </>
                    )}
                  </div>

                  {/* Nút hành động gợi ý từ AI */}
                  {!isUser && msg.suggestedActions && msg.suggestedActions.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1.5 max-w-[95%]">
                      {msg.suggestedActions.map((action, aIndex) => (
                        <button
                          key={aIndex}
                          type="button"
                          onClick={() => sendMessage(action)}
                          className="px-2.5 py-1 rounded-full bg-white border border-blue-200 text-blue-700 hover:bg-blue-50 text-[11px] font-medium shadow-2xs transition-colors flex items-center gap-1 text-left cursor-pointer"
                        >
                          <Sparkles className="size-2.5 text-blue-500" />
                          <span>{action}</span>
                        </button>
                      ))}
                    </div>
                  )}

                  <div className="flex items-center gap-1.5 mt-1 px-1">
                    <span className="text-[10px] text-slate-400">
                      {new Date(msg.timestamp).toLocaleTimeString([], {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </span>
                    {!isUser && msg.provider && (
                      <span
                        title={msg.modelUsed ? `Model: ${msg.modelUsed}` : undefined}
                        className="text-[9.5px] font-medium px-1.5 py-0.5 rounded bg-slate-100 text-slate-500 border border-slate-200/80"
                      >
                        {msg.provider}
                        {msg.modelUsed ? ` · ${msg.modelUsed}` : ""}
                      </span>
                    )}
                  </div>
                </div>
              );
            })}

            {/* Trạng thái đang suy luận */}
            {isLoading && (
              <div className="flex items-center gap-2 text-xs text-slate-500 p-2.5 rounded-2xl bg-white border border-slate-200 w-fit">
                <RefreshCw className="size-3.5 animate-spin text-blue-600" />
                <span>Giảng viên AI đang tra cứu luật và suy luận...</span>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          {/* Ô nhập tin nhắn */}
          <div className="p-3 bg-white border-t border-slate-200 shrink-0">
            <AiLockedBanner quota={quota} compact />
            {attachedImage && (
              <div className="mb-2 flex items-center gap-2 rounded-xl border border-blue-200 bg-blue-50/70 p-1.5 w-fit">
                <img
                  src={attachedImage.previewUrl}
                  alt="Xem trước ảnh"
                  className="h-10 w-10 rounded-lg object-cover border border-blue-200"
                />
                <span className="text-[11px] font-medium text-slate-700">Đã đính kèm ảnh</span>
                <button
                  type="button"
                  onClick={() => setAttachedImage(null)}
                  aria-label="Gỡ ảnh đính kèm"
                  className="rounded-full p-0.5 text-slate-500 hover:bg-white hover:text-red-600 cursor-pointer"
                >
                  <X className="size-3.5" />
                </button>
              </div>
            )}
            <div className="flex items-end gap-2 bg-slate-50 border border-slate-300 rounded-2xl p-1.5 focus-within:border-blue-500 focus-within:ring-1 focus-within:ring-blue-100 transition-all">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={(e) => {
                  handleAttachFile(e.target.files?.[0]);
                  e.target.value = "";
                }}
              />
              <Button
                size="sm"
                type="button"
                variant="ghost"
                disabled={Boolean(quota?.aiLocked) || isLoading}
                onClick={() => fileInputRef.current?.click()}
                title="Đính kèm ảnh biển báo hoặc sa hình"
                className="size-8 rounded-xl text-slate-600 hover:text-blue-700 hover:bg-blue-50 p-0 shrink-0 cursor-pointer"
              >
                <ImagePlus className="size-4" />
              </Button>
              <textarea
                value={inputText}
                onChange={(e) => setInputText(e.target.value.slice(0, 500))}
                onKeyDown={handleKeyDown}
                onPaste={handlePaste}
                disabled={Boolean(quota?.aiLocked)}
                placeholder={
                  quota?.aiLocked
                    ? "Tài khoản đang bị khóa AI..."
                    : contextType === "THEORY_QUESTION"
                      ? `Hỏi thêm về câu #${activeQuestionDisplayId}...`
                      : "Hỏi hoặc dán/đính kèm ảnh biển báo..."
                }
                rows={1}
                className="flex-1 bg-transparent border-none text-xs px-2 py-1.5 focus:outline-hidden resize-none max-h-24 text-slate-900 placeholder:text-slate-400 disabled:opacity-60"
              />
              <Button
                size="sm"
                type="button"
                onClick={handleSend}
                disabled={(!inputText.trim() && !attachedImage) || isLoading || Boolean(quota?.aiLocked)}
                className="size-8 rounded-xl bg-blue-600 hover:bg-blue-700 text-white p-0 shrink-0 shadow-xs cursor-pointer"
              >
                <Send className="size-3.5" />
              </Button>
            </div>
            <div className="flex justify-between items-center text-[10px] text-slate-400 mt-1 px-1">
              <span>Nhấn Enter để gửi, Shift+Enter xuống dòng</span>
              <span>{inputText.length}/500</span>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

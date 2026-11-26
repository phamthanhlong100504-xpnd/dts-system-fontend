"use client";

import { RequireAuth } from "@/components/require-auth";
import { RAGFullChat } from "@/features/rag-chat/components/rag-full-chat";

export default function AIAssistantPage() {
  return (
    <RequireAuth>
      <main className="min-h-[calc(100vh-122px)] bg-[#f7f6fb] text-[#101828]">
        <RAGFullChat />
      </main>
    </RequireAuth>
  );
}

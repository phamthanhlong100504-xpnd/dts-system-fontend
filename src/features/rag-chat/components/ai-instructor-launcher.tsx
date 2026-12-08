"use client";

import Image from "next/image";
import { createPortal } from "react-dom";
import { Sparkles, X } from "lucide-react";
import styles from "./ai-instructor-launcher.module.css";

export function AiInstructorLauncher({ onOpen, onHide }: {
  onOpen: () => void;
  onHide: () => void;
}) {
  return createPortal(
    <div className={`group z-50 ${styles.launcher}`}>
      <button type="button" onClick={onOpen} aria-label="Hỏi Giảng viên AI"
        className="grid size-full cursor-pointer place-items-center rounded-xl bg-transparent focus-visible:outline-2 focus-visible:outline-[#0758d9]">
        <span className={styles.robot} aria-hidden="true">
          <Image src="/dts-ai-instructor.webp" alt="" width={76} height={76}
            className="pointer-events-none size-full object-contain" unoptimized />
          <span className={styles.status} />
        </span>
      </button>
      <div className="invisible absolute top-1/2 right-full w-max max-w-[calc(100vw-var(--launcher-right)-var(--launcher-size)-4px)] -translate-y-1/2 pr-2.5 group-hover:visible group-focus-within:visible [@media(hover:none)]:visible">
        <div className="font-dts flex min-h-[47px] items-center gap-2 rounded-full bg-linear-to-r from-[#1656f5] via-[#5838ef] to-[#a319e8] py-1 pl-3.5 pr-2 text-white shadow-lg">
          <button type="button" onClick={onOpen} className="flex cursor-pointer items-center gap-2 rounded-full px-1 py-1.5 text-[13px] font-bold focus-visible:outline-2 focus-visible:outline-white">
            Hỏi Giảng viên AI
            <span className="grid size-5 shrink-0 place-items-center rounded-full bg-white/20 text-yellow-200" aria-hidden="true"><Sparkles className="size-3" /></span>
          </button>
          <button type="button" onClick={onHide} title="Ẩn nút nổi" aria-label="Ẩn nút Hỏi Giảng viên AI"
            className="shrink-0 cursor-pointer rounded-full p-1.5 hover:bg-white/20 focus-visible:outline-2 focus-visible:outline-white">
            <X className="size-3.5" />
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}

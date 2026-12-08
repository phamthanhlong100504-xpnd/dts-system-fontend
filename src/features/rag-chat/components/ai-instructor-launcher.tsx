"use client";

import Image from "next/image";
import { useEffect, useRef } from "react";
import { Sparkles, X } from "lucide-react";

export function AiInstructorLauncher({ avoidCriticalCard, onOpen, onHide }: {
  avoidCriticalCard: boolean;
  onOpen: () => void;
  onHide: () => void;
}) {
  const launcher = useRef<HTMLDivElement>(null);
  const label = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = launcher.current;
    const labelBox = label.current;
    if (!avoidCriticalCard || !root || !labelBox) return;
    let frame = 0;
    const position = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const card = document.querySelector("[data-ai-launcher-avoid]");
        const cardRect = card?.getBoundingClientRect();
        const oldShift = Number(root.dataset.shift ?? 0);
        const robot = root.getBoundingClientRect();
        const pill = labelBox.getBoundingClientRect();
        const anchorTop = robot.top + oldShift;
        const anchorBottom = robot.bottom + oldShift;
        const gap = 16;
        const overlaps = cardRect && cardRect.right + gap > pill.left &&
          cardRect.left < robot.right && cardRect.bottom > anchorTop - gap &&
          cardRect.top < anchorBottom + gap;
        let shift = 0;
        if (overlaps) {
          const down = cardRect.bottom + gap - anchorTop;
          const bottomSpace = window.innerHeight - anchorBottom - gap;
          // Prefer the original corner and only move when the card would be covered.
          shift = down <= bottomSpace ? -down : Math.min(Math.max(0, anchorTop - gap), anchorBottom - cardRect.top + gap);
        }
        root.dataset.shift = String(shift);
        root.style.setProperty("--ai-launcher-shift", `${-shift}px`);
      });
    };

    const observer = new ResizeObserver(position);
    observer.observe(document.body);
    const card = document.querySelector("[data-ai-launcher-avoid]");
    if (card) observer.observe(card);
    const changes = new MutationObserver(position);
    const main = document.querySelector("main");
    if (main) changes.observe(main, { childList: true, subtree: true, attributes: true, attributeFilter: ["hidden"] });
    window.addEventListener("resize", position);
    window.addEventListener("scroll", position, { passive: true });
    position();
    return () => {
      changes.disconnect();
      observer.disconnect();
      window.removeEventListener("resize", position);
      window.removeEventListener("scroll", position);
      cancelAnimationFrame(frame);
      root.style.removeProperty("--ai-launcher-shift");
      delete root.dataset.shift;
    };
  }, [avoidCriticalCard]);

  return (
    <div ref={launcher} className="group fixed right-[1.2cm] bottom-[2cm] z-50 size-[66px] translate-y-[var(--ai-launcher-shift,0px)] max-[350px]:right-3">
      <button type="button" onClick={onOpen} aria-label="Hỏi Giảng viên AI"
        className="relative grid size-full cursor-pointer place-items-center rounded-full border border-[#d7dde6] bg-[#f6f7f9] shadow-[0_3px_12px_#26354f24] focus-visible:outline-2 focus-visible:outline-[#0758d9]">
        <Image src="/dts-ai-instructor.webp" alt="" width={66} height={66} className="size-full rounded-full" unoptimized />
      </button>
      <div ref={label} className="invisible absolute top-1/2 right-full w-max -translate-y-1/2 pr-2.5 group-hover:visible group-focus-within:visible [@media(hover:none)]:visible">
        <div className="font-dts flex min-h-[47px] items-center gap-2 rounded-full bg-linear-to-r from-[#1656f5] via-[#5838ef] to-[#a319e8] py-1 pl-3.5 pr-2 text-white shadow-lg">
          <button type="button" onClick={onOpen} className="flex cursor-pointer items-center gap-2 rounded-full px-1 py-1.5 text-[13px] font-bold whitespace-nowrap focus-visible:outline-2 focus-visible:outline-white">
            Hỏi Giảng viên AI
            <span className="grid size-5 place-items-center rounded-full bg-white/20 text-yellow-200" aria-hidden="true"><Sparkles className="size-3" /></span>
          </button>
          <button type="button" onClick={onHide} title="Ẩn nút nổi" aria-label="Ẩn nút Hỏi Giảng viên AI"
            className="cursor-pointer rounded-full p-1.5 hover:bg-white/20 focus-visible:outline-2 focus-visible:outline-white">
            <X className="size-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}

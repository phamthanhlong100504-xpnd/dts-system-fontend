"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";
import { ArrowLeft, ArrowRight, CheckCircle2, Video } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader,
  AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { LearningShell, learningStyles } from "@/features/simulations/components/learning-ui";
import layout from "@/features/simulations/components/simulation-practice-layout.module.css";
import { SimulationVideoPlayer } from "@/features/simulations/components/simulation-video-player";
import { cn } from "@/lib/utils";
import { practiceExecutionHref } from "../practice-result/practice-result";
import {
  learningAccent, learningIcon, learningLink, workspaceCard, workspaceInset, workspaceMeta, workspaceProgress, workspaceSpacing,
  learningType,
} from "../workspace/learning-presentation";
import {
  canPlaySimulationPlaylist, simulationPlaylistPlayback, simulationReactionLabels,
} from "./simulation-playlist";
import type { SimulationPlaylistController } from "./simulation-playlist-controller";

const recommendationsHref = "/practice/ai/recommendations?domain=simulation";
const primary = learningStyles.primary;

export function SimulationPlaylistNotice({ detail }: { detail?: string }) {
  return (
    <section className="font-dts mx-auto w-full max-w-[720px] px-6 py-10">
      <Link href={recommendationsHref} className={learningLink}>
        <ArrowLeft className="size-3.5" aria-hidden="true" /> Quay lại bài luyện đề xuất
      </Link>
      <div className={cn(workspaceCard, "mt-2 space-y-3")}>
        <h1 className={learningType.pageTitle}>Luyện mô phỏng cá nhân hóa</h1>
        <p className={learningType.body}>{detail ?? "Phiên luyện mô phỏng hiện chưa khả dụng."}</p>
      </div>
    </section>
  );
}

export function SimulationPlaylistSession({ controller }: { controller: SimulationPlaylistController }) {
  const { playlist, phase } = useSyncExternalStore(controller.subscribe, controller.getSnapshot, controller.getSnapshot);
  const index = playlist.items.findIndex(({ id }) => id === playlist.currentItemId);
  const item = playlist.items[index];
  const playback = phase === "ready" ? simulationPlaylistPlayback(playlist) : null;
  const done = playlist.items.filter(({ outcome }) => outcome !== null).length;
  const total = playlist.items.length;
  const percent = Math.round(100 * done / total);
  const resultHref = playlist.resultId ? practiceExecutionHref(playlist.id, "simulation", true) : null;
  const active = canPlaySimulationPlaylist(playlist);
  const interactive = active && phase === "ready";
  const nextAllowed = active && playlist.canAdvance && !!item.outcome && index < total - 1;

  return (
    <LearningShell ariaLabel="Phiên luyện mô phỏng" navigation={
      <Link href={recommendationsHref} className={learningStyles.back}>
        <ArrowLeft className="size-4" aria-hidden="true" /> Quay lại bài luyện đề xuất
      </Link>
    }>
      <div className={workspaceSpacing}>
      <header>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <span className={cn(learningIcon, "size-9")}>
              <Video className="size-4" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className={workspaceMeta}>Hạng {playlist.licenseClass} · Mô phỏng</p>
              <h1 className={cn(learningStyles.heading, "break-words dark:text-foreground")}>{playlist.title}</h1>
            </div>
          </div>
          {active && playlist.canEnd && (
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button variant="secondary" disabled={!interactive} className={learningStyles.secondary}>Kết thúc</Button>
              </AlertDialogTrigger>
              <AlertDialogContent className="font-dts">
                <AlertDialogHeader>
                  <AlertDialogTitle>Kết thúc bài luyện?</AlertDialogTitle>
                  <AlertDialogDescription>
                    Kết quả đã lưu được giữ lại. Tình huống chưa được chấm sẽ để trống điểm.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Quay lại</AlertDialogCancel>
                  <AlertDialogAction className={primary} onClick={() => void controller.execute("end")}>
                    Kết thúc
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          )}
        </div>
      </header>
      <div className={cn(layout.workspace, "items-start")}>
        <div className={cn("min-w-0", workspaceSpacing)}>
          <section className={workspaceCard}>
            <p className={cn(learningStyles.badge, "mb-2")}>
              Tình huống {index + 1}/{total}
            </p>
            <h2 className={learningType.sectionTitle}>{item.title}</h2>
            {playback && <p className={learningType.body}>Quan sát video và ghi nhận thời điểm phát hiện nguy hiểm.</p>}
            {playback ? (
              <div className="mt-3">
                <SimulationVideoPlayer key={item.attemptId} layout="lesson" {...playback} />
              </div>
            ) : (
              <div className={cn(workspaceInset, "mt-3 space-y-3 p-4")} aria-live="polite">
                {phase === "pending" ? <p className={learningType.body}>Đang xác nhận trạng thái bài luyện…</p>
                  : phase === "unconfirmed" ? (
                    <>
                      <p className={learningType.body}>Chưa xác nhận được trạng thái bài luyện.</p>
                      <Button variant="outline" onClick={() => void controller.refresh()}>Kiểm tra lại</Button>
                    </>
                  ) : !playlist.simulationEnabled ? (
                    <p className={learningType.body}>Hạng này không có phần luyện mô phỏng.</p>
                  ) : !playlist.simulationReady ? (
                    <p className={learningType.body}>Dữ liệu mô phỏng của hạng này chưa khả dụng.</p>
                  ) : playlist.status === "abandoned" ? (
                    <p className={learningType.body}>Bài luyện đã kết thúc.</p>
                  ) : playlist.status === "finished" ? (
                    <p className={learningType.body}>Bài luyện đã hoàn thành.</p>
                  ) : item.outcome ? (
                    <p className={learningType.body}>Video xem lại hiện chưa khả dụng.</p>
                  ) : playlist.canStart && !item.attemptId ? (
                    <Button className={primary} onClick={() => void controller.execute("start")}>Bắt đầu tình huống</Button>
                  ) : (
                    <>
                      <p className={learningType.body}>Chưa tải được lượt phát của tình huống này.</p>
                      <Button variant="outline" onClick={() => void controller.refresh()}>Kiểm tra lại</Button>
                    </>
                  )}
              </div>
            )}
          </section>
          <section className={workspaceCard} aria-live="polite">
            <h2 className={learningType.sectionTitle}>Kết quả tình huống</h2>
            {item.outcome ? (
              <>
                <div className="mt-3 flex items-center gap-4">
                  <div className={cn(learningIcon, "min-w-20 flex-col px-3 py-2")}>
                    <span className="text-[24px] font-semibold leading-tight">{item.outcome.score}/5</span>
                    <span className={learningType.label}>điểm</span>
                  </div>
                  <div className="min-w-0">
                    <p className={learningType.itemTitle}>{simulationReactionLabels[item.outcome.reaction]}</p>
                    <p className={cn(learningType.body, "mt-1 flex items-center gap-1.5")}>
                      <CheckCircle2 className={cn("size-4 shrink-0", learningAccent)} aria-hidden="true" /> Kết quả đã được lưu.
                    </p>
                  </div>
                </div>
                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-3">
                  <p className={learningType.body}>
                    {item.outcome.sync === "applied" && "Hồ sơ năng lực đã cập nhật."}
                    {item.outcome.sync === "pending" && "Đang cập nhật hồ sơ năng lực."}
                    {item.outcome.sync === "unavailable" && "Chưa có thông tin cập nhật hồ sơ năng lực."}
                  </p>
                  {nextAllowed && (
                    <Button className={primary} disabled={!interactive} onClick={() => void controller.execute("advance")}>
                      Tình huống tiếp theo <ArrowRight className="size-4" aria-hidden="true" />
                    </Button>
                  )}
                </div>
              </>
            ) : <p className={cn(learningType.body, "mt-3")}>Chưa có kết quả chấm điểm.</p>}
            {playlist.status !== "active" && (
              <div className="mt-3 flex flex-wrap items-center gap-3">
                {resultHref && <Button asChild className={primary}><Link href={resultHref}>Xem kết quả</Link></Button>}
                <Link href={recommendationsHref} className={learningLink}>
                  <ArrowLeft className="size-3.5" aria-hidden="true" /> Quay lại bài luyện đề xuất
                </Link>
              </div>
            )}
          </section>
        </div>

        <aside className={layout.sidebar}>
          <section className={workspaceCard}>
            <h2 className={learningType.sectionTitle}>Tiến độ bài luyện</h2>
            <div className={cn(learningType.body, "mt-2 flex items-center justify-between gap-2")}>
              <span>Đã luyện {done}/{total} tình huống</span>
              <span className={learningAccent}>{percent}%</span>
            </div>
            <progress aria-label="Tiến độ bài luyện" value={done} max={total} className={cn(workspaceProgress, "mt-2")} />
            <h3 className={cn(learningType.itemTitle, "mt-4 border-t border-border pt-3")}>Danh sách tình huống</h3>
            <ol className="mt-2 space-y-1">
              {playlist.items.map((row, position) => {
                const current = row.id === item.id;
                const next = nextAllowed && position === index + 1;
                return (
                  <li key={row.id} aria-current={current ? "step" : undefined}
                    className={cn("grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2 rounded-lg border px-2 py-2",
                      current ? "border-[#0758d9]/40 bg-[#0758d9]/8" : "border-transparent")}>
                    <span className={cn("grid size-7 place-items-center rounded-md text-xs font-semibold tabular-nums",
                      current ? "bg-[#0758d9] text-white" : "bg-muted text-muted-foreground")}>
                      {String(position + 1).padStart(2, "0")}
                    </span>
                    <div className="min-w-0">
                      <p className={cn(learningType.itemTitle, "break-words")}>{row.title}</p>
                      <p className={cn("text-xs", current || next ? learningAccent : "text-muted-foreground")}>
                        {current && row.outcome ? "Đang xem kết quả" : row.outcome ? "Đã luyện" :
                          current && row.attemptId ? "Đang luyện" : next ? "Tiếp theo" : "Chưa luyện"}
                      </p>
                    </div>
                    {row.outcome && <span className={learningType.label}>{row.outcome.score}/5</span>}
                  </li>
                );
              })}
            </ol>
          </section>
          <section className={workspaceCard}>
            <h2 className={learningType.itemTitle}>Hướng dẫn thao tác</h2>
            <p className={cn(learningType.body, "mt-2")}>
              Nhấn <kbd className="rounded border border-border bg-muted px-1.5 py-0.5 text-xs">Space</kbd> hoặc chọn “Phát hiện nguy hiểm” khi thấy nguy hiểm trong video.
            </p>
            <p className={cn(learningType.body, "mt-1")}>Luyện lần lượt theo danh sách.</p>
          </section>
        </aside>
      </div>
      </div>
    </LearningShell>
  );
}

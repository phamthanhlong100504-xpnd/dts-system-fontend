"use client";

import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ImageIcon, Play } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { ApiError } from "@/lib/api";
import { useAdminAccess } from "../foundation/admin-access-provider";
import { fetchSimulationAdminPreview } from "../media/admin-media-service";
import type { Scenario } from "./read-contract";

function useSimulationPreview(actorId: string, mediaId: string, kind: "thumbnail" | "video", enabled = true) {
  return useQuery({
    queryKey: ["admin", "simulation-preview", actorId, kind, mediaId],
    queryFn: ({ signal }) => fetchSimulationAdminPreview(actorId, mediaId, kind, signal),
    enabled,
    gcTime: 0,
    retry: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
}

function previewFailure(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.status === 401 || error.status === 403) return "Bạn chưa có quyền xem video.";
    if (error.status === 404) return "Không tìm thấy video.";
    if (error.status === 409) return "Video chưa sẵn sàng.";
  }
  return "Không tải được video. Vui lòng thử lại.";
}

function VideoPlayer({ actorId, mediaId, poster, title }: {
  actorId: string;
  mediaId: string;
  poster?: string;
  title: string;
}) {
  const video = useSimulationPreview(actorId, mediaId, "video");
  const [failed, setFailed] = useState(false);

  if (video.isFetching) return <p role="status">Đang lấy quyền phát video…</p>;
  if (video.isError || failed || !video.data) {
    const denied = video.error instanceof ApiError && [401, 403].includes(video.error.status ?? 0);
    return (
      <div className="space-y-3">
        <p role="alert">{failed ? "Không phát được video. Đường dẫn có thể đã hết hạn." : previewFailure(video.error)}</p>
        {!denied && (
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              setFailed(false);
              void video.refetch();
            }}
          >
            Tải lại video
          </Button>
        )}
      </div>
    );
  }

  return <video
    key={video.dataUpdatedAt}
    controls
    playsInline
    preload="metadata"
    src={video.data}
    poster={poster}
    aria-label={title}
    className="aspect-video max-h-[65dvh] w-full rounded-lg bg-black object-contain"
    onError={() => setFailed(true)}
  />;
}

function ScenarioVideoDialog({ actorId, mediaId, poster, title }: {
  actorId: string;
  mediaId: string;
  poster?: string;
  title: string;
}) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button type="button" size="sm" variant="outline" className="w-fit" aria-label={`Xem video: ${title}`}>
          <Play aria-hidden="true" /> Xem video
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle className="pr-8">{title}</DialogTitle>
          <DialogDescription className="sr-only">Xem trước video tình huống mô phỏng.</DialogDescription>
        </DialogHeader>
        {open && <VideoPlayer actorId={actorId} mediaId={mediaId} poster={poster} title={title} />}
      </DialogContent>
    </Dialog>
  );
}

export function ScenarioMediaPreview({ scenario, compact = false }: { scenario: Scenario; compact?: boolean }) {
  const { access, can, error } = useAdminAccess();
  const actorId = access?.actorId ?? "";
  const allowed = Boolean(access && !error && access.roles.includes("ROLE_ADMIN") && (
    access.capabilities ? can("media", "read") && can("media", "manage")
      : access.permissions.includes("media:read") && access.permissions.includes("media:manage")
  ));
  const [nearViewport, setNearViewport] = useState(false);
  const [failedThumbnail, setFailedThumbnail] = useState<string | null>(null);
  const thumbnailRef = useRef<HTMLDivElement>(null);
  const thumbnailId = scenario.thumbnailMediaId ?? "";
  const thumbnail = useSimulationPreview(actorId, thumbnailId, "thumbnail", allowed && nearViewport && Boolean(thumbnailId));
  const imageUrl = allowed && thumbnail.data && !thumbnail.isError && failedThumbnail !== thumbnail.data ? thumbnail.data : undefined;

  useEffect(() => {
    const target = thumbnailRef.current;
    if (!allowed || nearViewport || !target) return;
    const observer = new IntersectionObserver((entries) => {
      if (entries.some(({ isIntersecting }) => isIntersecting)) {
        setNearViewport(true);
        observer.disconnect();
      }
    }, { rootMargin: "160px 0px" });
    observer.observe(target);
    return () => observer.disconnect();
  }, [allowed, nearViewport]);

  return (
    <div className={`grid min-w-0 gap-2 ${compact ? "w-32" : "w-full max-w-72"}`}>
      <div ref={thumbnailRef} className="flex aspect-video items-center justify-center overflow-hidden rounded-lg border bg-muted text-muted-foreground">
        {imageUrl ? (
          // The browser fetches this private signed URL directly.
          // eslint-disable-next-line @next/next/no-img-element
          <img src={imageUrl} alt={`Ảnh đại diện của ${scenario.title}`} className="size-full object-cover" onError={() => setFailedThumbnail(imageUrl)} />
        ) : (
          <span role="img" aria-label="Ảnh đại diện chưa khả dụng">
            <ImageIcon className="size-6" aria-hidden="true" />
          </span>
        )}
      </div>
      {!allowed ? <span className="text-xs text-muted-foreground">Chưa có quyền xem media</span> : !scenario.videoMediaId ? (
        <span className="text-xs text-muted-foreground">Chưa có video</span>
      ) : (
        <ScenarioVideoDialog actorId={actorId} mediaId={scenario.videoMediaId} poster={imageUrl} title={scenario.title} />
      )}
    </div>
  );
}

"use client";

import {
  useEffect,
  useMemo,
  useState,
} from "react";
import { Loader2 } from "lucide-react";

import { mediaApi, practiceApi } from "@/lib/api";
import { ApiError } from "@/lib/api/envelope";
import questionMediaMap from "@/lib/question-media-map.json";

const QUESTION_MEDIA_MAP: Record<string, string> = questionMediaMap;

interface MediaImageProps {
  src?: string;
  alt?: string;
  className?: string;
}

interface MediaUrlResponse {
  url?: string | null;
}

interface LoadedMedia {
  mediaId: string;
  url?: string;
  error: boolean;
}

const UUID_REGEX =
  /([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12})/;

function resolveSource(
  src?: string
) {
  if (!src) {
    return {
      directUrl: undefined,
      mediaId: undefined,
    };
  }

  const mappedUrl = QUESTION_MEDIA_MAP[src];
  const legacyUrl = mappedUrl ?? src;
  if (mappedUrl || legacyUrl === "/question-images/q362.png") {
    return {
      directUrl: legacyUrl === "/question-images/q362.png"
        ? "/question-images/q362-pair.png"
        : legacyUrl,
      mediaId: undefined,
    };
  }

  if (src.startsWith("http")) {
    const match =
      src.match(UUID_REGEX);

    if (
      match?.[1] &&
      src.includes(
        "X-Amz-Signature"
      )
    ) {
      return {
        directUrl: undefined,
        mediaId: match[1],
      };
    }

    return {
      directUrl: src,
      mediaId: undefined,
    };
  }

  if (src.startsWith("/")) {
    return {
      directUrl: src,
      mediaId: undefined,
    };
  }

  return {
    directUrl: undefined,
    mediaId: src,
  };
}

export function MediaImage({
  src,
  alt = "",
  className,
}: MediaImageProps) {
  const {
    directUrl,
    mediaId,
  } = useMemo(
    () => resolveSource(src),
    [src]
  );

  const [
    loadedMedia,
    setLoadedMedia,
  ] =
    useState<LoadedMedia | null>(
      null
    );
  const [failedUrl, setFailedUrl] = useState<string | undefined>(undefined);

  useEffect(() => {
    if (!mediaId) {
      return;
    }

    let cancelled = false;

    const loadUrl = async (): Promise<MediaUrlResponse> => {
      try {
        return await mediaApi.get<MediaUrlResponse>(mediaId);
      } catch (error: unknown) {
        // A private image may still belong to the currently published 600-question bank.
        // Only a verified Practice proof (not a client-side role/UUID guess) can grant access.
        if (!(error instanceof ApiError) || error.status !== 403 ||
            !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(mediaId)) {
          throw error;
        }
        const proof = await practiceApi.get<{ ticket: string }>(
          `/v1/questions/published-image-tickets/${encodeURIComponent(mediaId)}`
        );
        return mediaApi.post<MediaUrlResponse>("/published-question-image", {
          mediaId,
          ticket: proof.ticket,
        });
      }
    };

    void loadUrl().then((response) => {
        if (cancelled) {
          return;
        }

        setLoadedMedia({
          mediaId,
          url:
            response?.url ??
            undefined,
          error:
            !response?.url,
        });
      })
      .catch(() => {
        if (cancelled) {
          return;
        }

        // Do not print private signed URLs or access proof details in the console.
        if (process.env.NODE_ENV === "development") {
          console.warn("Image could not be loaded for this account.");
        }

        setLoadedMedia({
          mediaId,
          error: true,
        });
      });

    return () => {
      cancelled = true;
    };
  }, [mediaId]);

  if (!src) {
    return null;
  }

  const matchesCurrentMedia =
    Boolean(
      mediaId &&
        loadedMedia?.mediaId ===
          mediaId
    );

  const url =
    directUrl ??
    (matchesCurrentMedia
      ? loadedMedia?.url
      : undefined);

  const loading =
    Boolean(
      mediaId &&
        !matchesCurrentMedia
    );

  const error =
    Boolean(
      (mediaId &&
        matchesCurrentMedia &&
        loadedMedia?.error) ||
        (url && failedUrl === url)
    );

  if (loading) {
    return (
      <div
        className={`flex items-center justify-center bg-muted/20 ${
          className ?? ""
        }`}
      >
        <Loader2 className="size-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (error || !url) {
    return (
      <div
        className={`flex items-center justify-center bg-muted/20 text-[12.5px]/4 text-muted-foreground ${
          className ?? ""
        }`}
      >
        [Lỗi tải hình ảnh]
      </div>
    );
  }

  return (
    // Dynamic signed/local media URLs are intentionally rendered directly.
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={url}
      alt={alt}
      className={className}
      onError={() => setFailedUrl(url)}
    />
  );
}

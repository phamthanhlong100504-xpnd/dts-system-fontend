import type { OfficialBank } from "./official-bank-service";

const CACHE_PREFIX = "dts:official-bank:v1:";
export const OFFICIAL_BANK_CACHE_TTL_MS = 12 * 60 * 60 * 1000;

interface CachedEntry<T> {
  savedAt: number;
  data: T;
}

function safeStorage(): Storage | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export function officialBankCacheKey(
  actorId: string | undefined,
  license: string,
  bankVersion: string,
  isArchived: boolean
): string {
  return `${CACHE_PREFIX}index:${actorId ?? "anon"}:${license}:${bankVersion}:${isArchived ? "1" : "0"}`;
}

export function officialBankPageCacheKey(
  actorId: string | undefined,
  license: string,
  bankVersion: string,
  isArchived: boolean,
  chapterId: string,
  critical: boolean,
  hasMedia: boolean,
  page: number,
  versionSig: string
): string {
  return `${CACHE_PREFIX}page:${actorId ?? "anon"}:${license}:${bankVersion}:${isArchived ? "1" : "0"}:${chapterId || "all"}:${critical ? "1" : "0"}:${hasMedia ? "1" : "0"}:${page}:${versionSig}`;
}

export function readOfficialBankCache(key: string): { data: OfficialBank; savedAt: number } | undefined {
  const storage = safeStorage();
  if (!storage || !key) return undefined;
  try {
    const raw = storage.getItem(key);
    if (!raw) return undefined;
    const parsed = JSON.parse(raw) as CachedEntry<OfficialBank>;
    if (!parsed || typeof parsed.savedAt !== "number" || !parsed.data || !Array.isArray(parsed.data.questions)) {
      storage.removeItem(key);
      return undefined;
    }
    if (Date.now() - parsed.savedAt > OFFICIAL_BANK_CACHE_TTL_MS) {
      storage.removeItem(key);
      return undefined;
    }
    return parsed;
  } catch {
    return undefined;
  }
}

export function writeOfficialBankCache(key: string, data: OfficialBank): void {
  const storage = safeStorage();
  if (!storage || !key) return;
  try {
    const entry: CachedEntry<OfficialBank> = { savedAt: Date.now(), data };
    storage.setItem(key, JSON.stringify(entry));
  } catch {
    // Bỏ qua nếu trình duyệt chặn storage hoặc hết dung lượng.
  }
}

export function clearOfficialBankBrowserCache(): void {
  const storage = safeStorage();
  if (!storage) return;
  try {
    const toDelete: string[] = [];
    for (let i = 0; i < storage.length; i++) {
      const k = storage.key(i);
      if (k && k.startsWith(CACHE_PREFIX)) {
        toDelete.push(k);
      }
    }
    for (const k of toDelete) {
      storage.removeItem(k);
    }
  } catch {
    // ignore
  }
}

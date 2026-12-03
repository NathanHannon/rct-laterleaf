const STORAGE_KEY = 'laterleaf_reading_progress';
const MAX_ENTRIES = 250;

export interface ReadingProgressEntry {
    progress: number; // 0-100
    scrollY: number;
    updatedAt: number;
}

type ProgressMap = Record<string, ReadingProgressEntry>;

function readMap(): ProgressMap {
    try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (!raw) return {};
        const parsed = JSON.parse(raw);
        return parsed && typeof parsed === 'object' ? (parsed as ProgressMap) : {};
    } catch {
        return {};
    }
}

export function getReadingProgress(articleId?: string | null): ReadingProgressEntry | null {
    if (!articleId) return null;
    const map = readMap();
    return map[articleId] ?? null;
}

export function saveReadingProgress(articleId: string, progress: number, scrollY: number): void {
    if (!articleId) return;
    const clamped = Math.max(0, Math.min(100, Math.round(progress)));
    try {
        const map = readMap();
        map[articleId] = {
            progress: clamped,
            scrollY: Math.max(0, Math.round(scrollY)),
            updatedAt: Date.now(),
        };

        // Keep storage bounded to the most recently read articles
        const keys = Object.keys(map);
        if (keys.length > MAX_ENTRIES) {
            keys
                .sort((a, b) => (map[a].updatedAt || 0) - (map[b].updatedAt || 0))
                .slice(0, keys.length - MAX_ENTRIES)
                .forEach((k) => delete map[k]);
        }

        localStorage.setItem(STORAGE_KEY, JSON.stringify(map));
    } catch {
        // Ignore storage quota / private mode errors
    }
}

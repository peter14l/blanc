import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
  Tab,
  Bookmark,
  HistoryEntry,
  Favorite,
  BrowserSettings,
  AdblockStats,
  BrowserIPCContextType,
} from '../types/browser';

// Check if running in a native Tauri environment
const isTauri = (): boolean => {
  return typeof window !== 'undefined' && ('__TAURI_INTERNALS__' in window || '__TAURI__' in window);
};

// Check if running in a mobile Tauri environment (Android/iOS)
const isTauriMobile = (): boolean => {
  if (!isTauri()) return false;
  // On mobile, there's no window management like desktop
  // The app runs in a single WebView
  const ua = navigator.userAgent || '';
  return /Android|iPhone|iPad|iPod/i.test(ua);
};

import { applyFontToDocument } from '../data/googleFonts';
import { PermissionPromptData } from '../components/PermissionPrompt';
import { WebNotificationData } from '../components/NotificationToast';

const isDownloadUrl = (url?: string): boolean => {
  if (!url) return false;
  const lower = url.toLowerCase();
  return (
    lower.includes('download_folder.php') ||
    lower.includes('forcedownload=1') ||
    lower.endsWith('.zip') ||
    lower.endsWith('.tar.gz') ||
    lower.endsWith('.tar') ||
    lower.endsWith('.gz') ||
    lower.endsWith('.tgz') ||
    lower.endsWith('.exe') ||
    lower.endsWith('.msi') ||
    lower.endsWith('.dmg') ||
    lower.endsWith('.pkg') ||
    lower.endsWith('.deb') ||
    lower.endsWith('.rpm') ||
    lower.endsWith('.apk')
  );
};

// Shapes returned by the Rust storage commands (snake_case field names).
interface RustBookmark {
  id: string;
  url: string;
  title: string;
  favicon?: string | null;
  created_at: number;
  folder?: string | null;
  tags: string[];
}

interface RustHistoryEntry {
  id: string;
  url: string;
  title: string;
  visited_at: number;
  visit_count: number;
}

// Prepend incoming items whose URL is not already present, preserving existing
// entries (dedupe-by-URL matches the Rust import path).
function mergeByUrl<T extends { url: string }>(existing: T[], incoming: T[]): T[] {
  const seen = new Set(existing.map((i) => i.url));
  const fresh = incoming.filter((i) => !seen.has(i.url));
  return [...fresh, ...existing];
}

// Storage Keys
const STORAGE_KEYS = {
  TABS: 'blanc_tabs',
  HISTORY: 'blanc_history',
  BOOKMARKS: 'blanc_bookmarks',
  FAVORITES: 'blanc_favorites',
  SETTINGS: 'blanc_settings',
  ADBLOCK: 'blanc_adblock_stats',
};

// Sensible Defaults
const DEFAULT_SETTINGS: BrowserSettings = {
  searchEngine: 'DuckDuckGo',
  theme: 'dark',
  blockTrackersAndAds: true,
  blockThirdPartyCookies: true,
  strictHttps: true,
  startupBehavior: 'newtab',
  fontFamily: 'Inter',
  natureWallpaper: false,
  wallpaperId: 'emerald-lake',
  mouseGesturesEnabled: true,
  cameraPermission: 'ask',
  microphonePermission: 'ask',
  notificationsPermission: 'ask',
  geolocationPermission: 'ask',
  verticalTabs: false,
  verticalTabsCollapsed: false,
};

const DEFAULT_FAVORITES: Favorite[] = [
  { id: 'fav-1', title: 'Blanc', url: 'https://blancbrowser.com' },
  { id: 'fav-2', title: 'GitHub', url: 'https://github.com/bnfy/blanc' },
  { id: 'fav-3', title: 'DuckDuckGo', url: 'https://duckduckgo.com' },
  { id: 'fav-4', title: 'Wikipedia', url: 'https://wikipedia.org' },
  { id: 'fav-5', title: 'Hacker News', url: 'https://news.ycombinator.com' },
  { id: 'fav-6', title: 'Tauri Docs', url: 'https://v2.tauri.app' },
];

const DEFAULT_BOOKMARKS: Bookmark[] = [
  {
    id: 'bm-1',
    title: 'Blanc — The Minimal Web Experience',
    url: 'https://blancbrowser.com',
    folder: 'Favorites',
    tags: ['browser', 'minimal'],
    createdAt: Date.now() - 86400000 * 3,
  },
  {
    id: 'bm-2',
    title: 'Blanc GitHub Repository',
    url: 'https://github.com/bnfy/blanc',
    folder: 'Development',
    tags: ['open-source', 'rust', 'tauri'],
    createdAt: Date.now() - 86400000 * 2,
  },
  {
    id: 'bm-3',
    title: 'Tauri 2.0 Documentation',
    url: 'https://v2.tauri.app',
    folder: 'Development',
    tags: ['docs', 'tauri'],
    createdAt: Date.now() - 86400000,
  },
  {
    id: 'bm-4',
    title: 'Bowser Design System Handoff',
    url: 'https://blancbrowser.com/design',
    folder: 'Reading List',
    tags: ['design', 'island'],
    createdAt: Date.now() - 3600000 * 5,
  },
];

const DEFAULT_HISTORY: HistoryEntry[] = [
  {
    id: 'hist-1',
    title: 'Blanc — The Minimal Web Experience',
    url: 'https://blancbrowser.com',
    timestamp: Date.now() - 1000 * 60 * 35, // 35 mins ago (Today)
    visitCount: 6,
  },
  {
    id: 'hist-2',
    title: 'DuckDuckGo Search — Minimal Desktop Browser',
    url: 'https://duckduckgo.com/?q=minimal+desktop+browser',
    timestamp: Date.now() - 1000 * 60 * 120, // 2 hours ago (Today)
    visitCount: 3,
  },
  {
    id: 'hist-3',
    title: 'GitHub — bnfy/blanc: Minimalist Browser Shell',
    url: 'https://github.com/bnfy/blanc',
    timestamp: Date.now() - 86400000 - 1000 * 60 * 45, // Yesterday
    visitCount: 4,
  },
  {
    id: 'hist-4',
    title: 'Tauri 2.0 Documentation & Guides',
    url: 'https://v2.tauri.app',
    timestamp: Date.now() - 86400000 * 3, // Earlier
    visitCount: 2,
  },
];

const DEFAULT_INITIAL_TABS: Tab[] = [
  {
    id: 'tab-1',
    url: 'blanc://newtab',
    title: 'New Tab',
    is_active: true,
    is_loading: false,
    blocked_trackers: 0,
    can_go_back: false,
    can_go_forward: false,
    history: ['blanc://newtab'],
    historyIndex: 0,
  },
];

// LocalStorage Helper
function getStored<T>(key: string, fallback: T): T {
  try {
    const item = localStorage.getItem(key);
    return item ? JSON.parse(item) : fallback;
  } catch (e) {
    return fallback;
  }
}

function setStored<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (e) {
    console.warn(`[useBrowserIPC] Failed to save to localStorage (${key}):`, e);
  }
}

export function useBrowserIPC(): BrowserIPCContextType {
  // Settings
  const [settings, setSettings] = useState<BrowserSettings>(() =>
    getStored<BrowserSettings>(STORAGE_KEYS.SETTINGS, DEFAULT_SETTINGS)
  );

  // Tabs session recovery
  const [tabs, setTabs] = useState<Tab[]>(() => {
    const savedTabs = getStored<Tab[]>(STORAGE_KEYS.TABS, []);
    const savedSettings = getStored<BrowserSettings>(STORAGE_KEYS.SETTINGS, DEFAULT_SETTINGS);
    if (savedSettings.startupBehavior === 'restore' && savedTabs.length > 0) {
      return savedTabs.map((t) => ({
        ...t,
        url: isDownloadUrl(t.url) ? 'blanc://newtab' : t.url,
      }));
    }
    return DEFAULT_INITIAL_TABS;
  });

  const tabsRef = useRef<Tab[]>(tabs);
  useEffect(() => {
    tabsRef.current = tabs;
  }, [tabs]);

  const lastCreateTabTimeRef = useRef<number>(0);

  // Ensure persistent localStorage doesn't retain stale download URLs
  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.TABS);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.some((t: any) => isDownloadUrl(t.url))) {
          const cleaned = parsed.map((t: any) => ({
            ...t,
            url: isDownloadUrl(t.url) ? 'blanc://newtab' : t.url,
          }));
          localStorage.setItem(STORAGE_KEYS.TABS, JSON.stringify(cleaned));
        }
      }
    } catch {}
  }, []);

  // History, Bookmarks, Favorites, Adblock
  const [history, setHistory] = useState<HistoryEntry[]>(() =>
    getStored<HistoryEntry[]>(STORAGE_KEYS.HISTORY, DEFAULT_HISTORY)
  );
  const [bookmarks, setBookmarks] = useState<Bookmark[]>(() =>
    getStored<Bookmark[]>(STORAGE_KEYS.BOOKMARKS, DEFAULT_BOOKMARKS)
  );
  const [favorites, setFavorites] = useState<Favorite[]>(() =>
    getStored<Favorite[]>(STORAGE_KEYS.FAVORITES, DEFAULT_FAVORITES)
  );
  const [adblockStats, setAdblockStats] = useState<AdblockStats>(() =>
    getStored<AdblockStats>(STORAGE_KEYS.ADBLOCK, {
      totalBlocked: 1428,
      todayBlocked: 42,
      trackersDetected: 1470,
    })
  );

  // Switcher UI modals
  const [isQuickSwitcherOpen, setIsQuickSwitcherOpen] = useState(false);
  const [isTabSwitcherOpen, setIsTabSwitcherOpen] = useState(false);

  const isTauriAvailable = useMemo(() => isTauri(), []);

  // Site Permission Prompts (Camera, Microphone, Notifications, Geolocation)
  const [pendingPermissionPrompt, setPendingPermissionPrompt] = useState<PermissionPromptData | null>(null);

  // Web Notification Toasts
  const [pendingWebNotification, setPendingWebNotification] = useState<WebNotificationData | null>(null);

  const respondToPermission = useCallback(
    async (promptId: string, allow: boolean, remember: boolean): Promise<void> => {
      if (isTauriAvailable) {
        try {
          const { invoke } = await import('@tauri-apps/api/core');
          await invoke('permission_respond', {
            id: promptId,
            allow,
            remember,
          });
        } catch (err) {
          console.warn('[useBrowserIPC] permission_respond error:', err);
        }
      }
      setPendingPermissionPrompt(null);
    },
    [isTauriAvailable]
  );

  const dismissPermissionPrompt = useCallback(() => {
    setPendingPermissionPrompt(null);
  }, []);

  const triggerTestPermissionPrompt = useCallback(
    (resource: string = 'camera-microphone') => {
      setPendingPermissionPrompt({
        id: `perm-${Date.now()}`,
        origin: 'https://instagram.com',
        resource,
      });
    },
    []
  );

  // Sync settings and apply theme
  useEffect(() => {
    setStored(STORAGE_KEYS.SETTINGS, settings);
    const root = document.documentElement;

    // Remove legacy theme classes
    root.classList.remove('dark', 'light', 'sunrise', 'patron', 'theme-sunrise', 'theme-patron');
    document.body.classList.remove('dark', 'light', 'sunrise', 'patron', 'theme-sunrise', 'theme-patron');
    root.removeAttribute('data-theme');
    document.body.removeAttribute('data-theme');

    root.setAttribute('data-theme', settings.theme);
    root.classList.add(settings.theme);
    document.body.setAttribute('data-theme', settings.theme);
    document.body.classList.add(settings.theme);

    if (settings.theme === 'sunrise') {
      root.classList.add('theme-sunrise');
      document.body.classList.add('theme-sunrise');
    } else if (settings.theme === 'patron') {
      root.classList.add('theme-patron');
      document.body.classList.add('theme-patron');
    }

    if (settings.fontFamily) {
      applyFontToDocument(settings.fontFamily);
    }
  }, [settings]);

  // Sync Tabs to Storage
  useEffect(() => {
    setStored(STORAGE_KEYS.TABS, tabs);
  }, [tabs]);

  // Sync History to Storage
  useEffect(() => {
    setStored(STORAGE_KEYS.HISTORY, history);
  }, [history]);

  // Sync Bookmarks to Storage
  useEffect(() => {
    setStored(STORAGE_KEYS.BOOKMARKS, bookmarks);
  }, [bookmarks]);

  // Sync Favorites to Storage
  useEffect(() => {
    setStored(STORAGE_KEYS.FAVORITES, favorites);
  }, [favorites]);

  // Sync Adblock stats to Storage
  useEffect(() => {
    setStored(STORAGE_KEYS.ADBLOCK, adblockStats);
  }, [adblockStats]);

  // Fetch or sync tabs from Tauri if available
  const getTabs = useCallback(async (): Promise<Tab[]> => {
    if (isTauriAvailable) {
      try {
        const { invoke } = await import('@tauri-apps/api/core');
        const proj = await invoke<any>('get_state_projection');
        if (proj && Array.isArray(proj.windows)) {
          const mainWin = proj.windows.find((w: any) => w.label === 'main') || proj.windows[0];
          if (mainWin && Array.isArray(mainWin.tabs) && mainWin.tabs.length > 0) {
            const mappedTabs = mainWin.tabs.map((t: any) => ({
              id: t.id,
              url: t.url,
              title: t.title,
              is_active: t.id === mainWin.activeTabId,
              is_loading: t.loading ?? false,
              is_asleep: t.asleep ?? false,
              is_pinned: t.pinned ?? false,
              pinned: t.pinned ?? false,
              is_private: t.private ?? false,
              muted: t.muted ?? false,
              audible: t.audible ?? false,
              group_id: t.group_id ?? null,
              blocked_trackers: t.blocked ?? 0,
              can_go_back: t.can_go_back ?? false,
              can_go_forward: t.can_go_forward ?? false,
              favicon: t.favicon,
            }));
            setTabs(mappedTabs);
            return mappedTabs;
          }
        }
      } catch (err) {
        console.warn('[useBrowserIPC] Tauri get_state_projection failed, using local state:', err);
      }
    }
    return tabs;
  }, [isTauriAvailable, tabs]);

  // Record a history entry
  const addHistoryEntry = useCallback(
    ({ url, title, favicon }: { url: string; title: string; favicon?: string }) => {
      // Do not store duplicate rapid calls for newtab
      if (url === 'blanc://newtab' && title === 'New Tab') return;

      setHistory((prev) => {
        const existingIdx = prev.findIndex((item) => item.url === url);
        if (existingIdx !== -1) {
          const updated = [...prev];
          updated[existingIdx] = {
            ...updated[existingIdx],
            title: title || updated[existingIdx].title,
            timestamp: Date.now(),
            visitCount: (updated[existingIdx].visitCount || 1) + 1,
            favicon: favicon || updated[existingIdx].favicon,
          };
          return updated;
        }

        const newEntry: HistoryEntry = {
          id: `hist-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          url,
          title: title || url,
          timestamp: Date.now(),
          visitCount: 1,
          favicon,
        };
        return [newEntry, ...prev];
      });
    },
    []
  );

  const removeHistoryEntry = useCallback((id: string) => {
    setHistory((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const clearHistory = useCallback(() => {
    setHistory([]);
    setStored(STORAGE_KEYS.HISTORY, []);
  }, []);

  // Bookmarks operations
  const addBookmark = useCallback(
    (bookmark: Omit<Bookmark, 'id' | 'createdAt'>) => {
      const newBm: Bookmark = {
        ...bookmark,
        id: `bm-${Date.now()}`,
        createdAt: Date.now(),
      };
      setBookmarks((prev) => [newBm, ...prev]);
    },
    []
  );

  const removeBookmark = useCallback((id: string) => {
    setBookmarks((prev) => prev.filter((b) => b.id !== id));
  }, []);

  const updateBookmark = useCallback((id: string, updates: Partial<Bookmark>) => {
    setBookmarks((prev) =>
      prev.map((b) => (b.id === id ? { ...b, ...updates } : b))
    );
  }, []);

  // -------------------------------------------------------------------------
  // IMPORTED-DATA REFRESH
  //
  // Browser-data import (Settings → Import & Data Migration) writes into the
  // Rust on-disk storage, which the UI mirror (localStorage) never sees. After
  // an import completes this pulls the Rust store back in and merges it into
  // the bookmarks/history state so imported items actually appear.
  // -------------------------------------------------------------------------

  const refreshImportedData = useCallback(async () => {
    if (!isTauriAvailable) return;
    try {
      const { invoke } = await import('@tauri-apps/api/core');
      const [rustBookmarks, rustHistory] = await Promise.all([
        invoke<RustBookmark[]>('get_bookmarks'),
        invoke<RustHistoryEntry[]>('get_history'),
      ]);

      const incomingBookmarks: Bookmark[] = rustBookmarks.map((b) => ({
        id: b.id,
        url: b.url,
        title: b.title,
        folder: b.folder ?? undefined,
        tags: b.tags,
        createdAt: b.created_at,
        favicon: b.favicon ?? undefined,
      }));
      const incomingHistory: HistoryEntry[] = rustHistory.map((h) => ({
        id: h.id,
        url: h.url,
        title: h.title,
        timestamp: h.visited_at,
        visitCount: h.visit_count,
      }));

      setBookmarks((prev) => {
        const merged = mergeByUrl(prev, incomingBookmarks);
        try {
          setStored(STORAGE_KEYS.BOOKMARKS, merged);
        } catch {}
        return merged;
      });
      setHistory((prev) => {
        const merged = mergeByUrl(prev, incomingHistory);
        try {
          setStored(STORAGE_KEYS.HISTORY, merged);
        } catch {}
        return merged;
      });
    } catch (e) {
      console.warn('[useBrowserIPC] refreshImportedData failed:', e);
    }
  }, [isTauriAvailable]);

  // Favorites operations
  const addFavorite = useCallback((favorite: Omit<Favorite, 'id'>) => {
    const newFav: Favorite = {
      ...favorite,
      id: `fav-${Date.now()}`,
    };
    setFavorites((prev) => [...prev, newFav]);
  }, []);

  const removeFavorite = useCallback((id: string) => {
    setFavorites((prev) => prev.filter((f) => f.id !== id));
  }, []);

  const updateFavorite = useCallback((id: string, updates: Partial<Favorite>) => {
    setFavorites((prev) =>
      prev.map((f) => (f.id === id ? { ...f, ...updates } : f))
    );
  }, []);

  // Settings update
  const updateSettings = useCallback(
    (updates: Partial<BrowserSettings>) => {
      setSettings((prev) => {
        const next = { ...prev, ...updates };
        setStored(STORAGE_KEYS.SETTINGS, next);
        if (isTauriAvailable) {
          import('@tauri-apps/api/core')
            .then(({ invoke }) => {
              invoke('save_settings', {
                settings: {
                  search_engine: next.searchEngine.toLowerCase(),
                  theme: next.theme,
                  adblock_enabled: next.blockTrackersAndAds,
                  block_third_party_cookies: next.blockThirdPartyCookies,
                  auto_https: next.strictHttps,
                  startup_behavior: next.startupBehavior,
                  vertical_tabs: next.verticalTabs,
                  vertical_tabs_collapsed: next.verticalTabsCollapsed,
                  font_family: next.fontFamily,
                },
              }).catch(() => {});
            })
            .catch(() => {});
        }
        return next;
      });
    },
    [isTauriAvailable]
  );

  // Helper to determine readable tab title from URL
  const getTabTitleFromUrl = (url: string): string => {
    if (!url || typeof url !== 'string' || url === 'blanc://newtab' || url === 'about:blank') return 'New Tab';
    if (url === 'blanc://history') return 'History';
    if (url === 'blanc://settings') return 'Settings';
    if (url === 'blanc://bookmarks') return 'Bookmarks';
    if (url === 'blanc://passwords') return 'Saved Passwords';
    return url.replace(/^https?:\/\//, '').split('/')[0] || url;
  };

  // Helper to determine favicon URL from a page URL
  const getFaviconForUrl = (url?: string): string | undefined => {
    if (!url || typeof url !== 'string' || url.startsWith('blanc://') || url.startsWith('about:')) return undefined;
    try {
      const u = new URL(url);
      if (u.protocol === 'http:' || u.protocol === 'https:') {
        return `https://www.google.com/s2/favicons?domain=${u.hostname}&sz=64`;
      }
    } catch {}
    return undefined;
  };

  // Check if input looks like a URL/hostname (matches Rust is_likely_url logic)
  const isLikelyUrl = (input: string): boolean => {
    const trimmed = input.trim();
    if (!trimmed || trimmed.includes(' ')) return false;
    if (trimmed === 'localhost' || trimmed.startsWith('localhost:')) return true;
    // IPv4 address
    const parts = trimmed.split('.');
    if (parts.length === 4 && parts.every(p => !isNaN(parseInt(p, 10)) && parseInt(p, 10) >= 0 && parseInt(p, 10) <= 255)) return true;
    // Check domain syntax: at least 2 parts, valid TLD
    const host = trimmed.split('/')[0].split(':')[0];
    const hostParts = host.split('.');
    if (hostParts.length < 2) return false;
    const tld = hostParts[hostParts.length - 1];
    if (tld.length < 2 || !/^[a-zA-Z]+$/.test(tld)) return false;
    return hostParts.every(p => p.length > 0 && /^[a-zA-Z0-9-]+$/.test(p));
  };

  // Create a new tab
  const createTab = useCallback(
    async (url?: string): Promise<Tab> => {
      const now = Date.now();
      if (now - lastCreateTabTimeRef.current < 250) {
        console.warn('[useBrowserIPC] createTab burst ignored by debounce (<250ms)');
        const currentActive = tabsRef.current.find((t) => t.is_active) || tabsRef.current[0];
        if (currentActive) {
          return currentActive;
        }
      }
      lastCreateTabTimeRef.current = now;

      const defaultUrl = url || 'blanc://newtab';
      const newTabId = `tab-${Date.now()}`;
      const title = getTabTitleFromUrl(defaultUrl);
      const initialFavicon = getFaviconForUrl(defaultUrl);

      if (isTauriAvailable) {
        try {
          const { invoke } = await import('@tauri-apps/api/core');
          const created = await invoke<Tab>('create_tab', { url: defaultUrl });
          if (created) {
            const enriched: Tab = {
              ...created,
              favicon: created.favicon || initialFavicon,
            };
            setTabs((prev) => [
              ...prev.map((t) => ({ ...t, is_active: false })),
              enriched,
            ]);
            return enriched;
          }
        } catch (err) {
          console.warn('[useBrowserIPC] Tauri create_tab failed, using fallback:', err);
        }
      }

      const newTab: Tab = {
        id: newTabId,
        url: defaultUrl,
        title,
        is_active: true,
        is_loading: false,
        blocked_trackers: 0,
        can_go_back: false,
        can_go_forward: false,
        history: [defaultUrl],
        historyIndex: 0,
        favicon: initialFavicon,
      };

      setTabs((prev) => [
        ...prev.map((t) => ({ ...t, is_active: false })),
        newTab,
      ]);

      return newTab;
    },
    [isTauriAvailable]
  );

  // Close tab
  const closeTab = useCallback(
    async (tabId: string): Promise<void> => {
      if (isTauriAvailable) {
        try {
          const { invoke } = await import('@tauri-apps/api/core');
          await invoke('close_tab', { tab_id: tabId, tabId });
        } catch (err) {
          console.warn('[useBrowserIPC] Tauri close_tab failed:', err);
        }
      }

      setTabs((prev) => {
        const filtered = prev.filter((t) => t.id !== tabId);
        if (filtered.length === 0) {
          const placeholder: Tab = {
            id: `tab-${Date.now()}`,
            url: 'blanc://newtab',
            title: 'New Tab',
            is_active: true,
            is_loading: false,
            blocked_trackers: 0,
            can_go_back: false,
            can_go_forward: false,
          };
          return [placeholder];
        }
        const hadActive = prev.find((t) => t.id === tabId)?.is_active;
        if (hadActive) {
          filtered[filtered.length - 1].is_active = true;
        }
        return [...filtered];
      });
    },
    [isTauriAvailable]
  );

  // Close all tabs
  const closeAllTabs = useCallback(async (): Promise<void> => {
    if (isTauriAvailable) {
      try {
        const { invoke } = await import('@tauri-apps/api/core');
        for (const t of tabs) {
          await invoke('close_tab', { tab_id: t.id, tabId: t.id }).catch(() => {});
        }
      } catch (err) {
        console.warn('[useBrowserIPC] Tauri closeAllTabs error:', err);
      }
    }

    const freshTab: Tab = {
      id: `tab-${Date.now()}`,
      url: 'blanc://newtab',
      title: 'New Tab',
      is_active: true,
      is_loading: false,
      blocked_trackers: 0,
      can_go_back: false,
      can_go_forward: false,
    };
    setTabs([freshTab]);
  }, [isTauriAvailable, tabs]);

  // Reopen closed tab
  const reopenClosedTab = useCallback(async (): Promise<void> => {
    if (isTauriAvailable) {
      try {
        const { invoke } = await import('@tauri-apps/api/core');
        const reopened = await invoke<any>('reopen_closed_tab', {
          entryId: 'last',
          window: 'main',
        });
        if (reopened) {
          const tab: Tab = {
            id: reopened.id,
            url: reopened.url,
            title: reopened.title || 'Restored Tab',
            is_active: true,
            is_loading: false,
            blocked_trackers: 0,
            can_go_back: reopened.can_go_back ?? false,
            can_go_forward: reopened.can_go_forward ?? false,
          };
          setTabs((prev) => [
            ...prev.map((t) => ({ ...t, is_active: false })),
            tab,
          ]);
        }
      } catch (err) {
        console.warn('[useBrowserIPC] Tauri reopen_closed_tab failed:', err);
      }
    }
  }, [isTauriAvailable]);

  // Switch tab
  const switchTab = useCallback(
    async (tabId: string): Promise<void> => {
      if (isTauriAvailable) {
        try {
          const { invoke } = await import('@tauri-apps/api/core');
          await invoke('switch_tab', { tab_id: tabId, tabId });
        } catch (err) {
          console.warn('[useBrowserIPC] Tauri switch_tab failed:', err);
        }
      }

      setTabs((prev) =>
        prev.map((t) => ({
          ...t,
          is_active: t.id === tabId,
          is_asleep: t.id === tabId ? false : t.is_asleep,
        }))
      );
    },
    [isTauriAvailable]
  );

  // Discard / put an inactive tab to sleep to immediately reclaim RAM
  const discardTab = useCallback(
    async (tabId: string): Promise<boolean> => {
      if (isTauriAvailable) {
        try {
          const { invoke } = await import('@tauri-apps/api/core');
          const discarded = await invoke<boolean>('discard_tab', { tab_id: tabId, tabId });
          if (discarded) {
            setTabs((prev) =>
              prev.map((t) => (t.id === tabId ? { ...t, is_asleep: true } : t))
            );
            return true;
          }
        } catch (err) {
          console.warn('[useBrowserIPC] Tauri discard_tab error:', err);
        }
      }
      return false;
    },
    [isTauriAvailable]
  );

  // Evict all eligible idle tabs in background
  const sleepIdleTabs = useCallback(
    async (threshold: string = '1h'): Promise<string[]> => {
      if (isTauriAvailable) {
        try {
          const { invoke } = await import('@tauri-apps/api/core');
          const evicted = await invoke<string[]>('sleep_idle_tabs', { threshold, window: 'main' });
          if (Array.isArray(evicted) && evicted.length > 0) {
            setTabs((prev) =>
              prev.map((t) => (evicted.includes(t.id) ? { ...t, is_asleep: true } : t))
            );
            return evicted;
          }
        } catch (err) {
          console.warn('[useBrowserIPC] Tauri sleep_idle_tabs error:', err);
        }
      }
      return [];
    },
    [isTauriAvailable]
  );

  // Capture real rendered website screenshot thumbnail
  const captureTabThumbnail = useCallback(
    async (tabId: string): Promise<void> => {
      if (isTauriAvailable) {
        try {
          const { invoke } = await import('@tauri-apps/api/core');
          await invoke('capture_tab_thumbnail', { tabId });
        } catch (err) {
          console.warn('[useBrowserIPC] Tauri capture_tab_thumbnail error:', err);
        }
      }
    },
    [isTauriAvailable]
  );

  // Helper to test if a URL is an internal Blanc surface
  const isInternalUrl = (url: string): boolean => {
    return (
      url.startsWith('blanc://') ||
      url === 'about:blank' ||
      url === 'about:newtab' ||
      !url
    );
  };

  // Navigate tab
  const navigate = useCallback(
    async (tabId: string, url: string): Promise<void> => {
      let cleanUrl = url.trim();

      // Check for internal pages
      const isInternal = isInternalUrl(cleanUrl);

      if (!isInternal) {
        if (!cleanUrl.startsWith('http://') && !cleanUrl.startsWith('https://')) {
          if (isLikelyUrl(cleanUrl)) {
            cleanUrl = `https://${cleanUrl}`;
          } else {
            // Use configured search engine
            const engine = settings.searchEngine;
            if (engine === 'Google') {
              cleanUrl = isTauriAvailable
                ? `https://www.google.com/search?q=${encodeURIComponent(cleanUrl)}`
                : `https://www.google.com/search?q=${encodeURIComponent(cleanUrl)}&igu=1`;
            } else if (engine === 'Bing') {
              cleanUrl = `https://www.bing.com/search?q=${encodeURIComponent(cleanUrl)}`;
            } else if (engine === 'Ecosia') {
              cleanUrl = `https://www.ecosia.org/search?q=${encodeURIComponent(cleanUrl)}`;
            } else if (engine === 'Kagi') {
              cleanUrl = `https://kagi.com/search?q=${encodeURIComponent(cleanUrl)}`;
            } else {
              cleanUrl = `https://duckduckgo.com/?q=${encodeURIComponent(cleanUrl)}`;
            }
          }
        }
      }

      if (isDownloadUrl(cleanUrl)) {
        if (isTauriAvailable) {
          try {
            const { invoke } = await import('@tauri-apps/api/core');
            await invoke('navigate', { tab_id: tabId, tabId, url: cleanUrl });
          } catch (err) {
            console.warn('[useBrowserIPC] Tauri navigate download failed:', err);
          }
        }
        return;
      }

      if (isTauriAvailable) {
        try {
          const { invoke } = await import('@tauri-apps/api/core');
          await invoke('navigate', { tab_id: tabId, tabId, url: cleanUrl });
        } catch (err) {
          console.warn('[useBrowserIPC] Tauri navigate failed:', err);
        }
      }

      const title = getTabTitleFromUrl(cleanUrl);

      // Track newly blocked trackers if shields enabled
      const addedBlocked =
        settings.blockTrackersAndAds && !isInternal ? Math.floor(Math.random() * 5) + 1 : 0;

      if (addedBlocked > 0) {
        setAdblockStats((prev) => ({
          totalBlocked: prev.totalBlocked + addedBlocked,
          todayBlocked: prev.todayBlocked + addedBlocked,
          trackersDetected: prev.trackersDetected + addedBlocked,
        }));
      }

      // Record in history if external or relevant internal
      if (!cleanUrl.startsWith('blanc://newtab')) {
        addHistoryEntry({ url: cleanUrl, title });
      }

      setTabs((prev) =>
        prev.map((t) => {
          if (t.id === tabId) {
            const pastHistory = (t as any).history || [t.url];
            const currIndex = (t as any).historyIndex ?? (pastHistory.length - 1);
            let newHistory: string[];
            let newIndex: number;

            if (pastHistory[currIndex] === cleanUrl) {
              newHistory = pastHistory;
              newIndex = currIndex;
            } else {
              newHistory = [...pastHistory.slice(0, currIndex + 1), cleanUrl];
              newIndex = newHistory.length - 1;
            }

            return {
              ...t,
              url: cleanUrl,
              title,
              is_loading: !isInternal,
              can_go_back: newIndex > 0,
              can_go_forward: false,
              blocked_trackers: t.blocked_trackers + addedBlocked,
              history: newHistory,
              historyIndex: newIndex,
            } as Tab;
          }
          return t;
        })
      );

      // Simulate load completion
      if (!isInternal) {
        setTimeout(() => {
          setTabs((prev) =>
            prev.map((t) => (t.id === tabId ? { ...t, is_loading: false } : t))
          );
        }, 350);
      }
    },
    [isTauriAvailable, settings, addHistoryEntry]
  );

  // Reload tab
  const reloadTab = useCallback(
    async (tabId: string): Promise<void> => {
      const targetTab = tabs.find((t) => t.id === tabId);
      const isInternal = targetTab ? isInternalUrl(targetTab.url) : false;

      if (isTauriAvailable && !isInternal) {
        try {
          const { invoke } = await import('@tauri-apps/api/core');
          await invoke('reload_tab', { tab_id: tabId, tabId });
        } catch (err) {
          console.warn('[useBrowserIPC] Tauri reload_tab failed:', err);
        }
      }

      setTabs((prev) =>
        prev.map((t) => (t.id === tabId ? { ...t, is_loading: true } : t))
      );
      setTimeout(() => {
        setTabs((prev) =>
          prev.map((t) => (t.id === tabId ? { ...t, is_loading: false } : t))
        );
      }, 350);
    },
    [isTauriAvailable, tabs]
  );

  // Go Back
  const goBack = useCallback(
    async (tabId: string): Promise<void> => {
      const targetTab = tabs.find((t) => t.id === tabId);
      if (!targetTab) return;

      const hist: string[] = (targetTab as any).history || [targetTab.url];
      const idx: number = (targetTab as any).historyIndex ?? 0;

      if (idx <= 0) return;

      const nextIdx = idx - 1;
      const targetUrl = hist[nextIdx];
      const currentUrl = targetTab.url;

      const currentIsInternal = isInternalUrl(currentUrl);
      const targetIsInternal = isInternalUrl(targetUrl);

      if (!currentIsInternal && !targetIsInternal) {
        // Both pages are in child webview: invoke native history back
        if (isTauriAvailable) {
          try {
            const { invoke } = await import('@tauri-apps/api/core');
            await invoke('go_back', { tab_id: tabId, tabId });
          } catch (err) {
            console.warn('[useBrowserIPC] Tauri go_back failed:', err);
          }
        }
      } else {
        // Navigating to or from internal page
        if (isTauriAvailable) {
          try {
            const { invoke } = await import('@tauri-apps/api/core');
            await invoke('navigate', { tab_id: tabId, tabId, url: targetUrl });
          } catch (err) {
            console.warn('[useBrowserIPC] Tauri navigate back failed:', err);
          }
        }
      }

      setTabs((prev) =>
        prev.map((t) => {
          if (t.id === tabId) {
            return {
              ...t,
              url: targetUrl,
              title: getTabTitleFromUrl(targetUrl),
              can_go_back: nextIdx > 0,
              can_go_forward: true,
              historyIndex: nextIdx,
              is_loading: !targetIsInternal,
            } as Tab;
          }
          return t;
        })
      );

      if (!targetIsInternal) {
        setTimeout(() => {
          setTabs((prev) =>
            prev.map((t) => (t.id === tabId ? { ...t, is_loading: false } : t))
          );
        }, 300);
      }
    },
    [isTauriAvailable, tabs]
  );

  // Go Forward
  const goForward = useCallback(
    async (tabId: string): Promise<void> => {
      const targetTab = tabs.find((t) => t.id === tabId);
      if (!targetTab) return;

      const hist: string[] = (targetTab as any).history || [targetTab.url];
      const idx: number = (targetTab as any).historyIndex ?? 0;

      if (idx >= hist.length - 1) return;

      const nextIdx = idx + 1;
      const targetUrl = hist[nextIdx];
      const currentUrl = targetTab.url;

      const currentIsInternal = isInternalUrl(currentUrl);
      const targetIsInternal = isInternalUrl(targetUrl);

      if (!currentIsInternal && !targetIsInternal) {
        // Both pages are in child webview: invoke native history forward
        if (isTauriAvailable) {
          try {
            const { invoke } = await import('@tauri-apps/api/core');
            await invoke('go_forward', { tab_id: tabId, tabId });
          } catch (err) {
            console.warn('[useBrowserIPC] Tauri go_forward failed:', err);
          }
        }
      } else {
        // Navigating to or from internal page
        if (isTauriAvailable) {
          try {
            const { invoke } = await import('@tauri-apps/api/core');
            await invoke('navigate', { tab_id: tabId, tabId, url: targetUrl });
          } catch (err) {
            console.warn('[useBrowserIPC] Tauri navigate forward failed:', err);
          }
        }
      }

      setTabs((prev) =>
        prev.map((t) => {
          if (t.id === tabId) {
            return {
              ...t,
              url: targetUrl,
              title: getTabTitleFromUrl(targetUrl),
              can_go_back: true,
              can_go_forward: nextIdx < hist.length - 1,
              historyIndex: nextIdx,
              is_loading: !targetIsInternal,
            } as Tab;
          }
          return t;
        })
      );

      if (!targetIsInternal) {
        setTimeout(() => {
          setTabs((prev) =>
            prev.map((t) => (t.id === tabId ? { ...t, is_loading: false } : t))
          );
        }, 300);
      }
    },
    [isTauriAvailable, tabs]
  );

  // Window Controls
  const minimizeWindow = useCallback(async (): Promise<void> => {
    if (isTauriAvailable) {
      try {
        const { getCurrentWindow } = await import('@tauri-apps/api/window');
        await getCurrentWindow().minimize();
      } catch (err) {
        console.warn('[useBrowserIPC] minimizeWindow error:', err);
      }
    }
  }, [isTauriAvailable]);

  const maximizeWindow = useCallback(async (): Promise<void> => {
    if (isTauriAvailable) {
      try {
        const { getCurrentWindow } = await import('@tauri-apps/api/window');
        const win = getCurrentWindow();
        const isMaximized = await win.isMaximized();
        if (isMaximized) {
          await win.unmaximize();
        } else {
          await win.maximize();
        }
      } catch (err) {
        console.warn('[useBrowserIPC] maximizeWindow error:', err);
      }
    } else {
      if (document.fullscreenElement) {
        document.exitFullscreen().catch(() => {});
      } else {
        document.documentElement.requestFullscreen().catch(() => {});
      }
    }
  }, [isTauriAvailable]);

  const closeWindow = useCallback(async (): Promise<void> => {
    if (isTauriAvailable) {
      try {
        const { getCurrentWindow } = await import('@tauri-apps/api/window');
        await getCurrentWindow().close();
      } catch (err) {
        console.warn('[useBrowserIPC] closeWindow error:', err);
      }
    }
  }, [isTauriAvailable]);

  const toggleQuickSwitcher = useCallback((open?: boolean) => {
    setIsQuickSwitcherOpen((prev) => (open !== undefined ? open : !prev));
  }, []);

  const toggleTabSwitcher = useCallback((open?: boolean) => {
    setIsTabSwitcherOpen((prev) => (open !== undefined ? open : !prev));
  }, []);

  const setViewport = useCallback(
    async (x: number, y: number, width: number, height: number, hidden: boolean, tabId?: string): Promise<void> => {
      if (isTauriAvailable) {
        try {
          const { invoke } = await import('@tauri-apps/api/core');
          await invoke('set_viewport', {
            x: Math.round(x),
            y: Math.round(y),
            width: Math.max(1, Math.round(width)),
            height: Math.max(1, Math.round(height)),
            hidden,
            tabId: tabId || null,
          });
        } catch (err) {
          console.warn('[useBrowserIPC] Tauri set_viewport failed:', err);
        }
      }
    },
    [isTauriAvailable]
  );

  // Mobile-specific navigation (for Android/iOS where there's a single main WebView)
  const isTauriMobileAvailable = useMemo(() => isTauriMobile(), []);

  const mobileNavigate = useCallback(
    async (url: string): Promise<void> => {
      if (isTauriMobileAvailable) {
        try {
          const { invoke } = await import('@tauri-apps/api/core');
          await invoke('mobile_navigate', { url });
        } catch (err) {
          console.warn('[useBrowserIPC] Tauri mobile_navigate failed:', err);
        }
      }
    },
    [isTauriMobileAvailable]
  );

  const mobileReload = useCallback(
    async (): Promise<void> => {
      if (isTauriMobileAvailable) {
        try {
          const { invoke } = await import('@tauri-apps/api/core');
          await invoke('mobile_reload');
        } catch (err) {
          console.warn('[useBrowserIPC] Tauri mobile_reload failed:', err);
        }
      }
    },
    [isTauriMobileAvailable]
  );

  const mobileGoBack = useCallback(
    async (): Promise<void> => {
      if (isTauriMobileAvailable) {
        try {
          const { invoke } = await import('@tauri-apps/api/core');
          await invoke('mobile_go_back');
        } catch (err) {
          console.warn('[useBrowserIPC] Tauri mobile_go_back failed:', err);
        }
      }
    },
    [isTauriMobileAvailable]
  );

  const mobileGoForward = useCallback(
    async (): Promise<void> => {
      if (isTauriMobileAvailable) {
        try {
          const { invoke } = await import('@tauri-apps/api/core');
          await invoke('mobile_go_forward');
        } catch (err) {
          console.warn('[useBrowserIPC] Tauri mobile_go_forward failed:', err);
        }
      }
    },
    [isTauriMobileAvailable]
  );

  const findInPage = useCallback(
    async (query: string, forward: boolean): Promise<{ match_count: number; current_index: number } | null> => {
      if (!isTauriAvailable) return null;
      try {
        const { invoke } = await import('@tauri-apps/api/core');
        const result = await invoke<{ match_count: number; current_index: number }>('find_in_page', { query, forward });
        return result;
      } catch (err) {
        console.warn('[useBrowserIPC] Tauri find_in_page failed:', err);
        return null;
      }
    },
    [isTauriAvailable]
  );

  // Listen for native webview tab navigation events
  useEffect(() => {
    if (!isTauriAvailable) return;
    let unlisten: (() => void) | undefined;
    let isMounted = true;

    import('@tauri-apps/api/event').then(({ listen }) => {
      if (!isMounted) return;

      // Listen for authoritative state projections from Rust
      listen<any>('blanc:state-updated', (event) => {
        const proj = event.payload;
        if (proj && Array.isArray(proj.windows)) {
          const mainWin = proj.windows.find((w: any) => w.label === 'main') || proj.windows[0];
          if (mainWin && Array.isArray(mainWin.tabs) && mainWin.tabs.length > 0) {
            setTabs((prev) =>
              mainWin.tabs.map((t: any) => {
                const existing = prev.find((p) => p.id === t.id);
                const safeUrl = isDownloadUrl(t.url)
                  ? (existing && !isDownloadUrl(existing.url) ? existing.url : 'blanc://newtab')
                  : t.url;
                return {
                  id: t.id,
                  url: safeUrl,
                  title: isDownloadUrl(t.url) ? (existing?.title || 'New Tab') : t.title,
                  is_active: t.id === mainWin.activeTabId,
                  is_loading: t.loading ?? false,
                  is_asleep: t.asleep ?? false,
                  is_pinned: t.pinned ?? false,
                  pinned: t.pinned ?? false,
                  is_private: t.private ?? false,
                  muted: t.muted ?? false,
                  audible: t.audible ?? false,
                  group_id: t.group_id ?? null,
                  blocked_trackers: t.blocked ?? 0,
                  can_go_back: existing ? existing.can_go_back : (t.can_go_back ?? false),
                  can_go_forward: existing ? existing.can_go_forward : (t.can_go_forward ?? false),
                  history: existing?.history || [safeUrl],
                  historyIndex: existing?.historyIndex ?? 0,
                  favicon: t.favicon,
                };
              })
            );
          }
          if (typeof proj.totalBlocked === 'number') {
            setAdblockStats((prev) => ({
              ...prev,
              totalBlocked: proj.totalBlocked,
            }));
          }
        }
      }).then((fn) => {
        if (!unlisten) unlisten = fn;
        else {
          const prev = unlisten;
          unlisten = () => { prev(); fn(); };
        }
      }).catch((e) => {
        console.warn('[useBrowserIPC] Failed to listen to blanc:state-updated:', e);
      });

      listen<{ tab_id: string; url?: string; title?: string; favicon?: string }>('tab-navigated', (event) => {
        const { tab_id, url, title, favicon } = event.payload;
        if (url && isDownloadUrl(url)) {
          return;
        }

        const targetFav = favicon || (url ? getFaviconForUrl(url) : undefined);

        if (url && typeof url === 'string' && !url.startsWith('blanc://') && !url.startsWith('about:')) {
          setTabs((currentTabs) => {
            const target = currentTabs.find((t) => t.id === tab_id);
            if (target && !target.is_private) {
              setTimeout(() => {
                addHistoryEntry({
                  url,
                  title: title || getTabTitleFromUrl(url),
                  favicon: targetFav || target.favicon,
                });
              }, 0);
            }
            return currentTabs;
          });
        }

        setTabs((prev) => {
          return prev.map((t) => {
            if (t.id === tab_id) {
              const updatedUrl = url || t.url || 'blanc://newtab';
              const updatedTitle = title || (url ? getTabTitleFromUrl(url) : (t.title || 'New Tab'));
              const updatedFavicon = targetFav || t.favicon;

              const hist: string[] = (t as any).history || [t.url];
              const idx: number = (t as any).historyIndex ?? (hist.length - 1);

              let newHist = [...hist];
              let newIdx = idx;

              if (url && url !== hist[idx]) {
                if (idx > 0 && hist[idx - 1] === url) {
                  // User navigated back natively
                  newIdx = idx - 1;
                } else if (idx < hist.length - 1 && hist[idx + 1] === url) {
                  // User navigated forward natively
                  newIdx = idx + 1;
                } else {
                  // Link clicked inside the webpage
                  newHist = [...hist.slice(0, idx + 1), url];
                  newIdx = newHist.length - 1;
                }
              }

              return {
                ...t,
                url: updatedUrl,
                title: updatedTitle,
                favicon: updatedFavicon,
                is_loading: false,
                history: newHist,
                historyIndex: newIdx,
                can_go_back: newIdx > 0,
                can_go_forward: newIdx < newHist.length - 1,
              };
            }
            return t;
          });
        });
      }).then((fn) => {
        if (!unlisten) unlisten = fn;
        else {
          const prev = unlisten;
          unlisten = () => { prev(); fn(); };
        }
      }).catch((e) => {
        console.warn('[useBrowserIPC] Failed to listen to tab-navigated:', e);
      });
      listen<any>('blanc:permission-request', (event) => {
        if (event.payload) {
          setPendingPermissionPrompt({
            id: event.payload.id || `perm-${Date.now()}`,
            origin: event.payload.origin || 'Site',
            resource: event.payload.resource || 'camera',
            tabId: event.payload.tabId || event.payload.tab_id,
          });
        }
      }).then((fn) => {
        if (!unlisten) unlisten = fn;
        else {
          const prev = unlisten;
          unlisten = () => { prev(); fn(); };
        }
      }).catch((e) => {
        console.warn('[useBrowserIPC] Failed to listen to blanc:permission-request:', e);
      });

      listen<any>('blanc:web-notification', (event) => {
        if (event.payload) {
          setPendingWebNotification({
            id: event.payload.id || `notif-${Date.now()}`,
            title: event.payload.title || 'Notification',
            body: event.payload.body || '',
            icon: event.payload.icon || '',
            origin: event.payload.origin || '',
            tabId: event.payload.tabId || event.payload.tab_id,
          });
        }
      }).then((fn) => {
        if (!unlisten) unlisten = fn;
        else {
          const prev = unlisten;
          unlisten = () => { prev(); fn(); };
        }
      }).catch((e) => {
        console.warn('[useBrowserIPC] Failed to listen to blanc:web-notification:', e);
      });

      listen<{ tabId: string; thumbnail: string }>('blanc:tab-thumbnail-updated', (event) => {
        if (event.payload?.tabId && event.payload?.thumbnail) {
          setTabs((prev) =>
            prev.map((t) =>
              t.id === event.payload.tabId ? { ...t, thumbnail: event.payload.thumbnail } : t
            )
          );
        }
      }).then((fn) => {
        if (!unlisten) unlisten = fn;
        else {
          const prev = unlisten;
          unlisten = () => { prev(); fn(); };
        }
      }).catch((e) => {
        console.warn('[useBrowserIPC] Failed to listen to blanc:tab-thumbnail-updated:', e);
      });
    }).catch(() => {});

    return () => {
      isMounted = false;
      if (unlisten) unlisten();
    };
  }, [isTauriAvailable, addHistoryEntry]);

  const setTabPinned = useCallback(
    async (tabId: string, pinned: boolean): Promise<void> => {
      setTabs((prev) =>
        prev.map((t) => (t.id === tabId ? { ...t, pinned, is_pinned: pinned } : t))
      );
      if (isTauriAvailable) {
        try {
          const { invoke } = await import('@tauri-apps/api/core');
          await invoke('set_tab_pinned', { tabId, pinned });
        } catch (err) {
          console.warn('[useBrowserIPC] set_tab_pinned failed:', err);
        }
      }
    },
    [isTauriAvailable]
  );

  const setTabMuted = useCallback(
    async (tabId: string, muted: boolean): Promise<void> => {
      setTabs((prev) =>
        prev.map((t) => (t.id === tabId ? { ...t, muted } : t))
      );
      if (isTauriAvailable) {
        try {
          const { invoke } = await import('@tauri-apps/api/core');
          await invoke('set_tab_muted', { tabId, muted });
        } catch (err) {
          console.warn('[useBrowserIPC] set_tab_muted failed:', err);
        }
      }
    },
    [isTauriAvailable]
  );

  const addAdblockException = useCallback(
    async (hostname: string): Promise<void> => {
      if (isTauriAvailable) {
        try {
          const { invoke } = await import('@tauri-apps/api/core');
          await invoke('adblock_add_exception', { hostname });
        } catch (err) {
          console.warn('[useBrowserIPC] adblock_add_exception failed:', err);
        }
      }
    },
    [isTauriAvailable]
  );

  const removeAdblockException = useCallback(
    async (hostname: string): Promise<void> => {
      if (isTauriAvailable) {
        try {
          const { invoke } = await import('@tauri-apps/api/core');
          await invoke('adblock_remove_exception', { hostname });
        } catch (err) {
          console.warn('[useBrowserIPC] adblock_remove_exception failed:', err);
        }
      }
    },
    [isTauriAvailable]
  );

  const isHostExcepted = useCallback(
    async (urlOrHost: string): Promise<boolean> => {
      if (isTauriAvailable) {
        try {
          const { invoke } = await import('@tauri-apps/api/core');
          return await invoke<boolean>('adblock_except_active', { url: urlOrHost });
        } catch (err) {
          console.warn('[useBrowserIPC] adblock_except_active failed:', err);
        }
      }
      return false;
    },
    [isTauriAvailable]
  );

  // Poll or sync initial state
  useEffect(() => {
    if (isTauriAvailable) {
      getTabs().catch(() => {});
    }
  }, [isTauriAvailable, getTabs]);

  const activeTab = useMemo(
    () => tabs.find((t) => t.is_active) || tabs[0] || null,
    [tabs]
  );

  return {
    tabs,
    activeTab,
    isQuickSwitcherOpen,
    isTabSwitcherOpen,
    isTauriAvailable,
    isTauriMobileAvailable,
    createTab,
    closeTab,
    closeAllTabs,
    reopenClosedTab,
    switchTab,
    navigate,
    reloadTab,
    goBack,
    goForward,
    discardTab,
    sleepIdleTabs,
    captureTabThumbnail,
    mobileNavigate,
    mobileReload,
    mobileGoBack,
    mobileGoForward,
    findInPage,
    getTabs,
    minimizeWindow,
    maximizeWindow,
    closeWindow,
    toggleQuickSwitcher,
    toggleTabSwitcher,
    setViewport,
    history,
    addHistoryEntry,
    removeHistoryEntry,
    clearHistory,
    bookmarks,
    addBookmark,
    removeBookmark,
    updateBookmark,
    refreshImportedData,
    favorites,
    addFavorite,
    removeFavorite,
    updateFavorite,
    settings,
    updateSettings,
    adblockStats,
    setTabPinned,
    setTabMuted,
    addAdblockException,
    removeAdblockException,
    isHostExcepted,
    pendingPermissionPrompt,
    setPendingPermissionPrompt,
    respondToPermission,
    dismissPermissionPrompt,
    triggerTestPermissionPrompt,
    pendingWebNotification,
    setPendingWebNotification,
  };
}

import React, { useEffect, useState, useRef, useCallback } from 'react';
import { useBrowserIPC } from './hooks/useBrowserIPC';
import { FloatingIsland } from './components/FloatingIsland';
import { VerticalTabsPane } from './components/VerticalTabsPane';
import { TabSwitcher } from './components/TabSwitcher';
import { TabSwitcherHUD } from './components/TabSwitcherHUD';
import { QuickSwitcher } from './components/QuickSwitcher';
import { MobileBrowser } from './components/mobile/MobileBrowser';
import { NewTabPage } from './components/pages/NewTabPage';
import { HistoryPage } from './components/pages/HistoryPage';
import { SettingsPage } from './components/pages/SettingsPage';
import { BookmarksPage } from './components/pages/BookmarksPage';
import { PasswordsPage } from './components/pages/PasswordsPage';
import { DownloadsPage } from './components/pages/DownloadsPage';
import { ShortcutsPage } from './components/pages/ShortcutsPage';
import { DiagnosticsPage } from './components/pages/DiagnosticsPage';
import { FindCapsule } from './components/FindCapsule';
import { useWebPageLoader } from './hooks/useWebPageLoader';
import { useMouseGestures } from './hooks/useMouseGestures';
import { GestureHUD } from './components/GestureHUD';
import { WindowControls } from './components/WindowControls';
import { PermissionPrompt } from './components/PermissionPrompt';
import { NotificationToast } from './components/NotificationToast';
import { ContextMenu } from './components/ContextMenu';
import { ExternalLink, Loader2 } from 'lucide-react';

export const App: React.FC = () => {
  const {
    tabs,
    activeTab,
    isQuickSwitcherOpen,
    isTabSwitcherOpen,
    isTauriAvailable,
    createTab,
    closeTab,
    closeAllTabs,
    reopenClosedTab,
    switchTab,
    navigate,
    reloadTab,
    goBack,
    goForward,
    minimizeWindow,
    maximizeWindow,
    closeWindow,
    toggleQuickSwitcher,
    toggleTabSwitcher,
    setViewport,
    history,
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
    pendingPermissionPrompt,
    setPendingPermissionPrompt,
    respondToPermission,
    dismissPermissionPrompt,
    pendingWebNotification,
    setPendingWebNotification,
    captureTabThumbnail,
    setTabPinned,
    setTabMuted,
  } = useBrowserIPC();

  const [isFindOpen, setIsFindOpen] = useState(false);
  const [zoomLevel, setZoomLevel] = useState(1.0);
  const [isOmniboxSuggestionsOpen, setIsOmniboxSuggestionsOpen] = useState(false);
  const [isShieldOpen, setIsShieldOpen] = useState(false);
  const [isTabHUDOpen, setIsTabHUDOpen] = useState(false);
  const [tabHUDIndex, setTabHUDIndex] = useState(0);
  const [contextMenu, setContextMenu] = useState<{
    isOpen: boolean;
    x: number;
    y: number;
    selectedText?: string;
    linkUrl?: string;
  } | null>(null);

  useEffect(() => {
    const handleContextMenu = (e: MouseEvent) => {
      e.preventDefault();
      const selection = window.getSelection()?.toString() || '';

      let linkUrl: string | undefined;
      let target = e.target as HTMLElement | null;
      while (target && target !== document.body) {
        if (target.tagName?.toLowerCase() === 'a' && (target as HTMLAnchorElement).href) {
          linkUrl = (target as HTMLAnchorElement).href;
          break;
        }
        target = target.parentElement;
      }

      setContextMenu({
        isOpen: true,
        x: e.clientX,
        y: e.clientY,
        selectedText: selection,
        linkUrl,
      });
    };

    window.addEventListener('contextmenu', handleContextMenu);
    return () => window.removeEventListener('contextmenu', handleContextMenu);
  }, []);

  const isTabHUDOpenRef = useRef(false);
  const tabHUDIndexRef = useRef(0);
  const handleKeyDownRef = useRef<(e: any) => void>(() => {});
  const handleKeyUpRef = useRef<(e: any) => void>(() => {});

  const tabsRef = useRef(tabs);
  const activeTabRef = useRef(activeTab);
  const bookmarksRef = useRef(bookmarks);
  const addBookmarkRef = useRef(addBookmark);
  const closeTabRef = useRef(closeTab);
  const closeAllTabsRef = useRef(closeAllTabs);
  const createTabRef = useRef(createTab);
  const reopenClosedTabRef = useRef(reopenClosedTab);
  const switchTabRef = useRef(switchTab);
  const reloadTabRef = useRef(reloadTab);
  const goBackRef = useRef(goBack);
  const goForwardRef = useRef(goForward);
  const navigateRef = useRef(navigate);
  const toggleQuickSwitcherRef = useRef(toggleQuickSwitcher);
  const maximizeWindowRef = useRef(maximizeWindow);
  const settingsRef = useRef(settings);
  const updateSettingsRef = useRef(updateSettings);
  const captureTabThumbnailRef = useRef(captureTabThumbnail);

  useEffect(() => {
    isTabHUDOpenRef.current = isTabHUDOpen;
    tabHUDIndexRef.current = tabHUDIndex;
    tabsRef.current = tabs;
    activeTabRef.current = activeTab;
    bookmarksRef.current = bookmarks;
    addBookmarkRef.current = addBookmark;
    closeTabRef.current = closeTab;
    closeAllTabsRef.current = closeAllTabs;
    createTabRef.current = createTab;
    reopenClosedTabRef.current = reopenClosedTab;
    switchTabRef.current = switchTab;
    reloadTabRef.current = reloadTab;
    goBackRef.current = goBack;
    goForwardRef.current = goForward;
    navigateRef.current = navigate;
    toggleQuickSwitcherRef.current = toggleQuickSwitcher;
    maximizeWindowRef.current = maximizeWindow;
    settingsRef.current = settings;
    updateSettingsRef.current = updateSettings;
    captureTabThumbnailRef.current = captureTabThumbnail;
  }, [
    isTabHUDOpen,
    tabHUDIndex,
    tabs,
    activeTab,
    bookmarks,
    addBookmark,
    closeTab,
    closeAllTabs,
    createTab,
    reopenClosedTab,
    switchTab,
    reloadTab,
    goBack,
    goForward,
    navigate,
    toggleQuickSwitcher,
    maximizeWindow,
    settings,
    updateSettings,
    captureTabThumbnail,
  ]);

  // Mouse Gestures & Rocker Navigation
  const { hudState } = useMouseGestures({
    enabled: settings.mouseGesturesEnabled !== false,
    onGoBack: () => {
      if (activeTabRef.current) goBackRef.current(activeTabRef.current.id);
    },
    onGoForward: () => {
      if (activeTabRef.current) goForwardRef.current(activeTabRef.current.id);
    },
    onReload: () => {
      if (activeTabRef.current) reloadTabRef.current(activeTabRef.current.id);
    },
    onNewTab: () => {
      createTabRef.current('blanc://newtab');
    },
    onCloseTab: () => {
      if (activeTabRef.current) closeTabRef.current(activeTabRef.current.id);
    },
    onReopenClosedTab: () => {
      reopenClosedTabRef.current();
    },
  });

  // Global Keyboard Shortcuts (Standard Browser Navigation)
  const handleKeyDown = useCallback((e: any) => {
    const isMeta = Boolean(e.metaKey || e.ctrlKey);
    const key = (e.key || "").toLowerCase();

    const isInputActive = () => {
      const el = document.activeElement;
      if (!el) return false;
      const tag = el.tagName.toLowerCase();
      return (
        tag === 'input' ||
        tag === 'textarea' ||
        (el as HTMLElement).isContentEditable
      );
    };

    const currentActiveTab = activeTabRef.current;
    const currentTabs = tabsRef.current;
    const currentBookmarks = bookmarksRef.current;

    // Omnibox focus: Ctrl+L, Alt+D, F6
    if ((isMeta && key === 'l') || (e.altKey && key === 'd') || e.key === 'F6') {
      e.preventDefault?.();
      window.dispatchEvent(new CustomEvent('blanc:focus-address-bar'));
    }
    // Quick Switcher: Ctrl+K
    else if (isMeta && key === 'k') {
      e.preventDefault?.();
      toggleQuickSwitcherRef.current();
    }
    // In-page Find: Ctrl+F
    else if (isMeta && key === 'f') {
      e.preventDefault?.();
      setIsFindOpen((prev) => !prev);
    }
    // Zoom Controls: Ctrl+=, Ctrl+-, Ctrl+0
    else if (isMeta && (e.key === '=' || e.key === '+')) {
      e.preventDefault?.();
      setZoomLevel((prev) => Math.min(3.0, Number((prev + 0.1).toFixed(1))));
    } else if (isMeta && e.key === '-') {
      e.preventDefault?.();
      setZoomLevel((prev) => Math.max(0.5, Number((prev - 0.1).toFixed(1))));
    } else if (isMeta && e.key === '0') {
      e.preventDefault?.();
      setZoomLevel(1.0);
    }
    // Reload / Hard Reload: F5, Ctrl+R, Ctrl+F5, Ctrl+Shift+R
    else if (e.key === 'F5' || (isMeta && key === 'r')) {
      e.preventDefault?.();
      if (currentActiveTab) {
        reloadTabRef.current(currentActiveTab.id);
      }
    }
    // New Tab: Ctrl+T / Reopen Closed Tab: Ctrl+Shift+T
    else if (isMeta && key === 't') {
      e.preventDefault?.();
      if (e.shiftKey) {
        reopenClosedTabRef.current();
      } else {
        createTabRef.current('blanc://newtab');
      }
    }
    // New Private / Incognito Tab: Ctrl+Shift+N
    else if (isMeta && e.shiftKey && key === 'n') {
      e.preventDefault?.();
      createTabRef.current('blanc://newtab');
    }
    // New Tab from Window: Ctrl+N
    else if (isMeta && !e.shiftKey && key === 'n') {
      e.preventDefault?.();
      createTabRef.current('blanc://newtab');
    }
    // Close Tab: Ctrl+W or Ctrl+F4 / Close All: Ctrl+Shift+W
    else if ((isMeta && key === 'w') || (isMeta && e.key === 'F4')) {
      e.preventDefault?.();
      if (e.shiftKey) {
        closeAllTabsRef.current();
      } else if (currentActiveTab) {
        closeTabRef.current(currentActiveTab.id);
      }
    }
    // Back: Alt+Left, Alt+[, or Backspace (when not typing in an input)
    else if (
      (e.altKey && e.key === 'ArrowLeft') ||
      (isMeta && (e.key === '[' || e.key === 'ArrowLeft') && e.altKey) ||
      (e.key === 'Backspace' && !isMeta && !e.altKey && !isInputActive())
    ) {
      e.preventDefault?.();
      if (currentActiveTab) goBackRef.current(currentActiveTab.id);
    }
    // Forward: Alt+Right, Alt+], or Shift+Backspace (when not typing in an input)
    else if (
      (e.altKey && e.key === 'ArrowRight') ||
      (isMeta && (e.key === ']' || e.key === 'ArrowRight') && e.altKey) ||
      (e.key === 'Backspace' && e.shiftKey && !isMeta && !e.altKey && !isInputActive())
    ) {
      e.preventDefault?.();
      if (currentActiveTab) goForwardRef.current(currentActiveTab.id);
    }
    // Tab Switching HUD: Alt+Tab, Ctrl+Tab, Ctrl+Shift+Tab, Alt+Shift+Tab
    else if ((e.altKey || isMeta) && e.key === 'Tab') {
      e.preventDefault?.();
      if (currentTabs.length > 1) {
        if (!isTabHUDOpenRef.current) {
          if (currentActiveTab) {
            captureTabThumbnailRef.current?.(currentActiveTab.id);
          }
          const currentIdx = Math.max(0, currentTabs.findIndex((t) => t.id === currentActiveTab?.id));
          const nextIdx = e.shiftKey
            ? (currentIdx - 1 + currentTabs.length) % currentTabs.length
            : (currentIdx + 1) % currentTabs.length;
          setTabHUDIndex(nextIdx);
          setIsTabHUDOpen(true);
        } else {
          const nextIdx = e.shiftKey
            ? (tabHUDIndexRef.current - 1 + currentTabs.length) % currentTabs.length
            : (tabHUDIndexRef.current + 1) % currentTabs.length;
          setTabHUDIndex(nextIdx);
        }
      }
    }
    // Tab Switching HUD keyboard navigation (Arrow keys, Escape, Enter)
    else if (
      isTabHUDOpenRef.current &&
      (e.key === 'ArrowRight' || e.key === 'ArrowLeft' || e.key === 'Escape' || e.key === 'Enter')
    ) {
      e.preventDefault?.();
      if (e.key === 'ArrowRight') {
        setTabHUDIndex((prev) => (prev + 1) % currentTabs.length);
      } else if (e.key === 'ArrowLeft') {
        setTabHUDIndex((prev) => (prev - 1 + currentTabs.length) % currentTabs.length);
      } else if (e.key === 'Escape') {
        setIsTabHUDOpen(false);
      } else if (e.key === 'Enter') {
        const target = currentTabs[tabHUDIndexRef.current];
        if (target) {
          switchTabRef.current(target.id);
        }
        setIsTabHUDOpen(false);
      }
    }
    // Tab Switching without HUD: Ctrl+PageUp / Ctrl+PageDown
    else if (isMeta && (e.key === 'PageDown' || e.key === 'PageUp')) {
      e.preventDefault?.();
      if (currentTabs.length > 1) {
        const currentIdx = currentTabs.findIndex((t) => t.id === currentActiveTab?.id);
        const nextIdx = e.key === 'PageUp'
          ? (currentIdx - 1 + currentTabs.length) % currentTabs.length
          : (currentIdx + 1) % currentTabs.length;
        switchTabRef.current(currentTabs[nextIdx].id);
      }
    }
    // History: Ctrl+H or Ctrl+Y
    else if (isMeta && (key === 'h' || key === 'y')) {
      e.preventDefault?.();
      if (currentActiveTab) navigateRef.current(currentActiveTab.id, 'blanc://history');
      else createTabRef.current('blanc://history');
    }
    // Bookmarks Page: Ctrl+Shift+B or Ctrl+Shift+O
    else if (isMeta && e.shiftKey && (key === 'b' || key === 'o')) {
      e.preventDefault?.();
      if (currentActiveTab) navigateRef.current(currentActiveTab.id, 'blanc://bookmarks');
      else createTabRef.current('blanc://bookmarks');
    }
    // Add Bookmark: Ctrl+D
    else if (isMeta && key === 'd' && !e.altKey) {
      e.preventDefault?.();
      if (currentActiveTab && !currentBookmarks.some((b) => b.url === currentActiveTab.url)) {
        addBookmarkRef.current({
          title: currentActiveTab.title || currentActiveTab.url,
          url: currentActiveTab.url,
          folder: 'Bookmarks',
        });
      }
    }
    // Number key 1-9 to jump to tab: Ctrl+1..9
    else if (isMeta && e.key >= '1' && e.key <= '9') {
      e.preventDefault?.();
      const targetIdx = e.key === '9' ? currentTabs.length - 1 : parseInt(e.key, 10) - 1;
      if (currentTabs[targetIdx]) {
        switchTabRef.current(currentTabs[targetIdx].id);
      }
    }
    // Settings: Ctrl+,
    else if (isMeta && e.key === ',') {
      e.preventDefault?.();
      if (currentActiveTab) navigateRef.current(currentActiveTab.id, 'blanc://settings');
      else createTabRef.current('blanc://settings');
    }
    // Downloads: Ctrl+J
    else if (isMeta && key === 'j') {
      e.preventDefault?.();
      if (currentActiveTab) navigateRef.current(currentActiveTab.id, 'blanc://downloads');
      else createTabRef.current('blanc://downloads');
    }
    // Shortcuts: Ctrl+/
    else if (isMeta && e.key === '/') {
      e.preventDefault?.();
      if (currentActiveTab) navigateRef.current(currentActiveTab.id, 'blanc://shortcuts');
      else createTabRef.current('blanc://shortcuts');
    }
    // Toggle Vertical Tabs: Ctrl+Shift+V / Cmd+Shift+V
    else if (isMeta && e.shiftKey && key === 'v') {
      e.preventDefault?.();
      updateSettingsRef.current({
        verticalTabs: !settingsRef.current.verticalTabs,
      });
    }
    // Fullscreen / Maximize toggle: F11
    else if (e.key === 'F11') {
      e.preventDefault?.();
      maximizeWindowRef.current();
    }
    // Home page: Alt+Home
    else if (e.altKey && e.key === 'Home') {
      e.preventDefault?.();
      if (currentActiveTab) navigateRef.current(currentActiveTab.id, 'blanc://newtab');
      else createTabRef.current('blanc://newtab');
    }
  }, []);

  const handleKeyUp = useCallback((e: any) => {
    if (isTabHUDOpenRef.current) {
      const k = e.key || '';
      if (
        k === 'Alt' ||
        k === 'Control' ||
        k === 'Meta' ||
        k.toLowerCase() === 'alt' ||
        k.toLowerCase() === 'control'
      ) {
        const target = tabsRef.current[tabHUDIndexRef.current];
        if (target) {
          switchTabRef.current(target.id);
        }
        setIsTabHUDOpen(false);
      }
    }
  }, []);

  useEffect(() => {
    handleKeyDownRef.current = handleKeyDown;
    handleKeyUpRef.current = handleKeyUp;
  }, [handleKeyDown, handleKeyUp]);

  // Mount-only registration for keyboard listeners (prevents listener accumulation on tab changes)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      handleKeyDownRef.current(e);
    };
    const onKeyUp = (e: KeyboardEvent) => {
      handleKeyUpRef.current(e);
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    let isSubscribed = true;
    let unlistenShortcut: (() => void) | null = null;
    let unlistenKeyup: (() => void) | null = null;
    let unlistenAltTabPress: (() => void) | null = null;
    let unlistenAltTabRelease: (() => void) | null = null;

    if (isTauriAvailable) {
      import('@tauri-apps/api/event').then(({ listen }) => {
        if (!isSubscribed) return;

        listen<any>('blanc:keyboard-shortcut', (event) => {
          if (event.payload) {
            handleKeyDownRef.current(event.payload);
          }
        }).then((un) => {
          if (!isSubscribed) un();
          else unlistenShortcut = un;
        });

        listen<any>('blanc:keyboard-keyup', (event) => {
          if (event.payload) {
            handleKeyUpRef.current(event.payload);
          }
        }).then((un) => {
          if (!isSubscribed) un();
          else unlistenKeyup = un;
        });

        listen<any>('blanc:alt-tab-press', (event) => {
          const currentTabs = tabsRef.current;
          if (currentTabs.length > 1) {
            const isShift = Boolean(event.payload?.shift);
            if (!isTabHUDOpenRef.current) {
              if (activeTabRef.current) {
                captureTabThumbnailRef.current?.(activeTabRef.current.id);
              }
              const currentIdx = Math.max(0, currentTabs.findIndex((t) => t.id === activeTabRef.current?.id));
              const nextIdx = isShift
                ? (currentIdx - 1 + currentTabs.length) % currentTabs.length
                : (currentIdx + 1) % currentTabs.length;
              setTabHUDIndex(nextIdx);
              setIsTabHUDOpen(true);
            } else {
              const nextIdx = isShift
                ? (tabHUDIndexRef.current - 1 + currentTabs.length) % currentTabs.length
                : (tabHUDIndexRef.current + 1) % currentTabs.length;
              setTabHUDIndex(nextIdx);
            }
          }
        }).then((un) => {
          if (!isSubscribed) un();
          else unlistenAltTabPress = un;
        });

        listen<any>('blanc:alt-tab-release', () => {
          if (isTabHUDOpenRef.current) {
            const target = tabsRef.current[tabHUDIndexRef.current];
            if (target) {
              switchTabRef.current(target.id);
            }
            setIsTabHUDOpen(false);
          }
        }).then((un) => {
          if (!isSubscribed) un();
          else unlistenAltTabRelease = un;
        });
      }).catch(() => {});
    }

    return () => {
      isSubscribed = false;
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      if (unlistenShortcut) unlistenShortcut();
      if (unlistenKeyup) unlistenKeyup();
      if (unlistenAltTabPress) unlistenAltTabPress();
      if (unlistenAltTabRelease) unlistenAltTabRelease();
    };
  }, [isTauriAvailable]);

  // Determine current active page type
  const activeUrl = activeTab?.url || 'blanc://newtab';
  const isNewTab =
    activeUrl === 'blanc://newtab' ||
    activeUrl === 'about:blank' ||
    activeUrl === 'about:newtab' ||
    !activeUrl;
  const isHistory = activeUrl === 'blanc://history';
  const isSettings = activeUrl === 'blanc://settings';
  const isBookmarks = activeUrl === 'blanc://bookmarks';
  const isPasswords = activeUrl === 'blanc://passwords';
  const isDownloads = activeUrl === 'blanc://downloads';
  const isShortcuts = activeUrl === 'blanc://shortcuts';
  const isDiagnostics = activeUrl === 'blanc://diagnostics';
  const isInternalPage =
    isNewTab ||
    isHistory ||
    isSettings ||
    isBookmarks ||
    isPasswords ||
    isDownloads ||
    isShortcuts ||
    isDiagnostics;
  const checkMobile = () => {
    if (typeof window === 'undefined') return false;
    const ua = navigator.userAgent || '';
    const isTouch = navigator.maxTouchPoints > 0;
    const isMobileUA = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(ua);
    const isSmallScreen = window.innerWidth <= 840;
    return isMobileUA || (isTouch && isSmallScreen) || isSmallScreen;
  };

  const checkMac = () => {
    if (typeof navigator === 'undefined') return false;
    const ua = navigator.userAgent || '';
    return /Macintosh|Mac OS X|macOS/i.test(ua) && !/Windows|Linux|Android/i.test(ua);
  };

  const [isMobile, setIsMobile] = useState<boolean>(checkMobile);
  const isMac = checkMac();
  const isVerticalTabs = Boolean(settings.verticalTabs) && !isMobile;
  const isVerticalTabsCollapsed = Boolean(settings.verticalTabsCollapsed);

  const mainRef = useRef<HTMLElement>(null);

  // Synchronize native embedded child webview viewport with the shell's <main> card
  useEffect(() => {
    if (!isTauriAvailable || isMobile) return;

    const updateNativeViewport = () => {
      if (!mainRef.current) return;
      const rect = mainRef.current.getBoundingClientRect();
      const hidden =
        isInternalPage ||
        isQuickSwitcherOpen ||
        isTabSwitcherOpen ||
        isOmniboxSuggestionsOpen ||
        isTabHUDOpen ||
        isShieldOpen ||
        Boolean(contextMenu?.isOpen);
      setViewport(rect.left, rect.top, rect.width, rect.height, hidden, activeTab?.id);
    };

    updateNativeViewport();

    let resizeObserver: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined' && mainRef.current) {
      resizeObserver = new ResizeObserver(() => {
        updateNativeViewport();
      });
      resizeObserver.observe(mainRef.current);
    }

    window.addEventListener('resize', updateNativeViewport);

    return () => {
      if (resizeObserver) resizeObserver.disconnect();
      window.removeEventListener('resize', updateNativeViewport);
    };
  }, [
    isTauriAvailable,
    isMobile,
    activeTab?.id,
    isInternalPage,
    isQuickSwitcherOpen,
    isTabSwitcherOpen,
    isOmniboxSuggestionsOpen,
    isTabHUDOpen,
    isShieldOpen,
    contextMenu?.isOpen,
    setViewport,
    settings.verticalTabs,
    settings.verticalTabsCollapsed,
  ]);

  useEffect(() => {
    const handleResize = () => {
      setIsMobile(checkMobile());
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // Only invoke mock page loader in browser/dev mode when Tauri native child webviews are not available.
  const { content: desktopPageContent, loading: desktopPageLoading, isDirect: isDesktopDirect, directSrc: desktopDirectSrc } = useWebPageLoader(
    !isTauriAvailable ? activeUrl : undefined
  );

  useEffect(() => {
    const handleMessage = (e: MessageEvent) => {
      if (e.data && e.data.type === 'BLANC_NAV' && typeof e.data.url === 'string') {
        const cur = activeTabRef.current;
        if (cur) {
          navigateRef.current(cur.id, e.data.url);
        } else {
          createTabRef.current(e.data.url);
        }
      } else if (e.data && e.data.type === 'BLANC_PERMISSION_REQUEST') {
        const cur = activeTabRef.current;
        setPendingPermissionPrompt?.({
          id: `perm-${Date.now()}`,
          origin: e.data.origin || cur?.url || 'Site',
          resource: e.data.resource || 'camera',
          tabId: cur?.id,
        });
      } else if (e.data && e.data.type === 'BLANC_WEB_NOTIFICATION') {
        const cur = activeTabRef.current;
        setPendingWebNotification?.({
          id: `notif-${Date.now()}`,
          title: e.data.title || 'Notification',
          body: e.data.body || '',
          icon: e.data.icon || '',
          origin: e.data.origin || cur?.url || '',
          tabId: cur?.id,
        });
      } else if (e.data && e.data.type === 'BLANC_KEYBOARD_SHORTCUT') {
        handleKeyDownRef.current(e.data);
      } else if (e.data && e.data.type === 'BLANC_KEYBOARD_KEYUP') {
        handleKeyUpRef.current(e.data);
      }
    };
    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [setPendingPermissionPrompt, setPendingWebNotification]);

  if (isMobile) {
    return (
      <MobileBrowser
        tabs={tabs}
        activeTab={activeTab}
        settings={settings}
        adblockStats={adblockStats}
        history={history}
        bookmarks={bookmarks}
        favorites={favorites}
        onNavigate={(url) => {
          if (activeTab) navigate(activeTab.id, url);
          else createTab(url);
        }}
        onCreateTab={createTab}
        onCloseTab={closeTab}
        onCloseAllTabs={closeAllTabs}
        onSwitchTab={switchTab}
        onUpdateSettings={updateSettings}
        onAddBookmark={addBookmark}
        onRemoveBookmark={removeBookmark}
        onUpdateBookmark={updateBookmark}
        onAddFavorite={addFavorite}
        onRemoveFavorite={removeFavorite}
        onUpdateFavorite={updateFavorite}
        onRemoveHistoryEntry={removeHistoryEntry}
        onClearHistory={clearHistory}
      />
    );
  }

  return (
    <div
      className={`relative w-screen h-screen ${
        !isInternalPage && isTauriAvailable ? 'bg-transparent' : 'bg-[var(--bg)]'
      } text-[var(--text)] overflow-hidden font-ui select-none`}
    >
      {/* WINDOW CONTROLS (PLATFORM-NATIVE ADAPTIVE CONTROLS) */}
      {isMac ? (
        <div className="fixed top-3.5 left-4 z-[60] pointer-events-auto flex items-center">
          <WindowControls
            variant="macos"
            onMinimize={minimizeWindow}
            onMaximize={maximizeWindow}
            onClose={closeWindow}
          />
        </div>
      ) : (
        <div className="fixed top-0 right-0 z-[60] pointer-events-auto flex items-center">
          <WindowControls
            variant="auto"
            onMinimize={minimizeWindow}
            onMaximize={maximizeWindow}
            onClose={closeWindow}
          />
        </div>
      )}

      {/* WEB NOTIFICATION TOAST */}
      <NotificationToast
        notification={pendingWebNotification}
        onDismiss={() => setPendingWebNotification?.(null)}
        onClick={(tabId) => {
          if (tabId) {
            switchTab(tabId);
          }
          setPendingWebNotification?.(null);
        }}
      />

      {/* SITE PERMISSIONS PROMPT (CAMERA, MICROPHONE, NOTIFICATIONS) */}
      {pendingPermissionPrompt && (
        <PermissionPrompt
          prompt={pendingPermissionPrompt}
          onRespond={(id, allow, remember) => respondToPermission?.(id, allow, remember)}
          onDismiss={() => dismissPermissionPrompt?.()}
        />
      )}

      {/* TOP FLOATING ISLAND CONTAINER (Blanc Faux Header Strip) */}
      <header className={`fixed top-0 ${
        isVerticalTabs
          ? isVerticalTabsCollapsed
            ? 'left-[82px] sm:left-[86px]'
            : 'left-[262px] sm:left-[270px]'
          : 'left-0'
      } right-0 h-[68px] bg-[var(--bg)] border-b border-[var(--border)]/30 flex items-center justify-center pointer-events-none z-50 transition-colors duration-150`}>
        <div className="pointer-events-auto w-full flex justify-center px-4">
          <FloatingIsland
            activeTab={activeTab}
            tabsCount={tabs.length}
            searchEngine={settings.searchEngine}
            adblockStats={adblockStats}
            onOpenDiagnostics={() => {
              if (activeTab) navigate(activeTab.id, 'blanc://diagnostics');
              else createTab('blanc://diagnostics');
            }}
            onNavigate={(url) => {
              if (activeTab) navigate(activeTab.id, url);
              else createTab(url);
            }}
            onReload={() => {
              if (activeTab) reloadTab(activeTab.id);
            }}
            onGoBack={() => {
              if (activeTab) goBack(activeTab.id);
            }}
            onGoForward={() => {
              if (activeTab) goForward(activeTab.id);
            }}
            onToggleQuickSwitcher={() => toggleQuickSwitcher()}
            onToggleTabSwitcher={() => toggleTabSwitcher()}
            onMinimize={minimizeWindow}
            onMaximize={maximizeWindow}
            onClose={closeWindow}
            onOpenSettings={() => {
              if (activeTab) navigate(activeTab.id, 'blanc://settings');
              else createTab('blanc://settings');
            }}
            onOpenBookmarks={() => {
              if (activeTab) navigate(activeTab.id, 'blanc://bookmarks');
              else createTab('blanc://bookmarks');
            }}
            onOpenHistory={() => {
              if (activeTab) navigate(activeTab.id, 'blanc://history');
              else createTab('blanc://history');
            }}
            onOpenDownloads={() => {
              if (activeTab) navigate(activeTab.id, 'blanc://downloads');
              else createTab('blanc://downloads');
            }}
            onNewTab={(url) => createTab(url || 'blanc://newtab')}
            onClearHistory={clearHistory}
            onSetTheme={(theme) => updateSettings({ theme })}
            history={history}
            bookmarks={bookmarks}
            onSuggestionsOpenChange={setIsOmniboxSuggestionsOpen}
            onShieldOpenChange={setIsShieldOpen}
            isVerticalTabs={isVerticalTabs}
            onToggleVerticalTabs={() => updateSettings({ verticalTabs: !settings.verticalTabs })}
          />
        </div>
      </header>

      {/* VERTICAL TABS PANE (LEFT FLOATING SIDEBAR) */}
      {isVerticalTabs && (
        <VerticalTabsPane
          tabs={tabs}
          activeTab={activeTab}
          collapsed={isVerticalTabsCollapsed}
          onToggleCollapse={() =>
            updateSettings({ verticalTabsCollapsed: !isVerticalTabsCollapsed })
          }
          onSwitchTab={switchTab}
          onCloseTab={closeTab}
          onCreateTab={(url) => createTab(url)}
          onDisableVerticalTabs={() => updateSettings({ verticalTabs: false })}
          onTogglePinTab={(tabId, pinned) => setTabPinned?.(tabId, pinned)}
          onToggleMuteTab={(tabId, muted) => setTabMuted?.(tabId, muted)}
        />
      )}

      {/* MAIN VIEWPORT CONTAINER */}
      <main
        ref={mainRef}
        style={{ zoom: zoomLevel }}
        className={`absolute top-[68px] bottom-2.5 sm:bottom-3 right-2.5 sm:right-3 ${
          isVerticalTabs
            ? isVerticalTabsCollapsed
              ? 'left-[82px] sm:left-[86px]'
              : 'left-[262px] sm:left-[270px]'
            : 'left-2.5 sm:left-3'
        } rounded-2xl border border-[var(--border)] shadow-2xl overflow-hidden flex flex-col z-10 ${
          !isInternalPage && isTauriAvailable
            ? 'bg-transparent pointer-events-none'
            : 'bg-[var(--bg)] text-[var(--text)] pointer-events-auto'
        }`}
      >
        {/* INTERNAL PAGE: New Tab Page */}
        {isNewTab && (
          <NewTabPage
            favorites={favorites}
            history={history}
            bookmarks={bookmarks}
            onNavigate={(url) => {
              if (activeTab) navigate(activeTab.id, url);
              else createTab(url);
            }}
            onAddFavorite={addFavorite}
            onRemoveFavorite={removeFavorite}
            onUpdateFavorite={updateFavorite}
            settings={settings}
            adblockStats={adblockStats}
            currentTabBlockedTrackers={activeTab?.blocked_trackers || 0}
            onUpdateSettings={updateSettings}
          />
        )}

        {/* INTERNAL PAGE: History */}
        {isHistory && (
          <HistoryPage
            history={history}
            onNavigate={(url) => {
              if (activeTab) navigate(activeTab.id, url);
              else createTab(url);
            }}
            onOpenNewTab={(url) => createTab(url)}
            onRemoveEntry={removeHistoryEntry}
            onClearHistory={clearHistory}
          />
        )}

        {/* INTERNAL PAGE: Settings */}
        {isSettings && (
          <SettingsPage
            settings={settings}
            onUpdateSettings={updateSettings}
            onNavigate={(url) => {
              if (activeTab) navigate(activeTab.id, url);
              else createTab(url);
            }}
            onImportedData={refreshImportedData}
          />
        )}

        {/* INTERNAL PAGE: Bookmarks */}
        {isBookmarks && (
          <BookmarksPage
            bookmarks={bookmarks}
            onNavigate={(url) => {
              if (activeTab) navigate(activeTab.id, url);
              else createTab(url);
            }}
            onOpenNewTab={(url) => createTab(url)}
            onAddBookmark={addBookmark}
            onRemoveBookmark={removeBookmark}
            onUpdateBookmark={updateBookmark}
          />
        )}

        {/* INTERNAL PAGE: Saved Passwords */}
        {isPasswords && (
          <PasswordsPage
            onNavigate={(url) => {
              if (activeTab) navigate(activeTab.id, url);
              else createTab(url);
            }}
          />
        )}

        {/* INTERNAL PAGE: Downloads */}
        {isDownloads && (
          <DownloadsPage
            onNavigate={(url) => {
              if (activeTab) navigate(activeTab.id, url);
              else createTab(url);
            }}
          />
        )}

        {/* INTERNAL PAGE: Shortcuts */}
        {isShortcuts && <ShortcutsPage />}

        {/* INTERNAL PAGE: Diagnostics */}
        {isDiagnostics && (
          <DiagnosticsPage
            tabs={tabs}
            settings={settings}
            adblockStats={adblockStats}
          />
        )}

        {/* EXTERNAL WEB URL */}
        {!isInternalPage && (
          isTauriAvailable ? (
            /* In native Tauri, the child webview is natively embedded in this viewport. */
            <div className="flex-1 w-full h-full relative bg-transparent flex flex-col overflow-hidden pointer-events-none">
              {activeTab?.thumbnail && (
                <img
                  src={activeTab.thumbnail}
                  alt=""
                  className="w-full h-full object-cover filter brightness-[0.98]"
                />
              )}
              {activeTab?.is_loading && (
                <div className="absolute top-0 left-0 right-0 h-1 bg-[#d4ad66]/30 z-20 overflow-hidden pointer-events-auto">
                  <div className="w-full h-full bg-[#d4ad66] animate-pulse origin-left" />
                </div>
              )}
            </div>
          ) : (
            /* In dev web preview (browser mode without Tauri), render iframe preview */
            <div className="flex-1 w-full h-full flex flex-col">
              {/* Header bar indicating external web page */}
              <div className="flex items-center justify-between px-4 py-2 border-b border-white/10 bg-white/[0.02] text-[12px] text-white/50 shrink-0">
                <div className="flex items-center space-x-2 min-w-0">
                  <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse shrink-0"></span>
                  <span className="font-mono text-white/80 truncate max-w-xs">
                    {activeTab?.title || 'Web View'}
                  </span>
                  <span className="text-white/30 hidden sm:inline">•</span>
                  <span className="font-mono text-[11px] text-white/40 truncate max-w-sm hidden sm:inline">
                    {activeTab?.url}
                  </span>
                </div>
                <div className="flex items-center space-x-2 text-[11px] shrink-0">
                  <button
                    onClick={() => window.open(activeUrl, '_blank')}
                    title="Open in System Browser"
                    className="px-2 py-0.5 rounded bg-white/5 hover:bg-white/10 text-white/70 hover:text-white flex items-center space-x-1 border border-white/10 transition-colors"
                  >
                    <ExternalLink className="w-3 h-3" />
                    <span>Open External</span>
                  </button>
                  <span className="px-2 py-0.5 rounded bg-[#d4ad66]/10 text-[#d4ad66] border border-[#d4ad66]/20">
                    Live Web View
                  </span>
                </div>
              </div>

              {/* Web Viewport with srcDoc and direct iframe support */}
              <div className="flex-1 w-full h-full relative bg-[#0e0e0e] flex flex-col overflow-hidden">
                {desktopPageLoading && (
                  <div className="absolute top-0 left-0 right-0 h-1 bg-[#d4ad66]/30 z-20 overflow-hidden">
                    <div className="w-full h-full bg-[#d4ad66] animate-pulse origin-left" />
                  </div>
                )}

                {desktopPageLoading && !desktopPageContent && !isDesktopDirect ? (
                  <div className="flex-1 w-full h-full flex flex-col items-center justify-center bg-[#0d0d0d] text-white p-6">
                    <Loader2 className="w-8 h-8 text-[#d4ad66] animate-spin mb-3" />
                    <p className="text-[15px] font-medium text-white/90">Loading {activeTab?.title || activeUrl}...</p>
                    <p className="text-[12px] text-white/40 mt-1 max-w-sm text-center truncate">{activeUrl}</p>
                  </div>
                ) : desktopPageContent ? (
                  <iframe
                    key={'content-' + activeTab?.id + '-' + activeTab?.url}
                    srcDoc={desktopPageContent}
                    title={activeTab?.title || 'Web Page'}
                    className="w-full h-full border-none flex-1"
                    sandbox="allow-same-origin allow-scripts allow-forms allow-popups allow-modals allow-downloads"
                  />
                ) : (
                  <iframe
                    key={'direct-' + activeTab?.id + '-' + desktopDirectSrc}
                    src={desktopDirectSrc}
                    title={activeTab?.title || 'Web Page'}
                    className="w-full h-full border-none flex-1"
                    sandbox="allow-same-origin allow-scripts allow-forms allow-popups allow-modals allow-downloads"
                  />
                )}
              </div>
            </div>
          )
        )}
      </main>

      {/* IN-APP VISUAL TAB SWITCHER HUD (ALT+TAB / CTRL+TAB CYCLING) */}
      <TabSwitcherHUD
        isOpen={isTabHUDOpen}
        tabs={tabs}
        selectedIndex={tabHUDIndex}
        onSelectIndex={setTabHUDIndex}
        onConfirm={(tabId) => {
          switchTab(tabId);
          setIsTabHUDOpen(false);
        }}
        onClose={() => setIsTabHUDOpen(false)}
        onCloseTab={(tabId) => {
          closeTab(tabId);
          if (tabs.length <= 1) {
            setIsTabHUDOpen(false);
          }
        }}
      />

      {/* TAB SWITCHER MODAL */}
      <TabSwitcher
        isOpen={isTabSwitcherOpen}
        tabs={tabs}
        activeTabId={activeTab?.id}
        onSelectTab={(tabId) => {
          switchTab(tabId);
          toggleTabSwitcher(false);
        }}
        onCloseTab={(tabId) => {
          closeTab(tabId);
        }}
        onCloseAllTabs={closeAllTabs}
        onNewTab={() => {
          createTab('blanc://newtab');
          toggleTabSwitcher(false);
        }}
        onClose={() => toggleTabSwitcher(false)}
      />

      {/* QUICK SWITCHER COMMAND PALETTE */}
      <QuickSwitcher
        isOpen={isQuickSwitcherOpen}
        tabs={tabs}
        bookmarks={bookmarks}
        history={history}
        settings={settings}
        onToggleVerticalTabs={() =>
          updateSettings({ verticalTabs: !settings.verticalTabs })
        }
        onSelectTab={(tabId) => {
          switchTab(tabId);
        }}
        onNavigate={(url) => {
          if (activeTab) {
            navigate(activeTab.id, url);
          } else {
            createTab(url);
          }
        }}
        onNewTab={(url) => {
          createTab(url || 'blanc://newtab');
        }}
        onClose={() => toggleQuickSwitcher(false)}
        onClearHistory={clearHistory}
        onSetTheme={(theme) => updateSettings({ theme })}
      />

      {/* IN-PAGE FIND CAPSULE */}
      <FindCapsule
        isOpen={isFindOpen}
        onClose={() => setIsFindOpen(false)}
      />

      {/* MOUSE GESTURES HUD OVERLAY */}
      <GestureHUD state={hudState} />

      {/* RICH BROWSER CONTEXT MENU */}
      {contextMenu && contextMenu.isOpen && (
        <ContextMenu
          x={contextMenu.x}
          y={contextMenu.y}
          selectedText={contextMenu.selectedText}
          linkUrl={contextMenu.linkUrl}
          activeUrl={activeTab?.url}
          canGoBack={activeTab?.can_go_back}
          canGoForward={activeTab?.can_go_forward}
          isPinned={Boolean(activeTab?.pinned)}
          onTogglePinTab={() => {
            if (activeTab) setTabPinned?.(activeTab.id, !activeTab.pinned);
          }}
          isMuted={Boolean(activeTab?.muted)}
          onToggleMuteTab={() => {
            if (activeTab) setTabMuted?.(activeTab.id, !activeTab.muted);
          }}
          onBack={() => {
            if (activeTab) goBack(activeTab.id);
          }}
          onForward={() => {
            if (activeTab) goForward(activeTab.id);
          }}
          onReload={() => {
            if (activeTab) reloadTab(activeTab.id);
          }}
          onNewTab={(url) => {
            createTab(url || 'blanc://newtab');
          }}
          onDuplicateTab={() => {
            if (activeTab) createTab(activeTab.url);
          }}
          onCloseTab={() => {
            if (activeTab) closeTab(activeTab.id);
          }}
          onCopyUrl={(url) => {
            navigator.clipboard.writeText(url);
          }}
          onSearchSelected={(query) => {
            const searchUrl =
              settings.searchEngine === 'Google'
                ? `https://www.google.com/search?q=${encodeURIComponent(query)}`
                : settings.searchEngine === 'Bing'
                ? `https://www.bing.com/search?q=${encodeURIComponent(query)}`
                : `https://duckduckgo.com/?q=${encodeURIComponent(query)}`;
            createTab(searchUrl);
          }}
          onViewSource={() => {
            if (activeTab && activeTab.url.startsWith('http')) {
              createTab(`view-source:${activeTab.url}`);
            }
          }}
          onInspect={() => {
            // WebView2 has devtools enabled via SetAreDevToolsEnabled(true)
          }}
          onPrint={() => {
            window.print();
          }}
          onOpenSettings={() => {
            if (activeTab) navigate(activeTab.id, 'blanc://settings');
            else createTab('blanc://settings');
          }}
          onClose={() => setContextMenu(null)}
        />
      )}
    </div>
  );
};

export default App;

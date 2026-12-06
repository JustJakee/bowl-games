import { createContext, useContext, useEffect, useMemo, useRef, useState } from "react";
import { useLocation } from "react-router-dom";

const RefreshClockContext = createContext(null);

export const isLiveDataRoute = (pathname) =>
  pathname === "/dashboard" ||
  pathname === "/leaderboard" ||
  pathname === "/schedule" ||
  pathname.startsWith("/schedule/");

export const RefreshClockProvider = ({ children }) => {
  const { pathname, key: navigationKey } = useLocation();
  const [visible, setVisible] = useState(() => document.visibilityState !== "hidden");
  const [online, setOnline] = useState(() => navigator.onLine !== false);
  const [ticks, setTicks] = useState({ fast: 0, slow: 0 });
  const lastImmediateRefreshRef = useRef(0);
  const canRefresh = visible && online;

  useEffect(() => {
    const refreshNow = () => {
      const now = Date.now();
      if (now - lastImmediateRefreshRef.current < 1_000) return;
      lastImmediateRefreshRef.current = now;
      setTicks((current) => ({ fast: current.fast + 1, slow: current.slow + 1 }));
    };
    const onVisibilityChange = () => {
      const isVisible = document.visibilityState !== "hidden";
      setVisible(isVisible);
      if (isVisible && navigator.onLine !== false) refreshNow();
    };
    const onOnline = () => {
      setOnline(true);
      if (document.visibilityState !== "hidden") refreshNow();
    };
    const onOffline = () => setOnline(false);
    const onFocus = () => {
      if (document.visibilityState !== "hidden" && navigator.onLine !== false) refreshNow();
    };
    const onPageShow = (event) => {
      if (event.persisted && document.visibilityState !== "hidden" && navigator.onLine !== false) refreshNow();
    };
    document.addEventListener("visibilitychange", onVisibilityChange);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    window.addEventListener("focus", onFocus);
    window.addEventListener("pageshow", onPageShow);
    return () => {
      document.removeEventListener("visibilitychange", onVisibilityChange);
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
      window.removeEventListener("focus", onFocus);
      window.removeEventListener("pageshow", onPageShow);
    };
  }, []);

  useEffect(() => {
    if (!canRefresh) return;
    let elapsedTicks = 0;
    const timer = window.setInterval(() => {
      elapsedTicks += 1;
      setTicks((current) => ({
        fast: current.fast + 1,
        slow: current.slow + (elapsedTicks % 2 === 0 ? 1 : 0),
      }));
    }, 30_000);
    return () => window.clearInterval(timer);
  }, [canRefresh, navigationKey]);

  const value = useMemo(() => ({
    pathname,
    navigationKey,
    canRefresh,
    fastTick: ticks.fast,
    slowTick: ticks.slow,
  }), [canRefresh, navigationKey, pathname, ticks.fast, ticks.slow]);

  return <RefreshClockContext.Provider value={value}>{children}</RefreshClockContext.Provider>;
};

export const useRefreshClock = () => {
  const context = useContext(RefreshClockContext);
  if (!context) throw new Error("useRefreshClock must be used inside RefreshClockProvider");
  return context;
};

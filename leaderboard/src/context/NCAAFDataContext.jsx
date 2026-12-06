// STATE — SCOREBOARD — REACT CONTEXT
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useAuth } from "../auth/AuthContext";
import { loadSeasonBundle } from "../data/seasonRepository";
import { selectPickableGames } from "../utils/scoreboardGames";
import { createLatestLoadGuard } from "./latestLoad";
import { browserIsOffline, useOfflineStatus } from "../pwa/useOfflineStatus.js";
import { isConnectivityFailure } from "../pwa/networkError.js";
import { isLiveDataRoute, useRefreshClock } from "../app/RefreshClock.jsx";

const ScoreboardContext = createContext(null);
const keepCurrentIfEqual = (current, next) =>
  JSON.stringify(current) === JSON.stringify(next) ? current : next;

export const ScoreboardProvider = ({ children }) => {
  const {
    hasValidTokens,
    isAuthenticated,
    isConfigured,
    isLoading: authLoading,
    isUnavailable: authUnavailable,
  } = useAuth();
  const { pathname, navigationKey, canRefresh, fastTick, slowTick } = useRefreshClock();
  const refreshTick = pathname === "/install" ? null :
    isLiveDataRoute(pathname) ? fastTick : slowTick;
  const offline = useOfflineStatus();
  const [data, setData] = useState(null);
  const [allGames, setAllGames] = useState(null);
  const [season, setSeason] = useState(null);
  const [seasonConfig, setSeasonConfig] = useState(null);
  const [rawGames, setRawGames] = useState(null);
  const [error, setError] = useState("");
  const [errorIsConnectivity, setErrorIsConnectivity] = useState(false);
  const [connectionStatus, setConnectionStatus] = useState(() =>
    browserIsOffline() ? "offline" : "ready",
  );
  const [loading, setLoading] = useState(true);
  const mounted = useRef(false);
  const [refreshing, setRefreshing] = useState(false);
  const firstLoad = useRef(true);
  const loadGuard = useRef(createLatestLoadGuard());
  const inFlightRef = useRef(null);
  const canRefreshRef = useRef(canRefresh);
  canRefreshRef.current = canRefresh;
  const canLoadData =
    !authLoading && isConfigured && isAuthenticated && hasValidTokens;

  const loadOnce = useCallback(async () => {
    const requestId = loadGuard.current.start();
    const initial = firstLoad.current;
    if (initial) setLoading(true);
    else setRefreshing(true);

    try {
      const response = await loadSeasonBundle();
      const removeDuplicateBowlName = (game) => {
        if (game.bowl?.includes("College Football Playoff First Round Game")) {
          return {
            ...game,
            bowl: `CFP First Round ${game.away?.abbr} vs ${game.home?.abbr}`,
          };
        }
        return game;
      };

      const SCOREBOARD_EXCLUDED_BOWLS = [
        "Quarterfinal",
        "Semifinal",
        "Playoff National Championship",
        "FCS Championship",
      ];

      const normalizedResponse = (response.games || [])
        .filter((game) => game.bowl.trim())
        .map(removeDuplicateBowlName);

      const filteredResponse = normalizedResponse.filter(
        (game) =>
          !SCOREBOARD_EXCLUDED_BOWLS.some((term) => game.bowl.includes(term)),
      );
      const picksResponse = selectPickableGames(normalizedResponse);

      if (!mounted.current || !loadGuard.current.isCurrent(requestId)) return;
      setSeason((current) => keepCurrentIfEqual(current, response.season));
      setSeasonConfig((current) => keepCurrentIfEqual(current, response.seasonConfig));
      setRawGames((current) => keepCurrentIfEqual(current, response.rawGames || []));
      setData((current) => keepCurrentIfEqual(current, filteredResponse));
      setAllGames((current) => keepCurrentIfEqual(current, picksResponse));
      setError("");
      setErrorIsConnectivity(false);
      setConnectionStatus(browserIsOffline() ? "offline" : "ready");
    } catch (err) {
      if (!mounted.current || !loadGuard.current.isCurrent(requestId)) return;
      setError(err?.message ?? "Failed to fetch scoreboard");
      const connectivityFailure = isConnectivityFailure(err);
      setErrorIsConnectivity(connectivityFailure);
      setConnectionStatus(
        connectivityFailure
          ? browserIsOffline() ? "offline" : "unavailable"
          : "ready",
      );
    } finally {
      if (!mounted.current || !loadGuard.current.isCurrent(requestId)) return;
      if (initial) setLoading(false);
      setRefreshing(false);
      firstLoad.current = false;
    }
  }, []);

  const load = useCallback(() => {
    if (!canLoadData) return Promise.resolve();
    if (inFlightRef.current) {
      inFlightRef.current.queued = true;
      return inFlightRef.current.promise;
    }
    const operation = { queued: false, promise: null };
    operation.promise = (async () => {
      do {
        operation.queued = false;
        await loadOnce();
      } while (operation.queued && mounted.current && canRefreshRef.current &&
        inFlightRef.current === operation);
    })().finally(() => {
      if (inFlightRef.current === operation) inFlightRef.current = null;
    });
    inFlightRef.current = operation;
    return operation.promise;
  }, [canLoadData, loadOnce]);

  useEffect(() => {
    setConnectionStatus((current) =>
      offline ? "offline" : current === "offline" ? "checking" : current,
    );
  }, [offline]);

  useEffect(() => {
    if (!offline && !authLoading && !isAuthenticated && !authUnavailable) {
      setConnectionStatus((current) => current === "checking" ? "ready" : current);
    }
  }, [authLoading, authUnavailable, isAuthenticated, offline]);

  useEffect(() => {
    mounted.current = true;

    if (!canLoadData) {
      loadGuard.current.invalidate();
      inFlightRef.current = null;
      setData(null);
      setAllGames(null);
      setSeason(null);
      setSeasonConfig(null);
      setRawGames(null);
      setError("");
      setErrorIsConnectivity(false);
      setLoading(authLoading);
      setRefreshing(false);
      firstLoad.current = true;

    }
    return () => {
      mounted.current = false;
      loadGuard.current.invalidate();
      inFlightRef.current = null;
    };
  }, [authLoading, canLoadData]);

  useEffect(() => {
    if (canLoadData && canRefresh) void load();
  }, [canLoadData, canRefresh, load, navigationKey, refreshTick]);

  const value = useMemo(
    () => ({
      games: data ?? [],
      allGames: allGames ?? [],
      season,
      seasonConfig,
      rawGames: rawGames ?? [],
      loading,
      refreshing,
      error,
      errorIsConnectivity,
      connectionStatus,
      reload: load,
    }),
    [
      allGames,
      data,
      season,
      seasonConfig,
      rawGames,
      loading,
      refreshing,
      error,
      errorIsConnectivity,
      connectionStatus,
      load,
    ],
  );

  return (
    <ScoreboardContext.Provider value={value}>
      {children}
    </ScoreboardContext.Provider>
  );
};

export const useScoreboard = () => {
  const ctx = useContext(ScoreboardContext);
  if (!ctx)
    throw new Error("useScoreboard must be used inside a ScoreboardProvider");
  return ctx;
};

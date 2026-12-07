// ROUTING — NAVIGATION — REACT ROUTER
import { Navigate, Route, Routes } from "react-router-dom";
import AuthenticatedApp from "./AuthenticatedApp.jsx";
import DashboardPage from "../pages/DashboardPage.jsx";
import LeaderboardPage from "../pages/LeaderboardPage.jsx";
import PicksPage from "../pages/PicksPage.jsx";
import EntriesPage from "../pages/EntriesPage.jsx";
import GameDetailPage from "../pages/GameDetailPage.jsx";
import SchedulePage from "../pages/SchedulePage.jsx";
import RulesPage from "../pages/RulesPage.jsx";
import InstallPage from "../pages/InstallPage.jsx";
import MorePage from "../pages/MorePage.jsx";
import AdminEntriesPage from "../pages/AdminEntriesPage.jsx";
import AdminGamesPage from "../pages/AdminGamesPage.jsx";
import AdminRegistrationsPage from "../pages/AdminRegistrationsPage.jsx";
import AdminPayoutsPage from "../pages/AdminPayoutsPage.jsx";
import AdminTiebreakerPage from "../pages/AdminTiebreakerPage.jsx";
import ScrollToTop from "../layout/ScrollToTop.jsx";

const AppRouter = () => {
  return (
    <>
      <ScrollToTop />
      <Routes>
        <Route element={<AuthenticatedApp />}>
          <Route index element={<Navigate to="/dashboard" replace />} />
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/leaderboard" element={<LeaderboardPage />} />
          <Route path="/picks" element={<PicksPage />} />
          <Route path="/entries" element={<Navigate to="/picks" replace />} />
          <Route path="/schedule" element={<SchedulePage />} />
          <Route path="/schedule/:gameId" element={<GameDetailPage />} />
          <Route path="/rules" element={<RulesPage />} />
          <Route path="/install" element={<InstallPage />} />
          <Route path="/more" element={<MorePage />} />
          <Route
            path="/admin"
            element={<Navigate to="/admin/entries" replace />}
          />
          <Route path="/admin/entries" element={<AdminEntriesPage />} />
          <Route path="/admin/games" element={<AdminGamesPage />} />
          <Route path="/admin/payouts" element={<AdminPayoutsPage />} />
          <Route path="/admin/tiebreaker" element={<AdminTiebreakerPage />} />
          <Route
            path="/admin/registrations"
            element={<AdminRegistrationsPage />}
          />
          <Route path="/admin/account" element={<MorePage />} />
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Route>
      </Routes>
    </>
  );
};

export default AppRouter;

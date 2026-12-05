// UI — LAYOUT — REACT
// Desktop and mobile navigation share this authenticated shell.
import { useState } from "react";
import {
  Box,
  Avatar,
  Divider,
  Drawer,
  List,
  ListItemButton,
  ListItemText,
  Stack,
  Typography,
  useMediaQuery,
} from "@mui/material";
import ChevronRightRoundedIcon from "@mui/icons-material/ChevronRightRounded";
import CalendarMonthRoundedIcon from "@mui/icons-material/CalendarMonthRounded";
import DashboardRoundedIcon from "@mui/icons-material/DashboardRounded";
import DownloadRoundedIcon from "@mui/icons-material/DownloadRounded";
import EmojiEventsRoundedIcon from "@mui/icons-material/EmojiEventsRounded";
import MenuBookRoundedIcon from "@mui/icons-material/MenuBookRounded";
import LogoutRoundedIcon from "@mui/icons-material/LogoutRounded";
import PersonOutlineRoundedIcon from "@mui/icons-material/PersonOutlineRounded";
import SportsFootballRoundedIcon from "@mui/icons-material/SportsFootballRounded";
import { NavLink, Outlet, useLocation } from "react-router-dom";
import { useTheme } from "@mui/material/styles";
import { useAuth } from "../auth/AuthContext.jsx";
import { useUserProfile } from "../auth/UserProfileContext.jsx";
import ScoreboardStrip from "../components/scoreboard/ScoreboardStrip";
import DesktopSidebar, { DESKTOP_SIDEBAR_WIDTH } from "./DesktopSidebar";
import MobileHeader from "./MobileHeader";
import MobileBottomNavigation from "./MobileBottomNavigation";
import BuilderCredit from "../components/common/BuilderCredit";

const drawerLinks = [
  { to: "/dashboard", label: "Dashboard", icon: <DashboardRoundedIcon /> },
  { to: "/leaderboard", label: "Leaderboard", icon: <EmojiEventsRoundedIcon /> },
  { to: "/picks", label: "Picks", icon: <SportsFootballRoundedIcon /> },
  { to: "/schedule", label: "Games", icon: <CalendarMonthRoundedIcon /> },
  { to: "/rules", label: "Rules", icon: <MenuBookRoundedIcon /> },
  { to: "/install", label: "Install App", icon: <DownloadRoundedIcon /> },
  { to: "/more", label: "Account", icon: <PersonOutlineRoundedIcon /> },
];
const MOBILE_HEADER_HEIGHT = 65;

const AppShell = () => {
  const [menuOpen, setMenuOpen] = useState(false);
  const { pathname } = useLocation();
  const { signOut } = useAuth();
  const { profile } = useUserProfile();
  const theme = useTheme();
  const isDesktop = useMediaQuery(theme.breakpoints.up("lg"));
  const username = profile?.username || "Player";
  const hideScoreboard =
    !isDesktop || pathname === "/schedule" || pathname.startsWith("/schedule/");

  return (
    <Box
      sx={{
        // Keep the app backdrop independent of the rendered route height. The
        // fixed transitions prevent short filtered Picks states from pulling
        // the dark portion of the gradient upward.
        minHeight: { xs: "calc(100vh + 92px)", lg: "100vh" },
        overflowX: "hidden",
        background:
          "linear-gradient(180deg, #12325b 0px, #07111f 520px, #050c16 760px)",
        backgroundRepeat: "no-repeat",
        backgroundColor: "#050c16",
      }}
    >
      {isDesktop ? <DesktopSidebar signOut={signOut} /> : null}

      <Box
        sx={{
          minHeight: { xs: "calc(100vh + 92px)", lg: "100vh" },
          ml: isDesktop ? DESKTOP_SIDEBAR_WIDTH : 0,
          width: isDesktop
            ? {
                lg: "calc(100% - 220px)",
                xl: "calc(100% - 240px)",
              }
            : "100%",
        }}
      >
        {!isDesktop ? (
          <Box
            sx={{
              position: "fixed",
              top: 0,
              left: 0,
              right: 0,
              height: MOBILE_HEADER_HEIGHT,
              zIndex: (theme) => theme.zIndex.appBar,
              bgcolor: "#12325b",
              borderBottom: "1px solid",
              borderColor: "divider",
            }}
          >
            <Box
              sx={{
                width: "100%",
                maxWidth: "1600px",
                marginInline: "auto",
                px: { xs: 2, sm: 3, md: 3 },
              }}
            >
              <MobileHeader onOpenMenu={() => setMenuOpen(true)} />
            </Box>
          </Box>
        ) : null}
        {!isDesktop ? <Box aria-hidden="true" sx={{ height: MOBILE_HEADER_HEIGHT }} /> : null}

        <Box
          sx={{
            width: "100%",
            maxWidth: { xs: "1600px", lg: "none" },
            marginInline: "auto",
            px: { xs: 2, sm: 3, md: 3, lg: 1.5, xl: 2 },
            pb: { xs: "calc(92px + max(8px, env(safe-area-inset-bottom, 0px)))", lg: 5 },
          }}
        >
          {hideScoreboard ? null : <ScoreboardStrip />}

          <Box sx={{ pt: { xs: 2, lg: 2 }, mt: hideScoreboard ? 0 : 2 }}>
            <Outlet />
          </Box>
        </Box>
      </Box>

      {!isDesktop ? <MobileBottomNavigation /> : null}

      <Drawer
        anchor="right"
        open={menuOpen}
        onClose={() => setMenuOpen(false)}
        PaperProps={{
          sx: {
            width: 300,
            backgroundColor: "background.paper",
            display: "flex",
          },
        }}
      >
        <Stack spacing={2} sx={{ p: 2.5, minHeight: "100%" }}>
          <Stack direction="row" alignItems="center" spacing={2}>
            <Avatar
              sx={{
                width: 42,
                height: 42,
                bgcolor: "primary.main",
                color: "primary.contrastText",
                fontWeight: 900,
              }}
            >
              {username.slice(0, 1).toUpperCase()}
            </Avatar>
            <Box sx={{ minWidth: 0 }}>
              <Typography variant="h6">{username}</Typography>
            </Box>
          </Stack>
          <Divider />
          <List disablePadding>
            {drawerLinks.map((link) => (
              <ListItemButton
                key={link.to}
                component={NavLink}
                to={link.to}
                onClick={() => setMenuOpen(false)}
                sx={{ borderRadius: 2 }}
              >
                {link.icon ? (
                  <Box
                    sx={{
                      display: "inline-flex",
                      mr: 1.5,
                      color: "primary.main",
                    }}
                  >
                    {link.icon}
                  </Box>
                ) : null}
                <ListItemText primary={link.label} />
                <ChevronRightRoundedIcon fontSize="small" />
              </ListItemButton>
            ))}
          </List>
          <Box sx={{ flexGrow: 1 }} />
          <Divider />
          <List disablePadding>
            <ListItemButton
              onClick={signOut}
              sx={{ borderRadius: 2, color: "text.secondary" }}
            >
              <LogoutRoundedIcon fontSize="small" sx={{ mr: 1.5 }} />
              <ListItemText primary="Sign Out" />
            </ListItemButton>
          </List>
          <BuilderCredit />
        </Stack>
      </Drawer>
    </Box>
  );
};

export default AppShell;

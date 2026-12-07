export const TIEBREAKER_BOWL_NAME =
  "College Football Playoff National Championship Presented by AT&T";

const teamCode = (value) => {
  const code = typeof value === "string" ? value.trim().toUpperCase() : "";
  return /^(TBD|TBA|TO BE (DETERMINED|ANNOUNCED))$/.test(code) ? "" : code;
};

export const hasResolvedGameTeams = (game) => {
  const away = teamCode(game?.teamAAbbr);
  const home = teamCode(game?.teamBAbbr);
  return Boolean(away && home && away !== home);
};

export const resolvedTiebreakerGame = (games = []) =>
  games.find((game) => game?.bowlName?.trim() === TIEBREAKER_BOWL_NAME &&
    hasResolvedGameTeams(game));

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

export function readScoringConfig(value) {
  if (value == null || value === "") return {};
  const parsed = typeof value === "string" ? JSON.parse(value) : value;
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed))
    throw new Error("Season scoring configuration must be an object.");
  return parsed;
}

export function resolvedTiebreakerGame(games = [], config) {
  if (config?.tieBreakerRequired === false) return undefined;
  let scoring;
  try {
    scoring = readScoringConfig(config?.scoringConfigJson);
  } catch {
    return undefined;
  }
  return games.find((game) => {
    if (!game) return false;
    const raw = game.away && game.home
      ? { teamAAbbr: game.away.abbr, teamBAbbr: game.home.abbr }
      : game;
    if (!hasResolvedGameTeams(raw)) return false;
    return Object.hasOwn(scoring, "tiebreakerGameId")
      ? Boolean(scoring.tiebreakerGameId) && game.id === scoring.tiebreakerGameId
      : (game.bowlName || game.bowl)?.trim() === TIEBREAKER_BOWL_NAME;
  });
}

import { hasResolvedGameTeams } from "../../../shared/gameEligibility.mjs";

export const SCORE_FIELDS = ["status", "statusDetail", "teamAScore", "teamBScore", "winnerTeam"];
const terminal = new Set(["final", "canceled"]);
const KICKOFF_TOLERANCE_MS = 60 * 60 * 1000;
const withinKickoffTolerance = (left, right) =>
  Math.abs(Date.parse(left) - Date.parse(right)) <= KICKOFF_TOLERANCE_MS;

export function planScoreUpdates(stored, incoming, seasonId) {
  const known = new Map();
  for (const game of stored) {
    if (game.seasonId !== seasonId || !game.sourceEventId || known.has(game.sourceEventId))
      throw new Error("Stored ESPN game identity is missing, duplicated, or outside the season.");
    known.set(game.sourceEventId, game);
  }

  const updates = [];
  const review = [];
  for (const event of incoming) {
    const game = known.get(event.sourceEventId);
    if (!game || terminal.has(game.status) || game.espnSyncPaused) continue;
    const sameOrder = game.teamAAbbr === event.teamAAbbr && game.teamBAbbr === event.teamBAbbr;
    const reversed = game.teamAAbbr === event.teamBAbbr && game.teamBAbbr === event.teamAAbbr;
    if (!hasResolvedGameTeams(game) || (!sameOrder && !reversed) ||
        !withinKickoffTolerance(game.kickoffAt, event.kickoffAt)) {
      if (hasResolvedGameTeams(game) || hasResolvedGameTeams(event)) review.push(game.sourceEventId);
      continue;
    }
    if (event.status === "scheduled") continue;
    if (event.status === "in_progress" && (event.teamAScore == null || event.teamBScore == null)) continue;
    const patch = Object.fromEntries(SCORE_FIELDS.map((key) => [key, event[key] ?? null]));
    // Scores are positional, but winnerTeam already identifies the team by abbreviation.
    if (reversed) [patch.teamAScore, patch.teamBScore] = [patch.teamBScore, patch.teamAScore];
    if (SCORE_FIELDS.some((key) => (game[key] ?? null) !== patch[key]))
      updates.push({ game, patch });
  }
  updates.sort((a, b) => Number(terminal.has(b.patch.status)) - Number(terminal.has(a.patch.status)));
  return { updates, review };
}


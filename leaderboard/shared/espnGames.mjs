export const ESPN_SCOREBOARD_URL =
  "https://site.api.espn.com/apis/site/v2/sports/football/college-football/scoreboard?seasontype=3";

export const espnCompetition = (event) => event?.competitions?.[0];
export const espnCompetitor = (competition, side) =>
  competition?.competitors?.find((item) => item?.homeAway === side);
export const espnBowlName = (competition) =>
  competition?.notes?.[0]?.headline || competition?.name || "";
export const espnNetwork = (competition) =>
  competition?.broadcasts?.[0]?.shortName || competition?.broadcasts?.[0]?.names?.[0] || "";
export const espnLocation = (venue) =>
  [venue?.fullName, venue?.address?.city, venue?.address?.state].filter(Boolean).join(" | ");

const cleanString = (value) => typeof value === "string" ? value.trim() : "";
const wholeNumber = (value) => {
  if (!/^\d+$/.test(String(value ?? ""))) return null;
  const number = Number(value);
  return Number.isSafeInteger(number) && number <= 2147483647 ? number : null;
};

const readTeam = (competition, side) => {
  const competitor = espnCompetitor(competition, side);
  const team = competitor?.team;
  const abbr = cleanString(team?.abbreviation);
  const displayName = cleanString(team?.displayName) || cleanString(team?.name) || abbr;
  const placeholder = /^-\d+$/.test(String(team?.id)) && /^(TBD|TBA)$/i.test(abbr);
  if (placeholder) return { abbr: "TBD", displayName: "TBD", placeholder };
  if (!/^[1-9]\d*$/.test(String(team?.id)) || !abbr || !displayName || /^(TBD|TBA)$/i.test(abbr))
    throw new Error(`Missing or invalid ${side} team`);
  const rank = wholeNumber(competitor.curatedRank?.current ?? competitor.rank);
  return {
    abbr,
    displayName,
    logo: cleanString(team.logo),
    color: cleanString(team.color),
    alternateColor: cleanString(team.alternateColor),
    rank: rank > 0 && rank < 99 ? rank : null,
    score: wholeNumber(competitor.score),
    winner: competitor.winner === true,
  };
};

const teamFields = (prefix, team, status) => ({
  [prefix]: team.displayName,
  [`${prefix}DisplayName`]: team.displayName,
  [`${prefix}Abbr`]: team.abbr,
  [`${prefix}Logo`]: team.logo || null,
  [`${prefix}Color`]: team.color || null,
  [`${prefix}AlternateColor`]: team.alternateColor || null,
  [`${prefix}Rank`]: team.rank ?? null,
  [`${prefix}Score`]: status === "scheduled" || status === "canceled" ? null : team.score ?? null,
});

export const stableEspnGameId = (seasonId, sourceEventId) =>
  `game-${seasonId}-${sourceEventId}`;

export function normalizeEspnGame(event, { seasonId, year }) {
  const sourceEventId = String(event?.id ?? "");
  if (!/^\d+$/.test(sourceEventId)) throw new Error("Missing or invalid ESPN event ID");
  if (event.season?.year !== year || event.season?.type !== 3)
    throw new Error("Unexpected ESPN season or season type");
  const competition = espnCompetition(event);
  const kickoff = competition?.date || event.date;
  const kickoffMs = /(?:Z|[+-]\d{2}:\d{2})$/.test(kickoff || "") ? Date.parse(kickoff) : NaN;
  if (!(kickoffMs >= Date.UTC(year, 11, 1) && kickoffMs < Date.UTC(year + 1, 1, 1)))
    throw new Error("Kickoff outside the expected postseason window");
  const bowlName = cleanString(espnBowlName(competition));
  if (!bowlName) throw new Error("Missing bowl name");
  if (competition?.competitors?.length !== 2) throw new Error("Expected exactly two competitors");
  const away = readTeam(competition, "away");
  const home = readTeam(competition, "home");
  const type = competition.status?.type || event.status?.type || {};
  const status = type.name === "STATUS_CANCELED" ? "canceled"
    : /^STATUS_(?:POSTPONED|DELAYED|SUSPENDED)/.test(type.name || "") ? null
    : type.state === "pre" && type.name === "STATUS_SCHEDULED" ? "scheduled"
    : type.state === "in" && !type.completed ? "in_progress"
    : type.state === "post" && type.completed === true && /^STATUS_FINAL(?:_|$)/.test(type.name || "") ? "final"
    : null;
  if (!status) throw new Error(`Unrecognized or deferred ESPN status ${type.name || "(missing)"}`);
  if (away.placeholder || home.placeholder) {
    if (status !== "scheduled" || !/^College Football Playoff (?:Quarterfinal|Semifinal|National Championship)/.test(bowlName))
      throw new Error("Unexpected unresolved participant");
  } else if (away.abbr === home.abbr) {
    throw new Error("Teams have the same abbreviation");
  }
  let winnerTeam = null;
  if (status === "final") {
    if (away.score == null || home.score == null || away.score === home.score)
      throw new Error("Final has missing or tied scores");
    const winner = away.score > home.score ? away : home;
    const loser = winner === away ? home : away;
    if (loser.winner) throw new Error("ESPN winner conflicts with final score");
    winnerTeam = winner.abbr;
  }
  return {
    id: stableEspnGameId(seasonId, sourceEventId),
    seasonId,
    sourceEventId,
    bowlName,
    gameName: cleanString(event.name) || bowlName,
    kickoffAt: new Date(kickoffMs).toISOString(),
    status,
    statusDetail: status === "scheduled" ? null : cleanString(type.shortDetail) || null,
    network: cleanString(espnNetwork(competition)) || null,
    venueName: cleanString(competition.venue?.fullName) || null,
    location: espnLocation(competition.venue) || null,
    neutralSite: typeof competition.neutralSite === "boolean" ? competition.neutralSite : null,
    ...teamFields("teamA", away, status),
    ...teamFields("teamB", home, status),
    winnerTeam,
  };
}

export function normalizeEspnSchedule(payload, target) {
  if (!Array.isArray(payload?.events) || !payload.events.length)
    throw new Error("ESPN returned no events");
  const games = [];
  const rejected = [];
  const seen = new Set();
  for (const event of payload.events) {
    try {
      const game = normalizeEspnGame(event, target);
      if (seen.has(game.sourceEventId)) throw new Error("Duplicate ESPN event ID");
      seen.add(game.sourceEventId);
      games.push(game);
    } catch (error) {
      rejected.push({ eventId: event?.id ?? null, reason: error.message });
    }
  }
  games.sort((a, b) => a.kickoffAt.localeCompare(b.kickoffAt) || a.id.localeCompare(b.id));
  return { games, rejected };
}

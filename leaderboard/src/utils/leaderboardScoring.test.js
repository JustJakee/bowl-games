import assert from "node:assert/strict";
import test from "node:test";
import { scoreEntries } from "./leaderboardScoring.js";
import { TIEBREAKER_BOWL_NAME } from "../constants/PickMatchupCard.js";

const games = [
  {
    id: "game-1",
    bowl: "First Bowl",
    winnerTeam: "AAA",
    isFinal: true,
    home: { score: 21, abbr: "AAA" },
    away: { score: 14, abbr: "CCC" },
  },
  {
    id: "game-2",
    bowl: TIEBREAKER_BOWL_NAME,
    winnerTeam: "BBB",
    isFinal: true,
    home: { score: 28, abbr: "BBB" },
    away: { score: 24, abbr: "DDD" },
  },
];

test("leaderboard excludes entries without a complete submitted pick set", () => {
  const rows = scoreEntries({
    games,
    usernamesByOwner: {
      ownerA: "Complete Player",
      ownerB: "Partial Player",
      ownerC: "No Tiebreaker Player",
    },
    entries: [
      {
        id: "entry-complete",
        owner: "ownerA",
        entryName: "Complete Entry",
        tieBreakerValue: 53,
      },
      {
        id: "entry-partial",
        owner: "ownerB",
        entryName: "Partial Entry",
        tieBreakerValue: 53,
      },
      {
        id: "entry-no-tiebreaker",
        owner: "ownerC",
        entryName: "No Tiebreaker Entry",
        tieBreakerValue: null,
      },
    ],
    picks: [
      {
        entryId: "entry-complete",
        gameId: "game-1",
        selectedTeam: "AAA",
      },
      {
        entryId: "entry-complete",
        gameId: "game-2",
        selectedTeam: "BBB",
      },
      {
        entryId: "entry-partial",
        gameId: "game-1",
        selectedTeam: "AAA",
      },
      {
        entryId: "entry-no-tiebreaker",
        gameId: "game-1",
        selectedTeam: "AAA",
      },
      {
        entryId: "entry-no-tiebreaker",
        gameId: "game-2",
        selectedTeam: "BBB",
      },
    ],
  });

  assert.deepEqual(
    rows.map((row) => [row.entryId, row.username, row.points, row.record]),
    [["entry-complete", "Complete Player", 2, "2-0"]],
  );
});

test("a configured bowl total overrides the default championship in standings", () => {
  const entries = [{ id: "a", tieBreakerValue: 35 }, { id: "b", tieBreakerValue: 52 }];
  const result = scoreEntries({ games, entries, completeEntryIds: ["a", "b"],
    seasonConfig: { tieBreakerRequired: true, scoringConfigJson: '{"tiebreakerGameId":"game-1"}' } });
  assert.deepEqual(result.map(({ id, tieBreakerDistance }) => [id, tieBreakerDistance]), [["a", 0], ["b", 17]]);
});

test("leaderboard uses the public profile username without requiring an entry owner", () => {
  const rows = scoreEntries({
    games,
    entries: [
      {
        id: "entry-public-profile",
        entryName: "Public Profile Entry",
        tieBreakerValue: 53,
        userProfile: {
          username: "Public Player",
        },
      },
      {
        id: "entry-name-fallback",
        entryName: "Entry Name Player",
        tieBreakerValue: 53,
      },
    ],
    picks: [
      {
        entryId: "entry-public-profile",
        gameId: "game-1",
        selectedTeam: "AAA",
      },
      {
        entryId: "entry-public-profile",
        gameId: "game-2",
        selectedTeam: "BBB",
      },
      {
        entryId: "entry-name-fallback",
        gameId: "game-1",
        selectedTeam: "AAA",
      },
      {
        entryId: "entry-name-fallback",
        gameId: "game-2",
        selectedTeam: "BBB",
      },
    ],
  });

  assert.deepEqual(
    rows.map((row) => [row.entryId, row.username]),
    [
      ["entry-public-profile", "Public Player"],
      ["entry-name-fallback", "Player"],
    ],
  );
});

test("server-confirmed complete entries score only revealed final picks", () => {
  const rows = scoreEntries({
    games,
    entries: [{ id: "other-entry", entryName: "Other", tieBreakerValue: null }],
    picks: [{ entryId: "other-entry", gameId: "game-1", selectedTeam: "AAA" }],
    completeEntryIds: ["other-entry"],
  });
  assert.equal(rows.length, 1);
  assert.equal(rows[0].points, 1);
  assert.equal(rows[0].record, "1-1");
});

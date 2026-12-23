import assert from "node:assert/strict";
import test from "node:test";
import { planScoreUpdates } from "./plan.mjs";

const seasonId = "bowl-2026";
const game = { id: "game-bowl-2026-1", seasonId, sourceEventId: "1",
  teamAAbbr: "AAA", teamBAbbr: "BBB", kickoffAt: "2026-12-12T17:00:00Z", status: "scheduled" };
const live = { ...game, status: "in_progress", statusDetail: "2nd quarter", teamAScore: 0, teamBScore: 14 };
const final = { ...live, status: "final", statusDetail: "Final", teamAScore: 7, winnerTeam: "BBB" };

test("live and final results produce patches containing result fields only", () => {
  for (const incoming of [live, final]) {
    const { updates, review } = planScoreUpdates([game], [incoming], seasonId);
    assert.deepEqual(review, []);
    assert.equal(updates[0].game.id, game.id);
    assert.deepEqual(updates[0].patch, {
      status: incoming.status, statusDetail: incoming.statusDetail,
      teamAScore: incoming.teamAScore, teamBScore: incoming.teamBScore, winnerTeam: incoming.winnerTeam ?? null,
    });
  }
});

test("no writes for stale, unresolved, manual, or absent rows", () => {
  assert.equal(planScoreUpdates([live], [game, { ...live, sourceEventId: "99" }], seasonId).updates.length, 0);
  assert.equal(planScoreUpdates([final], [live, final], seasonId).updates.length, 0);
  assert.equal(planScoreUpdates([{ ...game, espnSyncPaused: true }], [final], seasonId).updates.length, 0);
  assert.equal(planScoreUpdates([game], [{ ...live, teamAScore: null }], seasonId).updates.length, 0);
  for (const [stored, event] of [
    [{ ...game, teamAAbbr: "TBD" }, final],
    [game, { ...final, teamAAbbr: "CCC" }],
    [game, { ...final, kickoffAt: "2026-12-13T17:00:00Z" }],
  ]) assert.deepEqual(planScoreUpdates([stored], [event], seasonId), { updates: [], review: ["1"] });
  assert.throws(() => planScoreUpdates([game, game], [final], seasonId), /duplicated/);
});

test("Independence Bowl syncs scores when ESPN moves kickoff ten minutes later", () => {
  const stored = { ...game, id: "game-bowl-2026-401874411", sourceEventId: "401874411",
    kickoffAt: "2026-12-23T01:30:00.000Z", teamAAbbr: "ASU", teamBAbbr: "WASH" };
  const incoming = { ...stored, kickoffAt: "2026-12-23T01:40:00Z",
    status: "in_progress", statusDetail: "11:58 - 2nd", teamAScore: 14, teamBScore: 21 };
  assert.deepEqual(planScoreUpdates([stored], [incoming], seasonId), {
    updates: [{ game: stored, patch: {
      status: "in_progress", statusDetail: "11:58 - 2nd", teamAScore: 14, teamBScore: 21, winnerTeam: null,
    } }],
    review: [],
  });
});

test("final scores sync up to one hour early or late and larger or invalid shifts require review", () => {
  for (const kickoffAt of ["2026-12-12T16:00:00Z", "2026-12-12T18:00:00Z"]) {
    const { updates, review } = planScoreUpdates([game], [{ ...final, kickoffAt }], seasonId);
    assert.deepEqual(review, []);
    assert.equal(updates[0].patch.winnerTeam, "BBB");
  }
  for (const kickoffAt of ["2026-12-12T15:59:59.999Z", "2026-12-12T18:00:00.001Z", "invalid"]) {
    assert.deepEqual(planScoreUpdates([game], [{ ...final, kickoffAt }], seasonId),
      { updates: [], review: ["1"] });
  }
});

test("Frisco Football Classic keeps scores in stored order when ESPN flips home and away", () => {
  const stored = { ...game, id: "game-bowl-2026-401874404", sourceEventId: "401874404",
    kickoffAt: "2026-12-16T02:00:00Z", teamAAbbr: "UNT", teamBAbbr: "BUFF" };
  const incoming = { ...stored, teamAAbbr: "BUFF", teamBAbbr: "UNT",
    status: "final", statusDetail: "Final", teamAScore: 35, teamBScore: 44, winnerTeam: "UNT" };
  assert.deepEqual(planScoreUpdates([stored], [incoming], seasonId), {
    updates: [{ game: stored, patch: {
      status: "final", statusDetail: "Final", teamAScore: 44, teamBScore: 35, winnerTeam: "UNT",
    } }],
    review: [],
  });
});

test("reversed live scores preserve zero and repeated polls skip unchanged scores", () => {
  const reversed = { ...live, teamAAbbr: "BBB", teamBAbbr: "AAA" };
  const { updates } = planScoreUpdates([game], [reversed], seasonId);
  const expected = { ...live, teamAScore: 14, teamBScore: 0, winnerTeam: null };
  assert.deepEqual({ ...game, ...updates[0].patch }, expected);
  assert.deepEqual(planScoreUpdates([expected], [reversed], seasonId), { updates: [], review: [] });
  assert.deepEqual(planScoreUpdates([game], [{ ...reversed, kickoffAt: "2026-12-13T17:00:00Z" }], seasonId),
    { updates: [], review: ["1"] });
});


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

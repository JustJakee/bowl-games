import assert from "node:assert/strict";
import test from "node:test";
import { initialImportTransaction, planInitialImport } from "../scripts/import-espn-2026.mjs";
import { normalizeEspnGame, normalizeEspnSchedule } from "./espnGames.mjs";

const target = { seasonId: "bowl-2026", year: 2026 };
const event = () => ({
  id: "123",
  name: "Example Away at Example Home",
  season: { year: 2026, type: 3 },
  competitions: [{
    date: "2027-01-06T01:00Z",
    notes: [{ headline: "Example Bowl" }],
    broadcasts: [{ names: ["ESPN"] }],
    venue: { fullName: "Example Stadium", address: { city: "City" } },
    status: { type: { name: "STATUS_SCHEDULED", state: "pre" } },
    competitors: [
      { homeAway: "home", team: { id: "5", abbreviation: "HOME", displayName: "Example Home" } },
      { homeAway: "away", team: { id: "6", abbreviation: "AWAY", displayName: "Example Away" }, score: "0" },
    ],
  }],
});

test("maps ESPN home/away, metadata and January kickoff into Gen 2 fields", () => {
  const game = normalizeEspnGame(event(), target);
  assert.equal(game.id, "game-bowl-2026-123");
  assert.equal(game.kickoffAt, "2027-01-06T01:00:00.000Z");
  assert.equal(game.teamAAbbr, "AWAY");
  assert.equal(game.teamBAbbr, "HOME");
  assert.equal(game.teamAScore, null);
  assert.equal(game.location, "Example Stadium | City");
  assert.equal(game.network, "ESPN");
});

test("identifies supported CFP placeholders and rejects unexpected unresolved teams", () => {
  const raw = event();
  const [competition] = raw.competitions;
  competition.competitors[1].team = { id: "-2", abbreviation: "TBD" };
  assert.throws(() => normalizeEspnGame(raw, target), /unresolved participant/);
  competition.notes[0].headline = "College Football Playoff Semifinal at the Example Bowl";
  assert.equal(normalizeEspnGame(raw, target).teamAAbbr, "TBD");
  competition.competitors[1].team = { id: "6", abbreviation: "AWAY" };
  assert.equal(normalizeEspnGame(raw, target).id, "game-bowl-2026-123");
});

test("validates final scores and rejects a conflicting upstream winner", () => {
  const raw = event();
  const [competition] = raw.competitions;
  competition.status.type = { name: "STATUS_FINAL", state: "post", completed: true };
  competition.competitors[0].score = "21";
  let game = normalizeEspnGame(raw, target);
  assert.equal(game.teamAScore, 0);
  assert.equal(game.winnerTeam, "HOME");
  competition.competitors[1].winner = true;
  assert.throws(() => normalizeEspnGame(raw, target), /conflicts with final score/);
  competition.status.type = { name: "STATUS_POSTPONED", state: "pre" };
  assert.throws(() => normalizeEspnGame(raw, target), /deferred ESPN status/);
});

test("flags duplicates and wrong-season events", () => {
  const raw = event();
  const result = normalizeEspnSchedule({ events: [raw, raw, { ...raw, id: "124", season: { year: 2025, type: 3 } }] }, target);
  assert.equal(result.games.length, 1);
  assert.deepEqual(result.rejected.map(({ eventId }) => eventId), ["123", "124"]);
});

test("initial import preserves existing IDs and rejects destructive reconciliation", () => {
  const game = normalizeEspnGame(event(), target);
  const existing = { ...game, id: "existing-app-id" };
  assert.deepEqual(planInitialImport([game], []), [game]);
  assert.deepEqual(planInitialImport([game], [existing]), []);
  assert.throws(() => planInitialImport([game], [{ ...existing, teamAAbbr: "OLD" }]), /differs in teamAAbbr/);
  assert.throws(() => planInitialImport([game], [existing, game]), /duplicate existing Game/);
  assert.throws(() => planInitialImport([], [existing]), /absent from this response/);
});

test("all game creates share one transaction guarded by the draft season", () => {
  const game = normalizeEspnGame(event(), target);
  const now = "2026-12-06T23:59:00.000Z";
  const { TransactItems: [guard, create] } = initialImportTransaction([game], now);
  assert.equal(guard.ConditionCheck.Key.id.S, "bowl-2026");
  assert.deepEqual(guard.ConditionCheck.ExpressionAttributeValues[":draft"], { S: "draft" });
  assert.equal(create.Put.ConditionExpression, "attribute_not_exists(id)");
  assert.deepEqual(create.Put.Item.id, { S: game.id });
  assert.deepEqual(create.Put.Item.createdAt, { S: now });
  assert.equal(create.Put.Item.teamAScore, undefined);
});

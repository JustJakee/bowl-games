import { DynamoDBClient, QueryCommand, UpdateItemCommand } from "@aws-sdk/client-dynamodb";
import { ESPN_SCOREBOARD_URL, normalizeEspnSchedule } from "../../../shared/espnGames.mjs";
import { planScoreUpdates } from "./plan.mjs";

const db = new DynamoDBClient({ maxAttempts: 1 });
const seasonId = "bowl-2026";
const start = Date.parse("2026-12-12T16:50:00Z");
const end = Date.parse("2027-01-27T17:00:00Z");
const indexName = "gamesBySeasonIdAndKickoffAt";
const maxUpdates = 6;
const S = (value) => ({ S: value });
const attr = (value) => value == null ? { NULL: true }
  : typeof value === "number" ? { N: String(value) } : S(value);

function updateCommand(table, { game, patch }, now) {
  const fields = Object.entries({ ...patch, updatedAt: now });
  return new UpdateItemCommand({
    TableName: table,
    Key: { id: S(game.id) },
    UpdateExpression: `SET ${fields.map((_, i) => `#f${i} = :v${i}`).join(", ")}`,
    ConditionExpression: "seasonId = :season AND sourceEventId = :event AND updatedAt = :previous AND (attribute_not_exists(espnSyncPaused) OR espnSyncPaused = :false)",
    ExpressionAttributeNames: Object.fromEntries(fields.map(([key], i) => [`#f${i}`, key])),
    ExpressionAttributeValues: {
      ...Object.fromEntries(fields.map(([, value], i) => [`:v${i}`, attr(value)])),
      ":season": S(seasonId), ":event": S(game.sourceEventId), ":previous": S(game.updatedAt),
      ":false": { BOOL: false },
    },
  });
}

export async function handler(event) {
  const now = Date.now();
  if (event?.preview !== true && (now < start || now >= end)) return { outsideSeason: true };
  const table = process.env.ESPN_GAME_TABLE;
  if (!table || process.env.AWS_REGION !== "us-east-2") throw new Error("Missing score sync target");

  const [feed, rows] = await Promise.all([
    fetch(ESPN_SCOREBOARD_URL, { signal: AbortSignal.timeout(4_000) }),
    db.send(new QueryCommand({
      TableName: table,
      IndexName: indexName,
      KeyConditionExpression: "seasonId = :season",
      ExpressionAttributeValues: { ":season": S(seasonId) },
      Limit: 100,
    })),
  ]);
  if (!feed.ok) throw new Error(`ESPN scoreboard HTTP ${feed.status}`);
  if (rows.LastEvaluatedKey || !rows.Items?.length) throw new Error("Incomplete bowl season game query");
  const stored = rows.Items.map((item) => Object.fromEntries(Object.entries(item)
    .map(([key, value]) => [key, value.S ?? value.BOOL ?? (value.N == null ? null : Number(value.N))])));
  const normalized = normalizeEspnSchedule(await feed.json(), { seasonId, year: 2026 });
  if (!normalized.games.length || normalized.rejected.some(({ reason }) => reason.includes("Duplicate ESPN")))
    throw new Error("ESPN feed has no valid events or contains duplicate IDs");
  const { updates, review } = planScoreUpdates(stored, normalized.games, seasonId);
  const selected = updates.slice(0, maxUpdates);
  if (event?.preview === true)
    return { preview: true, storedGames: stored.length, changes: selected.map(({ game, patch }) => ({ id: game.id, patch })), review };
  let updated = 0;
  for (const change of selected) {
    try {
      await db.send(updateCommand(table, change, new Date(now).toISOString()));
      updated += 1;
    } catch (error) {
      if (error.name !== "ConditionalCheckFailedException") throw error;
    }
  }
  const summary = { updated, deferred: updates.length - selected.length, review: review.slice(0, 12),
    rejected: normalized.rejected.length };
  if (updated || summary.deferred || review.length || summary.rejected) console.info(JSON.stringify(summary));
  return summary;
}

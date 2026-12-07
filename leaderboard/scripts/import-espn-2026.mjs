import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { pathToFileURL } from "node:url";
import { ESPN_SCOREBOARD_URL, normalizeEspnSchedule } from "../shared/espnGames.mjs";
import { DEFAULT_AWS_PROFILE, TEST26_TARGET } from "./test26/target.mjs";

const target = { seasonId: "bowl-2026", year: 2026 };
const { accountId, region, amplifyAppId, appSyncApiId, appSyncEndpoint, branch, backendStackName } = TEST26_TARGET;
const table = (model) => `${model}-${appSyncApiId}-NONE`;
const string = (S) => ({ S });
const aws = (args, input) => {
  const json = input === undefined ? "" : JSON.stringify(input);
  if (Buffer.byteLength(json) > 100_000) throw new Error("AWS command payload exceeds the importer limit");
  return JSON.parse(execFileSync("aws", [
    ...args, "--profile", DEFAULT_AWS_PROFILE, "--region", region, "--output", "json", "--no-cli-pager",
    ...(json ? ["--cli-input-json", json] : []),
  ], {
    encoding: "utf8",
    maxBuffer: 16 * 1024 * 1024,
    timeout: 60_000,
  }) || "{}");
};

const toAttribute = (value) => {
  if (typeof value === "number") return { N: String(value) };
  if (typeof value === "boolean") return { BOOL: value };
  if (typeof value === "string") return string(value);
  if (value === null) return { NULL: true };
  throw new Error("Unsupported game field type");
};
const fromAttribute = (value) => value?.S ?? (value?.N == null ? value?.BOOL ?? null : Number(value.N));

const getRecord = (model, id) => aws(["dynamodb", "get-item"], {
  TableName: table(model),
  Key: { id: string(id) },
  ConsistentRead: true,
}).Item;

const scanSeason = (model, options = {}) => {
  const result = aws(["dynamodb", "scan"], {
    TableName: table(model),
    FilterExpression: "seasonId = :season",
    ExpressionAttributeValues: { ":season": string(target.seasonId) },
    ConsistentRead: true,
    ...options,
  });
  if (result.LastEvaluatedKey) throw new Error(`Incomplete staging read for ${model}`);
  return result;
};

export function planInitialImport(games, stored) {
  const bySource = new Map();
  for (const row of stored) {
    if (row.seasonId !== target.seasonId || !row.sourceEventId || bySource.has(row.sourceEventId))
      throw new Error(`Unmanaged or duplicate existing Game ${row.id}`);
    bySource.set(row.sourceEventId, row);
  }
  const creates = [];
  for (const game of games) {
    const existing = bySource.get(game.sourceEventId);
    if (!existing) {
      creates.push(game);
      continue;
    }
    for (const [field, value] of Object.entries(game)) {
      if (field !== "id" && (existing[field] ?? null) !== value)
        throw new Error(`Existing Game ${existing.id} differs in ${field}. Review manually before importing.`);
    }
    bySource.delete(game.sourceEventId);
  }
  if (bySource.size) throw new Error("The staging schedule contains ESPN events absent from this response.");
  return creates;
}

function verifyAwsTarget() {
  if (aws(["sts", "get-caller-identity"]).Account !== accountId)
    throw new Error("Wrong AWS account");
  const branchRecord = aws(["amplify", "get-branch", "--app-id", amplifyAppId, "--branch-name", branch]).branch;
  const expectedStackPrefix = `arn:aws:cloudformation:${region}:${accountId}:stack/${backendStackName}/`;
  if (branchRecord?.branchName !== branch || !branchRecord.backend?.stackArn?.startsWith(expectedStackPrefix))
    throw new Error("Unexpected staging branch backend");
  const appSync = aws(["appsync", "get-graphql-api", "--api-id", appSyncApiId]).graphqlApi;
  if (appSync?.apiId !== appSyncApiId || appSync.uris?.GRAPHQL !== appSyncEndpoint)
    throw new Error("Unexpected AppSync endpoint");
  for (const model of ["Season", "SeasonConfig", "Game"]) {
    const { Table } = aws(["dynamodb", "describe-table", "--table-name", table(model)]);
    if (Table?.TableArn !== `arn:aws:dynamodb:${region}:${accountId}:table/${table(model)}` ||
        Table.TableStatus !== "ACTIVE" ||
        Table.KeySchema?.length !== 1 || Table.KeySchema[0].AttributeName !== "id" ||
        Table.KeySchema[0].KeyType !== "HASH")
      throw new Error(`Unexpected table schema for ${model}`);
  }
}

function readStaging() {
  verifyAwsTarget();
  const season = getRecord("Season", target.seasonId);
  if (season?.slug?.S !== target.seasonId || Number(season.year?.N) !== target.year ||
      season.isTestSeason?.BOOL !== false || season.isActive?.BOOL !== true || season.status?.S !== "draft")
    throw new Error("Staging bowl-2026 must be the active, non-test season in draft");
  const config = getRecord("SeasonConfig", `season-config-${target.seasonId}`);
  if (config?.seasonId?.S !== target.seasonId)
    throw new Error("Expected staging SeasonConfig is missing");
  const scan = scanSeason("Game");
  if (!Array.isArray(scan.Items)) throw new Error("Could not verify the staging schedule");
  return scan.Items.map((row) => Object.fromEntries(
    Object.entries(row).map(([field, attribute]) => [field, fromAttribute(attribute)]),
  ));
}

export function initialImportTransaction(creates, now) {
  const seasonCheck = {
    ConditionCheck: {
      TableName: table("Season"),
      Key: { id: string(target.seasonId) },
      ConditionExpression: "#status = :draft AND isTestSeason = :false AND isActive = :true AND slug = :slug",
      ExpressionAttributeNames: { "#status": "status" },
      ExpressionAttributeValues: {
        ":draft": string("draft"), ":false": { BOOL: false }, ":true": { BOOL: true }, ":slug": string(target.seasonId),
      },
    },
  };
  return {
    TransactItems: [seasonCheck, ...creates.map((game) => ({
      Put: {
        TableName: table("Game"),
        ConditionExpression: "attribute_not_exists(id)",
        Item: Object.fromEntries(Object.entries({ ...game, createdAt: now, updatedAt: now, __typename: "Game" })
          .filter(([, value]) => value !== null).map(([name, value]) => [name, toAttribute(value)])),
      },
    }))],
  };
}

async function main(args) {
  const [mode, confirmation] = args;
  if (!["--feed", "--preview", "--apply"].includes(mode) ||
      args.length !== (mode === "--apply" ? 2 : 1))
    throw new Error("Usage: node scripts/import-espn-2026.mjs --feed | --preview | --apply <preview-digest>");
  const response = await fetch(ESPN_SCOREBOARD_URL, { signal: AbortSignal.timeout(15_000) });
  if (!response.ok) throw new Error(`ESPN HTTP ${response.status}`);
  const { games, rejected } = normalizeEspnSchedule(await response.json(), target);
  if (rejected.length) console.table(rejected);
  if (rejected.length || games.length < 40 || games.length > 98 || games.some((game) => game.status !== "scheduled") ||
      !games.some((game) => game.bowlName === "College Football Playoff National Championship Presented by AT&T"))
    throw new Error("ESPN response is unsuitable for the initial 2026 preseason import");
  const placeholders = games.filter((game) => [game.teamAAbbr, game.teamBAbbr].includes("TBD"));
  console.log(`${games.length} scheduled games, ${placeholders.length} unresolved CFP matchups. ${games[0].kickoffAt} through ${games.at(-1).kickoffAt}.`);
  if (mode !== "--apply") console.table(games.map(({ sourceEventId, bowlName, kickoffAt, teamAAbbr, teamBAbbr }) =>
    ({ sourceEventId, bowlName, kickoffAt, matchup: `${teamAAbbr} at ${teamBAbbr}` })));
  if (mode === "--feed") return;

  const outputUrl = `https://${branch}.${amplifyAppId}.amplifyapp.com/amplify_outputs.json`;
  const outputResponse = await fetch(outputUrl, { signal: AbortSignal.timeout(15_000) });
  if (!outputResponse.ok) throw new Error(`Could not verify served outputs: HTTP ${outputResponse.status}`);
  const outputs = await outputResponse.json();
  if (outputs.data?.url !== appSyncEndpoint || outputs.data?.aws_region !== region)
    throw new Error("The served staging outputs point to another backend");
  const stored = readStaging();
  const creates = planInitialImport(games, stored);
  if (creates.length && ["Entry", "Pick"].some((model) => scanSeason(model, { Select: "COUNT" }).Count !== 0))
    throw new Error("Existing entries or picks block an initial schedule import");
  const digest = createHash("sha256").update(JSON.stringify({
    accountId, appSyncEndpoint, target, games, creates,
    existingIds: stored.map((row) => row.id).sort(),
  })).digest("hex");
  console.log(`Verified staging ${branch} / ${appSyncApiId} / ${target.seasonId}. Create ${creates.length}, retain ${stored.length}.`);
  if (mode === "--preview") {
    console.log(`Apply confirmation: ${digest}`);
    return;
  }
  if (confirmation !== digest) throw new Error("The staging or ESPN plan changed. Run a fresh preview.");
  if (Date.now() >= Date.parse(games[0].kickoffAt))
    throw new Error("The first game has started. This preseason importer is closed.");
  if (creates.length === 0) return;
  aws(["dynamodb", "transact-write-items"], initialImportTransaction(creates, new Date().toISOString()));
  const remaining = planInitialImport(games, readStaging());
  if (remaining.length) throw new Error("Post-write verification found missing Game rows.");
  console.log(`Imported and verified ${creates.length} staging Game records. The season remains draft.`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main(process.argv.slice(2)).catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}

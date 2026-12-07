// CONFIG — APP — AMPLIFY
import { defineBackend } from "@aws-amplify/backend";
import { auth } from "./auth/resource.ts";
import { data } from "./data/resource.ts";
import { espnGameSync } from "./functions/espn-game-sync/resource.ts";
import { Duration, Stack } from "aws-cdk-lib";
import { PolicyStatement } from "aws-cdk-lib/aws-iam";
import { Schedule, ScheduleExpression } from "aws-cdk-lib/aws-scheduler";
import { LambdaInvoke } from "aws-cdk-lib/aws-scheduler-targets";

/**
 * Amplify Gen 2 staging backend foundation.
 *
 * This branch is intended for a separate staging Amplify Console app and must
 * not replace the current production Gen 1 app or domain wiring.
 *
 * Data resources are staged here for the Gen 2 backend only. Production Gen 1
 * resources remain preserved under `leaderboard/amplify-gen1-legacy/`.
 */
// Only the live branch pipeline may provision the seasonal sync.
const buildEnv = (globalThis as typeof globalThis & {
  process?: { env: Record<string, string | undefined> };
}).process?.env;
const enableEspnSync =
  buildEnv?.AWS_APP_ID === "d1mqezo38x3xb8" &&
  buildEnv.AWS_BRANCH === "gen2-updates";
const backend = defineBackend({ auth, data, espnGameSync });
const sync = backend.espnGameSync;
const games = backend.data.resources.tables["Game"];
const lambda = sync.resources.lambda;
sync.addEnvironment("ESPN_GAME_TABLE", games.tableName);
lambda.addToRolePolicy(new PolicyStatement({
  actions: ["dynamodb:Query"],
  resources: [`${games.tableArn}/index/gamesBySeasonIdAndKickoffAt`],
  conditions: { "ForAllValues:StringEquals": { "dynamodb:LeadingKeys": ["bowl-2026"] } },
}));
lambda.addToRolePolicy(new PolicyStatement({
  actions: ["dynamodb:UpdateItem"],
  resources: [games.tableArn],
  conditions: {
    "ForAllValues:StringLike": { "dynamodb:LeadingKeys": ["game-bowl-2026-*"] },
    "ForAllValues:StringEquals": { "dynamodb:Attributes": [
      "id", "seasonId", "sourceEventId", "espnSyncPaused", "updatedAt",
      "status", "statusDetail", "teamAScore", "teamBScore", "winnerTeam",
    ] },
  },
}));
lambda.configureAsyncInvoke({ retryAttempts: 0, maxEventAge: Duration.minutes(2) });
sync.resources.cfnResources.cfnFunction.reservedConcurrentExecutions = 1;
if (enableEspnSync) {
  new Schedule(Stack.of(lambda), "Bowl2026ScoreRefresh", {
    schedule: ScheduleExpression.rate(Duration.minutes(2)),
    target: new LambdaInvoke(lambda, {
      retryAttempts: 0,
      maxEventAge: Duration.minutes(2),
    }),
    start: new Date("2026-12-12T16:50:00Z"),
    end: new Date("2027-01-27T17:00:00Z"),
  });
}

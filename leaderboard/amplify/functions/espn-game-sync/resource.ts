import { defineFunction } from "@aws-amplify/backend";

export const espnGameSync = defineFunction({
  name: "espn-game-sync",
  entry: "./handler.mjs",
  resourceGroupName: "data",
  runtime: 22,
  memoryMB: 128,
  timeoutSeconds: 8,
  logging: { format: "text", retention: "1 week" },
});

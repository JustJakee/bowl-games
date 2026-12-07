# ESPN 2026 staging schedule

Run from `leaderboard/` on `gen2-updates`.

1. `node scripts/import-espn-2026.mjs --feed` validates and lists the live ESPN schedule without AWS access.
2. `node scripts/import-espn-2026.mjs --preview` verifies the authenticated AWS account, deployed branch, served AppSync endpoint, and draft `bowl-2026` season. It prints the create and retain counts plus a confirmation digest.
3. `node scripts/import-espn-2026.mjs --apply <preview-digest>` fetches and checks both sources again. It conditionally creates all missing games in one DynamoDB transaction and rereads staging to confirm the records. A changed feed or conflicting existing row requires review.

The importer only creates games for the staging draft. It preserves existing game IDs and refuses a first import into a season with entries or picks. It never sets season status or the picks window. A rerun after a successful import should plan zero creates.

The imported feed includes the Celebration Bowl and seven unresolved CFP matchups. After deploying the eligibility change, rows with unresolved teams stay in storage and are excluded from the player schedule, required picks, and the championship tiebreaker. Before enabling automatic matchup updates for a contest that is already open, keep its published pick list and tiebreaker eligibility fixed so later team assignments cannot change entry requirements.

## Live scores and tiebreaker

The `gen2-updates` live Amplify branch provisions the score worker in the existing Ohio backend. It polls ESPN every two minutes from December 12, 2026 at 10:50 a.m. Central through January 27, 2027 at 11:00 a.m. Central. It updates score and result fields only. Team or kickoff changes are flagged for review. Setting a Game's DynamoDB Boolean `espnSyncPaused` to `true` pauses its automatic score updates. The job leaves stored finals available for manual correction.

Use **Admin → Tiebreaker** while the season is in draft. Select a confirmed matchup whose combined final score players should guess, or choose **No tiebreaker**. A game cannot be switched after players have saved guesses for it.

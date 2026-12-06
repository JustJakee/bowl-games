# Real 2026 preseason preparation (proposal only)

No AWS records or hosting settings are changed by this plan. The `gen2-updates`
staging branch currently selects `test26-r2`; keep both existing test seasons.

## Proposed records

Create these two records with the existing admin-authorized Season and
SeasonConfig model operations, only after a fresh read-only collision check and
explicit approval:

```json
{
  "Season": {
    "id": "bowl-2026",
    "year": 2026,
    "name": "2026 Bowl Games",
    "slug": "bowl-2026",
    "status": "draft",
    "entryFeeCents": 500,
    "isActive": true,
    "isTestSeason": false
  },
  "SeasonConfig": {
    "id": "season-config-bowl-2026",
    "seasonId": "bowl-2026",
    "picksOpenAt": "2099-01-01T00:00:00.000Z",
    "picksLockAt": "2099-01-02T00:00:00.000Z",
    "tieBreakerRequired": true
  }
}
```

The 2099 interval is a holding value, not a published opening date. The draft
state denies player entry and pick writes. Zero Games means the server has no
first kickoff and cannot open picks even if the season status changes by mistake.
The pending page does not display the holding date while the season is draft.
Do not create Games, Entries, Picks, payment changes, or payouts as part of this
preparation.

## Read-only staging preview

On December 5, 2026, the verified `gen2-updates` staging account/API had no
`bowl-2026` ID, slug, or season reference in Season, SeasonConfig, Game, Entry,
Pick, or SeasonPayout. This check must be repeated immediately before creation.

## Activation after separate approval

1. Review and deploy the pending-page presentation change on `gen2-updates`.
2. Reverify the AWS account, Amplify app/branch, AppSync API, and absence of the
   proposed ID/slug. Preview the two exact model writes, then obtain explicit
   approval before creating them. Confirm one Season, one SeasonConfig, and zero
   Games, Entries, Picks, and SeasonPayouts for `bowl-2026`.
3. Only then change the `gen2-updates` hosting branch override to
   `VITE_ACTIVE_SEASON_SLUG=bowl-2026` and rebuild. Keep the previous test-season
   records and Cognito pool untouched.
4. In staging, register and verify a new email, approve it with an existing
   admin, complete its profile, and confirm the Dashboard shows Season Pending.
   Direct `createSeasonEntry`, `updateSeasonEntry`, and `saveSeasonPick` requests
   must be rejected. Confirm the existing admin routes still work.
5. After the official schedule exists, add the reviewed Games, replace both
   holding timestamps with real UTC times (open before lock; lock no later than
   the first kickoff), verify the configuration, and only then set Season status
   to `open`. Do not use the test-season seed or reset utilities for this season.

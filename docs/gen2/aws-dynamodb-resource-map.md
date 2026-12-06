# Bob's Bowl Games — AWS DynamoDB resource map

[Index](README.md)

## Environment

| Property              | Value                                |
| --------------------- | ------------------------------------ |
| Application           | Bob's Bowl Games Gen 2               |
| AWS Region            | `us-east-2` (Ohio)                   |
| AWS Amplify App ID    | `d1mqezo38x3xb8`                     |
| Deployed Branch       | `gen2-updates`                       |
| AppSync API ID        | `fc74wtinsjcspi74ytcwustquu`        |
| DynamoDB Table Suffix | `-fc74wtinsjcspi74ytcwustquu-NONE`   |

The friendly names below are documentation aliases only. AWS Amplify manages
the actual DynamoDB tables; do not rename them.

## Gen 2 DynamoDB tables

| Friendly name        | Actual DynamoDB table                                | Purpose                                                                   |
| -------------------- | ---------------------------------------------------- | ------------------------------------------------------------------------- |
| Seasons              | `Season-fc74wtinsjcspi74ytcwustquu-NONE`             | Season identity, year, status, active/test flags, and entry fee           |
| Season Settings      | `SeasonConfig-fc74wtinsjcspi74ytcwustquu-NONE`       | Picks-open and lock dates, scoring configuration, and tiebreaker settings |
| Bowl Games           | `Game-fc74wtinsjcspi74ytcwustquu-NONE`               | Bowl matchups, kickoff times, teams, scores, and results                  |
| Player Entries       | `Entry-fc74wtinsjcspi74ytcwustquu-NONE`              | Season participation and player payment status                            |
| Player Picks         | `Pick-fc74wtinsjcspi74ytcwustquu-NONE`               | Players' selected teams for individual games                              |
| Player Profiles      | `UserProfile-fc74wtinsjcspi74ytcwustquu-NONE`        | Player profile details, including usernames                               |
| Season Payouts       | `SeasonPayout-fc74wtinsjcspi74ytcwustquu-NONE`       | Published prize amounts and payout allocation                             |
| Admin Audit Log      | `AdminAction-fc74wtinsjcspi74ytcwustquu-NONE`        | Administrative action records                                             |
| Archived Submissions | `ArchivedSubmission-fc74wtinsjcspi74ytcwustquu-NONE` | Archived submission records                                               |

## Other tables visible in the AWS account

These supplied table names are not part of the identified Gen 2 AppSync model
group. Their ownership was not independently verified. Names containing `...`
are patterns, not complete table names.

| Table or name pattern                                      | Notes                                                                  |
| ---------------------------------------------------------- | ---------------------------------------------------------------------- |
| `bowlpicks-prod`                                           | Existing separately named table; legacy ownership and use not verified |
| `URLShortener`                                             | Separate application/resource; ownership not verified        |
| `amplify-bertishprofessional-...-PromoCodesTable...`       | Separate promotional-code storage                            |
| `amplify-bertishprofessional-...-PromoRedemptionsTable...` | Separate promotional-code redemption storage                 |

Do not modify or delete these tables as part of Gen 2 cleanup without
independently confirming their ownership and dependencies.

## Operational notes

- AWS Amplify Gen 2 manages the application backend resources.
- The `gen2-updates` branch is the tested staging environment being prepared
  for production.
- The existing simulated seasons are `test26` and `test26-r2`.
- The proposed real 2026 season ID/slug is `bowl-2026`.
- Cognito authentication users are managed separately from DynamoDB
  `UserProfile` records.
- Game records and scores are separate from the player Picks and Entries that
  reference them.
- Test-data cleanup must account for related tables and records; deleting a
  Season alone is not sufficient.
- The existing `test26-r2` reset preview covers Season, SeasonConfig, Game,
  Entry, and Pick. It does not cover SeasonPayout, UserProfile, or Cognito users.
- Prefer the application's authorized AppSync/Amplify data operations over
  manually editing DynamoDB records.

## Quick navigation

In the AWS Console, go to **DynamoDB → Tables → Explore table items** in region
`us-east-2`. Filter table names by AppSync API ID
`fc74wtinsjcspi74ytcwustquu` to find the known Gen 2 model tables in this
environment.

## Launch transition note

As of December 5, 2026, the real `bowl-2026` season has been
[prepared as a proposal](../backend/real-2026-preseason-plan.md). Production
activation and test-data cleanup require separate verification. Update this
section after the active season is switched and registration opens.

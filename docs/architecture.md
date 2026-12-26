# OctoFit Tracker architecture

OctoFit Tracker is a three-tier application for a school fitness program. The starter code includes API contracts and intentionally incomplete implementation points so you can use GitHub Copilot agent mode in a test-driven loop.

![Three-tier OctoFit architecture](../.github/images/octofit-architecture.svg)

## Tier boundaries

- **Presentation tier**: React 19, Vite, React Router, Bootstrap, and a shared API client in `octofit-tracker/frontend/src`.
- **Logic tier**: Express and TypeScript routes/services in `octofit-tracker/backend/src` expose `/api/*` behavior on port `8000`.
- **Data tier**: Mongoose models and seed data in `octofit-tracker/backend/src/models` and `src/scripts/seed.ts` persist to MongoDB on port `27017`.

## Ports and environment rules

- MongoDB: `27017`
- Express API: `8000`
- Vite frontend: `5173`
- The browser calls relative `/api` paths. Vite proxies them to `http://localhost:8000`, so the unauthenticated API port stays private in Codespaces. `VITE_API_BASE_URL` can override the base URL.

## API contract

| Capability | Method and path | Expected behavior |
| --- | --- | --- |
| Activity tracking | `GET /api/activities`, `POST /api/activities` | List and create valid activity records. POST accepts `userId`, `teamId`, `type`, and `minutes`; `userId` and `teamId` must be well-formed IDs for an existing user and team; otherwise respond with a deliberate 4xx (never a 500 from a cast error). A created activity stores the submitted `user`, `team`, `type`, and `minutes` plus computed `points` and `occurredAt`. |
| Teams | `GET /api/teams`, `POST /api/teams` | List and create teams with members. Created and listed teams keep the submitted `name` and `mascot`. Reject a team without a name with `400`. |
| Leaderboard | `GET /api/leaderboard` | Return teams ordered by the sum of their activity points, highest first. Each entry has `teamName`, `totalPoints`, and a 1-based `rank`. |
| Workout suggestions | `GET /api/workouts/suggestions/:userEmail` | Recommend workouts from recent activity patterns for the matching seeded user's email address. The first suggestion's `focus` matches that user's goal or recent activity, with a `reason` explaining why. An email with no matching user returns a deliberate 4xx (for example, `404`). |

## Implementation decisions

Record your plan here before editing code.

- Presentation tier decision: Implement focused React route components in `frontend/src/components` and keep network access in `frontend/src/api/client.ts`. Render loading (`role="status"`), empty, and error (`role="alert"`) states with accessible text. Keep route layout and navigation in `App.tsx`.
- Logic tier decision: Keep Express route definitions responsible for HTTP status and JSON response shape, and keep database operations and aggregation rules in `backend/src/services/octofitService.ts`. Convert invalid input and missing references into deliberate 4xx responses instead of allowing Mongoose cast or validation errors to become 500 responses.
- Data tier decision: Add required Mongoose fields and defaults in `backend/src/models`, default team members to an empty array, and retain model references for users, teams, and activities. Use `backend/src/scripts/seed.ts` for repeatable representative records and preserve unrelated existing records.
- Activity tracking approach: Validate `userId`, `teamId`, `type`, and `minutes`; verify both IDs are valid and refer to existing records; compute a positive `points` value and set `occurredAt` when creating the activity. Serialize references and list data with the submitted user/team IDs and stored activity fields.
- Team management approach: Require `name` and `mascot`, default `members` to an empty array, validate submitted member IDs as needed, and return team data in a consistent `{ name, mascot, members }` shape for create and list operations.
- Leaderboard approach: Aggregate activity `points` by team, sort descending by `totalPoints`, and add a 1-based `rank` to each team result. Return equal-ranked totals deterministically by team name only if needed, but preserve the contract's descending-points order.
- Workout suggestions approach: Resolve the user by the decoded `:userEmail` path parameter. If no user exists, return a 404. Choose suggestions whose `focus` matches the user's `fitnessGoal` or recent activity pattern, and include a human-readable `reason` that explains the match.

## Test plan

Record the commands you run and what each failure means.

- Data-tier command: `npm run test:data --prefix octofit-tracker/backend`.
  - Start here. Failures mean Mongoose schemas, required fields, defaults, reference links, or seed behavior do not satisfy the data contract.
  - Implement the missing model validation and seed behavior, then rerun this command until all data-contract tests pass.
- API command: `npm run test:api --prefix octofit-tracker/backend`.
  - Run after the data contract passes. Failures mean activity/team HTTP behavior, leaderboard aggregation, or workout matching is incomplete.
  - Implement one capability at a time: activities, teams, leaderboard, then workout suggestions. Use the API test output to verify exact status codes and response shapes.
- Frontend command: `npm test --prefix octofit-tracker/frontend`.
  - Run after the API contract passes. Failures mean route components are not fetching or rendering contract data, or are missing loading, empty, and accessible error states.
  - Implement only the route/component behavior covered by the failing test, using the shared API client and relative `/api` paths.
- Backend build command: `npm run build --prefix octofit-tracker/backend`.
  - Run after backend tests pass to catch TypeScript errors without emitting files.
- Frontend build command: `npm run build --prefix octofit-tracker/frontend`.
  - Run after frontend tests pass to verify TypeScript and the Vite production bundle.
- Combined verification:
  - Run `npm test --prefix octofit-tracker/backend` and `npm test --prefix octofit-tracker/frontend` only after the focused test suites and builds pass.
  - Do not commit, push, or open a pull request; leave those steps to the learner after all tiers pass.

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

- Presentation tier decision: Keep React components focused on routing, rendering, loading, empty, and error states. Fetch all remote data through the shared API client in `octofit-tracker/frontend/src/api/client.ts`; do not call `fetch` directly from feature components. Preserve relative `/api` URLs so Vite's port `5173` proxy reaches the Express port `8000`, while allowing `VITE_API_BASE_URL` to override the base when needed.
- Logic tier decision: Keep Express routes limited to HTTP request/response wiring and delegate validation and data operations to `octofit-tracker/backend/src/services/octofitService.ts`. Convert invalid IDs, missing references, and malformed input into deliberate 4xx responses rather than Mongoose cast errors or 500 responses.
- Data tier decision: Define required Mongoose validation for users, teams, activities, and workouts. Use ObjectIds for user/team relationships, store only validated application data, and keep seeding idempotent so representative records are upserted without clearing unrelated application data.
- Activity tracking approach: Validate `userId`, `teamId`, `type`, and `minutes` before writing. Confirm both IDs are well-formed, exist, and then create an activity that stores the referenced `user` and `team`, submitted `type` and `minutes`, computed positive `points`, and `occurredAt`. List activities from Mongoose and preserve the API envelope `{ activities: [...] }`.
- Team management approach: Require a team name and mascot, default the `members` array to an empty array, and retain submitted member ObjectIds. Reject a team without a name with `400`. Return created and listed teams through the `{ team: ... }` and `{ teams: [...] }` envelopes with stable ObjectId representations for JSON.
- Leaderboard approach: Aggregate activity `points` by team and sum each team's points. Return teams highest-total-first, then assign a 1-based rank in the result. Return the `{ leaderboard: [...] }` envelope with `teamName`, `totalPoints`, and `rank`.
- Workout suggestions approach: Resolve the URL email to an existing user. Derive the first recommendation from the user's fitness goal or recent activity pattern, and return matching Workout documents with a human-readable `reason`. Return a deliberate 4xx when the email has no matching user.

## Test plan

Record the commands you run and what each failure means.

- Baseline: The backend currently has 15 failing tests, and the API contract suite currently has 4 failing tests.
- Data-tier command: `npm run test:data --prefix octofit-tracker/backend` — verifies required Mongoose fields, relationship arrays, and idempotent seed behavior. Failures indicate missing model validation or unsafe seed behavior before API work begins.
- API command: `npm run test:api --prefix octofit-tracker/backend` — verifies activity validation and creation, team creation, leaderboard ordering/ranking, and workout recommendation behavior. Failures indicate missing service-layer validation or incorrect API aggregation/lookup logic.
- Frontend command: `npm test --prefix octofit-tracker/frontend` — verifies all routes, shared API-client usage, loading and empty states, API error alerts, and rendering of activity, team, leaderboard, and workout data.
- Integration command: Run the MongoDB-backed data/API tests together only after both contract suites pass, so Mongoose, in-memory MongoDB, Express, and HTTP serialization are exercised in the same implementation.
- Backend build command: `npm run build --prefix octofit-tracker/backend` — verifies the Express/TypeScript implementation has no type errors.
- Frontend build command: `npm run build --prefix octofit-tracker/frontend` — verifies React/TypeScript and Vite compilation and production bundling.
- Final verification: Run all five test/build commands in a clean implementation state and confirm no direct component `fetch` calls bypass the shared API client.

## Smallest safe implementation sequence

1. Complete and validate the Mongoose models, starting with required fields and relationship types.
2. Make seed behavior representative and idempotent by upserting only demo records and preserving unrelated sentinels.
3. Run the data contract suite before backend feature logic.
4. Implement validated activity creation and team creation in the service layer, with routes retaining only HTTP wiring.
5. Implement leaderboard aggregation and ranked team totals.
6. Implement email lookup and workout recommendation matching.
7. Run the API contract suite and backend build.
8. Replace frontend placeholders one capability at a time using the shared API client and accessible loading, empty, and error states.
9. Run the frontend test suite and build.
10. Run the integration/data/API verification and final builds. This order establishes the data and HTTP contracts before presentation work and prevents frontend rework caused by unstable backend behavior.

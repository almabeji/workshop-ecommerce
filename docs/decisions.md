# Decisions

## Phase 1

- Choice: monorepo npm avec workspaces.
- Alternatives: repositories backend/frontend séparés.
- Reason: one install/build/test workflow while keeping two separate applications.

## Phase 0

- Choice: keep Docker Desktop and native PowerShell as the primary local environment.
- Alternatives: WSL2-based development.
- Reason: Docker, Node.js and Stripe CLI are operational in the current Windows environment; WSL2 requires no prerequisite change for this audit.

## Phase 2

- Choice: MongoDB Memory Server for model tests and Atlas as the production/local database.
- Alternatives: tests against a shared local MongoDB or a live Atlas database.
- Reason: memory isolation makes model tests repeatable while Atlas credentials remain a separate external configuration step.
- Follow-up: keep the user's MongoDB URI in the ignored `backend/.env` for local runs; never print it in verification output.

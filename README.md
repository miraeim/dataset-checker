# Dataset Checker
[![CI](https://github.com/miraeim/dataset-checker/actions/workflows/ci.yml/badge.svg)](https://github.com/miraeim/dataset-checker/actions/workflows/ci.yml)
A small web service and REST API for checking local planning authority
conservation-area CSV files against the Planning Data specification before
publishing.

## Running locally

Prerequisites: Node.js 22+

Start the service:

    npm install
    npm start

The service runs at http://localhost:3000

- Web interface (GOV.UK Frontend): http://localhost:3000/
- JSON API: `POST /checks` and `GET /checks/{id}`

Run the tests and type check:

    npm test
    npm run typecheck

There is no Dockerfile. It was optional, and I chose to spend the time on
validation and tests.

### Quick API example

Upload a CSV file for asynchronous validation:

    curl -i -X POST http://localhost:3000/checks -F "file=@sample-data/conservation-area-sample.csv"

This returns `202 Accepted` with a check id immediately. Fetch the status and report:

    curl -s http://localhost:3000/checks/<CHECK_ID>

## Project structure

- `src/domain/`: CSV parsing, specification rules and geometry checks. No HTTP or storage.
- `src/queue/`: the background worker that runs checks after the upload returns.
- `src/store/`: the `ChecksStore` interface and its in-memory implementation.
- `src/routes/`: the JSON API and the GOV.UK Frontend pages. No business rules.
- `test/`: unit tests for the validator and integration tests for the API.
- `sample-data/`: the sample CSV from the brief.

## Key design decisions and trade-offs

- **Separate validation logic (`src/domain/`).** CSV parsing, specification
  rules and WKT geometry checks are plain TypeScript functions, separate from
  Express and storage. The rules are easy to read and can be unit tested without
  an HTTP server.
- **Background processing (`src/queue/checkWorker.ts`).** `POST /checks` creates
  a `pending` record and schedules validation with `setImmediate`, returning
  `202` straight away. Trade-off: `setImmediate` only defers the work. It still
  runs on the main thread, so a very large file would block other requests.
  `worker_threads` or a real queue would fix that.
- **Interface-based storage (`src/store/checksStore.ts`).** A `ChecksStore`
  interface backed by an in-memory `Map`, so SQLite or PostgreSQL can be swapped
  in later without changing routes or validation.
- **Lightweight WKT geometry check (`src/domain/geometry.ts`).** A small
  hand-written parser for `POLYGON` and `MULTIPOLYGON` that checks ring closure,
  at least 4 points per ring, and England's approximate bounding box
  (longitude -6.5 to 2.0, latitude 49.8 to 55.9). It does not check
  self-intersection, ring orientation or holes. In production I would use a
  proper geometry library.
- **Shared backend (`src/routes/`).** The JSON endpoints and the Nunjucks /
  GOV.UK Frontend pages use the same store and worker.
- **No build step.** `npm start` runs the TypeScript directly with `tsx`, which
  keeps setup simple. A production image would compile first.

## Assumptions

- **Row numbers** are spreadsheet-style: row 1 is the header and row 2 is the
  first data row. Blank lines in the file are skipped.
- **Missing required column:** the whole file fails, with one issue per missing
  column and no row-level checks.
- **Unknown columns** (such as `ward` in the sample) are reported as one warning
  per column on row 1, and do not fail the file.
- **Duplicate references:** the first occurrence is valid and later ones are errors.
  An empty reference is reported as missing, not as a duplicate.
- **Dates** must match `YYYY-MM-DD` and be real calendar dates (so `2001-02-30`
  is rejected). An end-date equal to the start-date is valid.
- **Organisation** must match `local-authority:` followed by letters, numbers,
  hyphens or underscores. The exact code format is my assumption.
- **Excel files:** a leading byte order mark (added by Excel's "CSV UTF-8") is
  handled when parsing.
- **Summary fields** are `totalRows`, `validRows`, `errorCount` and `warningCount`.

## Testing approach

- **Unit tests (`test/validator.test.ts`)** run the validator against the sample
  CSV and edge cases:  missing required columns, duplicate references, invalid dates such
  as 2001-02-30, date order, invalid URLs, malformed organisation, degenerate
  polygons, out-of-bounds coordinates, byte order mark.
- **Integration tests (`test/api.test.ts`)** use Supertest to check that
  `POST /checks` returns `202` with a `pending` status, that the check becomes
  `complete` after the worker runs, and that `GET /checks/:id` returns the
  summary and issues.
- **Not tested:** browser end-to-end tests, visual checks and automated
  accessibility checks. The GOV.UK pages were checked manually.

## Continuous integration

 `.github/workflows/ci.yml` runs on every push and pull request: install with `npm ci`, type check, and test.

## What I would add or change before production

- **Persistent database and real queue.** Replace the in-memory `Map` and
  `setImmediate` worker with PostgreSQL (or SQLite) and a queue such as SQS or
  BullMQ, with retries and a dead-letter queue, so checks survive restarts and
  scale across instances. Today a restart loses all results, and a second
  server instance would not share them.
- **Worker error handling.** Wrap the worker body in a `try/catch` that marks the
  check `failed`, so an unexpected error cannot leave a check pending or crash
  the process.
- **Upload limits and streaming.** Add a file size limit and file type checks,
  and stream large CSVs instead of holding them in memory (`multer.memoryStorage()`).
- **Authentication and rate limiting** on the API and upload endpoints.
- **Operations.** Structured logging, configuration from environment variables,
  a health check endpoint, clean-up of old checks, and a Dockerfile.
- **Linting in CI** (ESLint with `no-var` and `eqeqeq`).
- **Validation code.** Split the per-row checks into one function per rule, and
  make the duplicate-reference message say which row it first appeared on.
- **Better geometry validation** using a proper library, as described above.
- **Accessibility testing** with axe, plus browser tests with Playwright.
- **Publisher features.** Downloadable error reports (CSV or JSON) and automatic
  status polling on the pending results page.
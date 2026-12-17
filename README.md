## Dataset Checker

A small web service and REST API for checking local planning authority conservation-area CSV files against the Planning Data specification before publishing.

### Running Locally


**Prerequisites**

• Node.js 22+

__Start the service__

npm install
npm start

The service runs at http://localhost:3000:
• Web interface (GOV.UK Frontend): http://localhost:3000/
• JSON API: POST /checks and GET /checks/{id}

### Run tests and type-checking

npm test
npm run typecheck

__Quick API Example (curl)__

Upload a CSV file for asynchronous validation:

`curl -i -X POST http://localhost:3000/checks \
  -F "file=@sample-data/conservation-area-sample.csv"`

This returns 202 Accepted with a check id immediately. Fetch the status and report:

`curl -s http://localhost:3000/checks/<CHECK_ID>`


### Key Design Decisions & Trade-offs

• Separate validation logic (src/domain/): Kept CSV parsing, specification rules, and WKT geometry checks as plain TypeScript functions separate from Express routes and storage. This makes the rules easy to read and fast to unit test without running an HTTP server.
• Background processing (src/queue/checkWorker.ts): POST /checks creates a pending check record and schedules validation using setImmediate, returning 202 Accepted immediately so file validation does not block the HTTP request.
• Interface-based storage (src/store/checksStore.ts): Used a ChecksStore interface backed by an in-memory Map (standard Repository pattern) so a database implementation like SQLite or PostgreSQL can be swapped in later without changing routes or validation rules.
• Lightweight WKT geometry check (src/domain/geometry.ts): Built a focused parser for WKT POLYGON and MULTIPOLYGON strings that checks ring closure, minimum vertex counts (at least 4 points per closed ring), and England's approximate bounding box (lon -6.5 to 2.0, lat 49.8 to 55.9), avoiding native GIS dependencies.
• Shared backend for API and GOV.UK Frontend (src/routes/): Both the JSON endpoints and the Nunjucks / GOV.UK Frontend pages use the same store and background worker.

### Assumptions

• CSV row numbering: Row numbers in issue reports are 1-indexed to match actual CSV line numbers (Row 1 is the header row; Row 2 is the first data row).
• Duplicate references: The first occurrence of a reference is treated as valid, and any subsequent duplicate rows in the same file are flagged as errors.
• Date comparisons: end-date equal to start-date is valid ("must not be before start-date").
• Unknown columns: Extra columns not listed in the specification (such as `ward` in the sample CSV) are reported as warning issues on Row 1 and do not fail the upload.
• Summary fields: Defined the check summary as totalRows, validRows, errorCount, and warningCount.

### Testing Approach

• Unit tests (test/validator.test.ts): Tested the validation engine directly against sample-data/conservation-area-sample.csv and edge cases (missing required columns, duplicate references, invalid calendar dates like 2001-02-30, date order, invalid URLs, malformed organisation prefixes, degenerate polygons, and out-of-bounds coordinates).
• Integration tests (test/api.test.ts): Used Supertest to verify that POST /checks returns 202 with pending status immediately, transitions to complete after the background worker runs, and returns the expected summary and issues via GET /checks/:id.
• What was not tested: Browser end-to-end tests (such as Playwright) and visual regression tests-did not get that far, relying instead on route/unit tests and manual verification of the GOV.UK Frontend pages.

### What I Would Add Before Production

1. Persistent database & real queue: Replace the in-memory Map and setImmediate worker with a persistent database (such as PostgreSQL or SQLite) and a dedicated background queue (such as AWS SQS or BullMQ) so check results survive server restarts and scale cleanly.
2. File size limits & streaming: Add upload size limits and stream large CSV files rather than holding the entire file in memory (multer.memoryStorage()).
3. Authentication & rate limiting: Protect the API and upload endpoints with authentication and rate limiting.
4. Downloadable error reports & auto-refresh: Let council publishers download the issues list as a CSV/JSON file to fix rows offline, and add automatic status polling on the pending results page.
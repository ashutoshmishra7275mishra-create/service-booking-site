# Assumptions, Decisions, and Workflow Log (Task 1)

## 1. Initial Input Analysis
Supplied input files preserved unmodified in `data/` and `validation/`:
- `data/practice-data.csv`: 24 synthetic service records with 5 fields (`service_id`, `name`, `duration_min`, `price`, `available_slot`).
- `data/data-dictionary.csv`: Field schema defining `service_id` as a synthetic text identifier, and `name`, `duration_min`, `price`, and `available_slot` as fictional practice values.
- `data/mock-input.json`: JSON representation of the same 24 synthetic records.
- `validation/validation-template.csv`: Template defining required validation columns (`test_id`, `test_case`, `expected`, `observed`, `pass_fail`, `evidence`).

## 2. Documented Assumptions
- **A1 — Synthetic Dataset Only**: All records represent fictional practice data (`Sample A`, `Sample B`, `Sample C`, `SERVICE-0001`–`SERVICE-0024`). No real customer, client, credential, or personal information is included anywhere.
- **A2 — Price Unit (`price`)**: `data-dictionary.csv` lists `price` as a numeric fictional practice value without specifying a currency code. For clear UI presentation, `js/app.js` formats `price` with `₹` (`\u20b9`, `CURRENCY` constant in `js/app.js`). Changing that single constant switches the currency unit globally.
- **A3 — Duration Unit (`duration_min`)**: `duration_min` is interpreted as whole minutes (`1` to `480` minutes max per service). Longer durations display both hours/minutes and the explicit minute count (e.g., `1 h 24 min (84 min)`) so the source unit remains visible, accompanied by semantic `<time datetime="PT84M">`.
- **A4 — Slot Format (`available_slot`)**: Interpreted as 24-hour `HH:MM` start times (`00:00` to `23:59`). In `practice-data.csv`, the distinct slots are `09:00` (4 services), `11:00` (11 services), and `15:30` (9 services).
- **A5 — Identifier Preservation (`service_id`)**: Preserved strictly as text matching `^SERVICE-\d{4}$` and checked for uniqueness across the dataset.

## 3. Data Integrity & Validation Decisions
- **No Silent Replacement**: Per the Learning Guide, missing or invalid fields are never silently defaulted, repaired, or coerced into fallback values. `Slotwise.validate()` accepts valid rows into `good` and records rejected rows in `bad` with row numbers and field-specific reasons.
- **Visible Error Reporting**: When invalid rows exist, `issuesHtml()` renders an accessible `<details class="issues">` disclosure listing each rejected row and error reason, while valid rows still render normally.
- **Zero-Build Static Delivery**: Because reviewers may open `index.html` directly via `file://` or serve the directory over HTTP, `data/build-data.mjs` generates `js/data.js` (`window.SERVICES_RAW`) and `data/services-working.json` from `data/practice-data.csv`. This keeps `practice-data.csv` untouched and avoids browser `fetch()` CORS errors on `file://`.

## 4. Original-to-Output Workflow
1. **Original Input**: `data/practice-data.csv` + `data/data-dictionary.csv` (read-only reference).
2. **Build / Sync Step**: `node data/build-data.mjs` validates CSV headers against `data/data-dictionary.csv`, preserves `service_id` and `available_slot` as strings, and outputs:
   - `data/services-working.json` (working JSON copy)
   - `js/data.js` (browser-loadable dataset)
3. **Runtime Validation & Rendering**: `js/app.js` runs `Slotwise.validate(window.SERVICES_RAW)` and renders responsive, accessible views across:
   - `index.html` (time-slot summary + shortest services + data dictionary table)
   - `services.html` (slot filter chips, text search, sort selector, live `role="status"` count)
   - `service.html?id=SERVICE-0001` (detail view, semantic `<dl>`, breadcrumb, prev/next navigation)
   - `tests.html` (in-browser live test runner powered by `js/tests.js`)
4. **Verification**: `node validation/run-tests.mjs` executes the exact `js/app.js` logic against `data/practice-data.csv` and `data/synthetic-test-cases.json`, outputting `validation/validation-results.csv` and `validation/test-log.txt`.

## 5. Limitations (Task 1 Scope)
- **No Booking Submission Yet**: `service.html` intentionally displays a placeholder notice explaining that the interactive booking form (Task 2) and mock API integration (Task 3) are outside Task 1 scope.
- **Client-Side Filtering**: Filtering and sorting operate in-memory on the 24-record dataset; server-side pagination is not needed at this scale.
- **Data Refresh Requires Build Script**: Updating `data/practice-data.csv` requires re-running `node data/build-data.mjs` so `js/data.js` stays synchronized for `file://` usage.

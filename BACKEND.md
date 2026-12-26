# Backend guide

> **Important:** the mobile/web app does **not** call this backend. The timetable is
> bundled into the frontend (`frontend/src/data/schedules.json`) and the Community
> features run on Firebase (see `firebase/` and `FRONTEND.md`). The Python backend is
> a standalone REST API over the same timetable, plus an older SQLite community API
> that the app no longer uses. Keep it if you want a public API or a custom server later.

## Stack
- Python, FastAPI, Uvicorn, Pydantic. Community API uses stdlib `sqlite3`.
- `requirements.txt`: `fastapi`, `uvicorn[standard]`, `pydantic`.
- Use the local venv at `backend/venv/` if present (global Python may lack packages).

## Run (from `backend/`)
```bash
pip install -r requirements.txt
uvicorn main:app --reload --port 8000     # Swagger docs: http://localhost:8000/docs
```
`Procfile`: `web: uvicorn main:app --host 0.0.0.0 --port ${PORT:-8000}`.

## Files
| File | Purpose |
|---|---|
| `main.py` | FastAPI app, CORS (`*`), loads `schedules.json` at startup, timetable endpoints, mounts the community router |
| `community.py` | SQLite community API (reports, live buses, boards). Unused by the app now |
| `schedules.json` | Timetable, 194 trips. Identical copy of `frontend/src/data/schedules.json` |
| `generate_schedules.py` | Builds both `schedules.json` copies from `pdf_items.json` (see ETL) |
| `dump_items.py` | Extracts positioned text from the PDF into `pdf_items.json` |
| `analyze_rows.py`, `parse_all.py`, `parse_pdf.py`, `inspect_weekends.py` | One-off PDF inspection/diagnostic scripts |
| `models.py` | SQLAlchemy `BusSchedule` model. **Not wired in** (no Postgres connection) |

## Timetable API (`main.py`)
| Endpoint | What it does |
|---|---|
| `GET /` | Health check: `{status, message, total_trips}` |
| `GET /api/schedules?day=&route=&direction=` | Filter trips. `day`: `weekday`/`weekend`; `route` exact; `direction` substring |
| `GET /api/stops` | Sorted unique stop names |
| `GET /api/routes` | Per route: directions, service types, trip count |
| `GET /api/search?origin=&destination=&day=weekday` | Trips where origin comes before destination; returns the trimmed stop list, duration, sorted by departure |

Trip shape:
```json
{ "id": "we-up-001", "service_type": "weekday", "route_number": "201",
  "direction": "Railway Station to HNLU", "origin": "Railway Station",
  "destination": "HNLU", "departure_time": "07:15 AM", "arrival_time": "08:55 AM",
  "duration_mins": 100, "stops": [{ "stop_name": "Railway Station", "time": "07:15 AM" }] }
```
Routes: `101`, `102`, `105` (HNLU to Railway Station); `201`-`205` (Railway Station to
HNLU); `F-01` (feeder, Nawagaon <-> North Block). Times are 12-hour strings; trips that
cross midnight get `+1440` minutes added to the duration.

## Community API (`community.py`, prefix `/api/community`) - legacy
Anonymous, identified by a client `device_id`. Data in SQLite (`community.db`, path
overridable with `COMMUNITY_DB`; git-ignored). Rate limited per device.

| Endpoint | Notes |
|---|---|
| `GET/POST /reports`, `POST /reports/{id}/confirm` | Types: late, crowded, skipped, breakdown, ac, unsafe, clean, ontime. Shown for 1 hour. 5 posts per 5 min |
| `GET/POST /live`, `DELETE /live/{device_id}` | Shared bus position. Disappears 3 min after last ping |
| `GET/POST /posts` | Boards: general, lostfound, safety. Replies via `parent_id`. 5 posts per minute |

There is no auth or moderation, and the SQLite file is lost on hosts with ephemeral disks.

## Regenerating the timetable from the PDF (ETL)
Scripts use relative paths, so run them **from the repo root**:
```bash
backend/venv/bin/python backend/dump_items.py          # PDF -> pdf_items.json
backend/venv/bin/python backend/generate_schedules.py  # -> backend/schedules.json AND frontend/src/data/schedules.json
```
- Source PDF: `BRT bus shedual New raipur -1.pdf` (repo root). `pdf_items.json` is git-ignored.
- `generate_schedules.py` maps times onto hard-coded stop templates and adds the
  `F-01` feeder trips (weekday every 40 min, weekend every 30 min).
- Both JSON copies must stay identical. The generator writes both, so don't edit by hand.
- The root `schedules.json` is an old 116-trip snapshot without feeder trips. Don't use it.

## Gotchas
- CORS is wide open (`allow_origins=["*"]`). Tighten before exposing anything real.
- The timetable is loaded once at startup, so restart after regenerating it.
- After regenerating, rebuild the frontend (and the APK) so the app gets the new data.
- Firebase rules and indexes live in `firebase/`, not here.

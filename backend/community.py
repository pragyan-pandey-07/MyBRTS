"""Community features: crowd reports, live bus sharing, and a discussion board.

Stored in SQLite (stdlib) so the MVP needs no extra services.
Set COMMUNITY_DB to choose the file path (default: backend/community.db).
"""
import os
import sqlite3
import time
from typing import Optional

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

DB_PATH = os.environ.get(
    "COMMUNITY_DB", os.path.join(os.path.dirname(__file__), "community.db")
)

REPORT_TYPES = {"late", "crowded", "skipped", "breakdown", "ac", "unsafe", "clean", "ontime"}
REPORT_TTL_SECS = 60 * 60          # reports expire after 1 hour
LIVE_TTL_SECS = 3 * 60             # a live bus disappears 3 min after its last ping
BOARDS = {"general", "lostfound", "safety"}

router = APIRouter(prefix="/api/community", tags=["community"])


def db():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn


def init_db():
    with db() as c:
        c.executescript(
            """
            CREATE TABLE IF NOT EXISTS reports (
              id INTEGER PRIMARY KEY AUTOINCREMENT,
              device_id TEXT NOT NULL,
              nickname TEXT,
              type TEXT NOT NULL,
              route TEXT,
              stop TEXT,
              note TEXT,
              created_at REAL NOT NULL
            );
            CREATE TABLE IF NOT EXISTS report_votes (
              report_id INTEGER NOT NULL,
              device_id TEXT NOT NULL,
              PRIMARY KEY (report_id, device_id)
            );
            CREATE TABLE IF NOT EXISTS live_buses (
              device_id TEXT PRIMARY KEY,
              nickname TEXT,
              route TEXT,
              heading TEXT,
              current_stop TEXT,
              next_stop TEXT,
              lat REAL,
              lng REAL,
              updated_at REAL NOT NULL
            );
            CREATE TABLE IF NOT EXISTS posts (
              id INTEGER PRIMARY KEY AUTOINCREMENT,
              device_id TEXT NOT NULL,
              nickname TEXT,
              board TEXT NOT NULL,
              body TEXT NOT NULL,
              parent_id INTEGER,
              created_at REAL NOT NULL
            );
            """
        )


init_db()


def rate_limited(c, table: str, device_id: str, window: int, max_count: int) -> bool:
    since = time.time() - window
    col = "updated_at" if table == "live_buses" else "created_at"
    n = c.execute(
        f"SELECT COUNT(*) FROM {table} WHERE device_id = ? AND {col} > ?",
        (device_id, since),
    ).fetchone()[0]
    return n >= max_count


# ---------- Reports ----------
class ReportIn(BaseModel):
    device_id: str = Field(min_length=4, max_length=64)
    nickname: Optional[str] = Field(default=None, max_length=30)
    type: str
    route: Optional[str] = Field(default=None, max_length=10)
    stop: Optional[str] = Field(default=None, max_length=60)
    note: Optional[str] = Field(default=None, max_length=200)


@router.get("/reports")
def list_reports(route: Optional[str] = None, stop: Optional[str] = None, device_id: Optional[str] = None):
    since = time.time() - REPORT_TTL_SECS
    q = """SELECT r.*, (SELECT COUNT(*) FROM report_votes v WHERE v.report_id = r.id) AS confirms
           FROM reports r WHERE r.created_at > ?"""
    args: list = [since]
    if route:
        q += " AND r.route = ?"
        args.append(route)
    if stop:
        q += " AND r.stop = ?"
        args.append(stop)
    q += " ORDER BY r.created_at DESC LIMIT 100"
    with db() as c:
        rows = [dict(r) for r in c.execute(q, args)]
        voted = set()
        if device_id:
            voted = {r[0] for r in c.execute("SELECT report_id FROM report_votes WHERE device_id = ?", (device_id,))}
    for r in rows:
        r["confirmed_by_me"] = r["id"] in voted
        r["mine"] = r.pop("device_id") == device_id
    return {"count": len(rows), "reports": rows, "server_time": time.time()}


@router.post("/reports")
def create_report(body: ReportIn):
    if body.type not in REPORT_TYPES:
        raise HTTPException(400, f"type must be one of {sorted(REPORT_TYPES)}")
    with db() as c:
        if rate_limited(c, "reports", body.device_id, 300, 5):
            raise HTTPException(429, "Too many reports, try again in a few minutes")
        cur = c.execute(
            "INSERT INTO reports (device_id, nickname, type, route, stop, note, created_at) VALUES (?,?,?,?,?,?,?)",
            (body.device_id, body.nickname, body.type, body.route, body.stop, body.note, time.time()),
        )
    return {"id": cur.lastrowid}


class VoteIn(BaseModel):
    device_id: str = Field(min_length=4, max_length=64)


@router.post("/reports/{report_id}/confirm")
def confirm_report(report_id: int, body: VoteIn):
    with db() as c:
        if not c.execute("SELECT 1 FROM reports WHERE id = ?", (report_id,)).fetchone():
            raise HTTPException(404, "Report not found")
        c.execute("INSERT OR IGNORE INTO report_votes VALUES (?, ?)", (report_id, body.device_id))
        n = c.execute("SELECT COUNT(*) FROM report_votes WHERE report_id = ?", (report_id,)).fetchone()[0]
    return {"id": report_id, "confirms": n}


# ---------- Live bus sharing ----------
class LiveIn(BaseModel):
    device_id: str = Field(min_length=4, max_length=64)
    nickname: Optional[str] = Field(default=None, max_length=30)
    route: Optional[str] = Field(default=None, max_length=10)
    heading: Optional[str] = Field(default=None, max_length=60)
    current_stop: Optional[str] = Field(default=None, max_length=60)
    next_stop: Optional[str] = Field(default=None, max_length=60)
    lat: Optional[float] = None
    lng: Optional[float] = None


@router.post("/live")
def share_live(body: LiveIn):
    with db() as c:
        c.execute(
            """INSERT INTO live_buses (device_id, nickname, route, heading, current_stop, next_stop, lat, lng, updated_at)
               VALUES (?,?,?,?,?,?,?,?,?)
               ON CONFLICT(device_id) DO UPDATE SET nickname=excluded.nickname, route=excluded.route,
                 heading=excluded.heading, current_stop=excluded.current_stop, next_stop=excluded.next_stop,
                 lat=excluded.lat, lng=excluded.lng, updated_at=excluded.updated_at""",
            (body.device_id, body.nickname, body.route, body.heading, body.current_stop,
             body.next_stop, body.lat, body.lng, time.time()),
        )
    return {"ok": True}


@router.delete("/live/{device_id}")
def stop_live(device_id: str):
    with db() as c:
        c.execute("DELETE FROM live_buses WHERE device_id = ?", (device_id,))
    return {"ok": True}


@router.get("/live")
def list_live(route: Optional[str] = None):
    now = time.time()
    with db() as c:
        c.execute("DELETE FROM live_buses WHERE updated_at < ?", (now - LIVE_TTL_SECS,))
        q, args = "SELECT * FROM live_buses", []
        if route:
            q += " WHERE route = ?"
            args.append(route)
        rows = [dict(r) for r in c.execute(q + " ORDER BY updated_at DESC", args)]
    for r in rows:
        r.pop("device_id")
        r["age_secs"] = int(now - r["updated_at"])
    return {"count": len(rows), "buses": rows, "server_time": now}


# ---------- Discussion board ----------
class PostIn(BaseModel):
    device_id: str = Field(min_length=4, max_length=64)
    nickname: Optional[str] = Field(default=None, max_length=30)
    board: str = "general"
    body: str = Field(min_length=1, max_length=500)
    parent_id: Optional[int] = None


@router.get("/posts")
def list_posts(board: str = "general"):
    with db() as c:
        posts = [dict(r) for r in c.execute(
            "SELECT * FROM posts WHERE board = ? AND parent_id IS NULL ORDER BY created_at DESC LIMIT 50", (board,))]
        ids = [p["id"] for p in posts]
        replies = []
        if ids:
            marks = ",".join("?" * len(ids))
            replies = [dict(r) for r in c.execute(
                f"SELECT * FROM posts WHERE parent_id IN ({marks}) ORDER BY created_at ASC", ids)]
    by_parent: dict = {}
    for r in replies:
        r.pop("device_id")
        by_parent.setdefault(r["parent_id"], []).append(r)
    for p in posts:
        p.pop("device_id")
        p["replies"] = by_parent.get(p["id"], [])
    return {"count": len(posts), "posts": posts, "server_time": time.time()}


@router.post("/posts")
def create_post(body: PostIn):
    if body.board not in BOARDS:
        raise HTTPException(400, f"board must be one of {sorted(BOARDS)}")
    with db() as c:
        if rate_limited(c, "posts", body.device_id, 60, 5):
            raise HTTPException(429, "Slow down, try again in a minute")
        if body.parent_id is not None and not c.execute(
                "SELECT 1 FROM posts WHERE id = ?", (body.parent_id,)).fetchone():
            raise HTTPException(404, "Parent post not found")
        cur = c.execute(
            "INSERT INTO posts (device_id, nickname, board, body, parent_id, created_at) VALUES (?,?,?,?,?,?)",
            (body.device_id, body.nickname, body.board, body.body.strip(), body.parent_id, time.time()),
        )
    return {"id": cur.lastrowid}

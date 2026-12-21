#!/usr/bin/env python3
"""dotter server: 100% open-source music platform (stdlib only, no deps).

Listen, discover, build playlists, upload and publish your own tracks.
No ads, no trackers, no third-party requests from the page at all.

Run:  python3 server.py            (PORT env var overrides 8000)
Data: data/dotter.db (SQLite, created + seeded on first run)
      uploads/    (user-published audio, git-ignored)
"""
import base64
import json
import mimetypes
import os
import re
import sqlite3
import time
import uuid
import wave
from contextlib import closing
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, urlparse

ROOT = os.path.dirname(os.path.abspath(__file__))
STATIC_DIR = os.path.join(ROOT, "static")
UPLOAD_DIR = os.path.join(ROOT, "uploads")
DB_PATH = os.environ.get("DOTTER_DB", os.path.join(ROOT, "data", "dotter.db"))
SCHEMA_PATH = os.path.join(ROOT, "replica", "schema.sql")
MANIFEST_PATH = os.path.join(STATIC_DIR, "demo", "manifest.json")

MAX_UPLOAD_BYTES = 25 * 1024 * 1024
MAX_BODY_BYTES = 40 * 1024 * 1024
AUDIO_EXTS = {".mp3", ".wav", ".ogg", ".m4a", ".flac", ".oga", ".opus"}
MIME = {
    ".mp3": "audio/mpeg", ".wav": "audio/wav", ".ogg": "audio/ogg",
    ".oga": "audio/ogg", ".m4a": "audio/mp4", ".flac": "audio/flac",
    ".opus": "audio/ogg",
}

# ---------------------------------------------------------------- db helpers
_lock = __import__("threading").Lock()


def connect():
    os.makedirs(os.path.dirname(DB_PATH), exist_ok=True)
    conn = sqlite3.connect(DB_PATH, timeout=30)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys=ON")
    return conn


def init_db():
    with open(SCHEMA_PATH, encoding="utf-8") as fh:
        schema = fh.read()
    conn = connect()
    conn.executescript(schema)
    conn.commit()
    count = conn.execute("SELECT COUNT(*) FROM tracks").fetchone()[0]
    if count == 0:
        seed(conn)
    conn.close()


def wav_duration(path):
    try:
        with wave.open(path, "rb") as wf:
            return int(wf.getnframes() / float(wf.getframerate()))
    except Exception:
        return 0


# popularity offsets so a fresh instance's charts are not all zeros
SEED_PLAYS = [128400, 96400, 71200, 58900, 43100, 38800, 27400, 31200]
SEED_LIKES = [9210, 7400, 6105, 4980, 3902, 3411, 2204, 2607]


def seed(conn):
    if not os.path.isfile(MANIFEST_PATH):
        return
    with open(MANIFEST_PATH, encoding="utf-8") as fh:
        manifest = json.load(fh)
    artist_ids, album_ids = {}, {}
    for i, t in enumerate(manifest):
        if t["artist"] not in artist_ids:
            cur = conn.execute(
                "INSERT INTO artists(name, bio, followers) VALUES (?,?,?)",
                (t["artist"], "", 0),
            )
            artist_ids[t["artist"]] = cur.lastrowid
        aid = artist_ids[t["artist"]]
        if t["album"] not in album_ids:
            cur = conn.execute(
                "INSERT INTO albums(title, artist_id, hue) VALUES (?,?,?)",
                (t["album"], aid, t["hue"]),
            )
            album_ids[t["album"]] = cur.lastrowid
        plays = SEED_PLAYS[i % len(SEED_PLAYS)]
        likes = SEED_LIKES[i % len(SEED_LIKES)]
        conn.execute(
            """INSERT INTO tracks(title, artist_id, album_id, genre, description,
                   tags, audio_path, hue, duration_sec, plays, likes, reposts,
                   visibility, lyrics, is_demo)
               VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,1)""",
            (t["title"], aid, album_ids[t["album"]], t["genre"], t["description"],
             t["tags"], "/demo/" + t["file"], t["hue"],
             int(t.get("duration_sec") or wav_duration(os.path.join(STATIC_DIR, "demo", t["file"]))),
             plays, likes, max(0, likes // 9), "public", t.get("lyrics", "")),
        )
    # follower counts + starter playlists (created once, on seed)
    for idx, aid in enumerate(artist_ids.values()):
        conn.execute("UPDATE artists SET followers=? WHERE id=?",
                     ((idx + 3) * 1377, aid))
    starter = [
        ("Morning, gently", "Slow starts, warm light, no hurry.", 36),
        ("Focus, no interruptions", "Instrumentals that stay out of the way.", 262),
        ("Night drive, open windows", "For roads after midnight.", 190),
    ]
    all_ids = [r[0] for r in conn.execute("SELECT id FROM tracks ORDER BY id").fetchall()]
    for pi, (name, desc, hue) in enumerate(starter):
        cur = conn.execute(
            "INSERT INTO playlists(name, description, hue) VALUES (?,?,?)",
            (name, desc, hue))
        pid = cur.lastrowid
        picks = all_ids[pi:pi + 3] or all_ids
        for pos, tid in enumerate(picks):
            conn.execute(
                "INSERT OR IGNORE INTO playlist_items(playlist_id, track_id, position) VALUES (?,?,?)",
                (pid, tid, pos))
    conn.commit()


def track_dict(row):
    d = dict(row)
    d["liked"] = bool(d.pop("liked", 0))
    d["reposted"] = bool(d.pop("reposted", 0))
    d["following"] = bool(d.pop("artist_following", 0))
    d["tags_list"] = [s.strip() for s in (d.get("tags") or "").split(",") if s.strip()]
    return d


TRACK_SELECT = """
SELECT t.*, a.name AS artist_name, a.followers AS artist_followers,
       al.title AS album_title,
       EXISTS(SELECT 1 FROM likes l WHERE l.track_id=t.id) AS liked,
       EXISTS(SELECT 1 FROM reposts r WHERE r.track_id=t.id) AS reposted,
       EXISTS(SELECT 1 FROM follows f WHERE f.artist_id=t.artist_id) AS artist_following,
       (SELECT COUNT(*) FROM comments c WHERE c.track_id=t.id) AS comment_count
FROM tracks t
JOIN artists a ON a.id=t.artist_id
LEFT JOIN albums al ON al.id=t.album_id
"""


def get_track(conn, tid, comments=False):
    row = conn.execute(TRACK_SELECT + "WHERE t.id=?", (tid,)).fetchone()
    if row is None:
        return None
    d = track_dict(row)
    if comments:
        d["comments"] = [dict(r) for r in conn.execute(
            "SELECT * FROM comments WHERE track_id=? ORDER BY created_at DESC, id DESC",
            (tid,)).fetchall()]
    return d


def list_tracks(conn, q="", genre=""):
    sql = TRACK_SELECT + "WHERE t.visibility='public'"
    params = []
    if genre:
        sql += " AND t.genre=?"
        params.append(genre)
    if q:
        like = "%" + q.replace("%", "") + "%"
        sql += " AND (t.title LIKE ? OR a.name LIKE ? OR t.tags LIKE ? OR t.genre LIKE ?)"
        params += [like, like, like, like]
    sql += " ORDER BY t.plays DESC, t.id DESC"
    return [track_dict(r) for r in conn.execute(sql, params).fetchall()]


def get_artist(conn, aid):
    row = conn.execute(
        """SELECT a.*, EXISTS(SELECT 1 FROM follows f WHERE f.artist_id=a.id) AS following,
                  (SELECT COUNT(*) FROM tracks t WHERE t.artist_id=a.id AND t.visibility='public') AS track_count
           FROM artists a WHERE a.id=?""", (aid,)).fetchone()
    return dict(row) if row else None


# ------------------------------------------------------------------- handler
class Handler(BaseHTTPRequestHandler):
    server_version = "dotter/1.0"

    def log_message(self, fmt, *args):  # quiet; uncomment to debug
        pass

    # -- helpers ---------------------------------------------------------
    def send_json(self, obj, status=200):
        body = json.dumps(obj).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)

    def send_file(self, path, content_type=None, cache="public, max-age=3600", head_only=False):
        if not path or not os.path.isfile(path):
            self.send_json({"error": "not found"}, 404)
            return
        ctype = content_type or mimetypes.guess_type(path)[0] or "application/octet-stream"
        size = os.path.getsize(path)
        start, end, status = 0, size - 1, 200
        range_header = self.headers.get("Range") or ""
        m = re.match(r"bytes=(\d*)-(\d*)$", range_header.strip())
        if m and size:
            if m.group(1):
                start = min(int(m.group(1)), size - 1)
            if m.group(2):
                end = min(int(m.group(2)), size - 1)
            if start > end:
                start, end = 0, size - 1
            else:
                status = 206
        length = end - start + 1
        self.send_response(status)
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(length))
        self.send_header("Accept-Ranges", "bytes")
        if status == 206:
            self.send_header("Content-Range", "bytes %d-%d/%d" % (start, end, size))
        self.send_header("Cache-Control", cache)
        self.send_header("X-Content-Type-Options", "nosniff")
        self.end_headers()
        if head_only:
            return
        with open(path, "rb") as fh:
            fh.seek(start)
            remaining = length
            while remaining > 0:
                chunk = fh.read(min(65536, remaining))
                if not chunk:
                    break
                self.wfile.write(chunk)
                remaining -= len(chunk)

    def read_json(self):
        length = int(self.headers.get("Content-Length") or 0)
        if length > MAX_BODY_BYTES:
            raise ValueError("request too large")
        raw = self.rfile.read(length) if length else b"{}"
        return json.loads(raw.decode("utf-8") or "{}")

    def safe_join(self, base, rel):
        path = os.path.normpath(os.path.join(base, rel.lstrip("/")))
        if not path.startswith(os.path.abspath(base)):
            return None
        return path

    # -- GET -------------------------------------------------------------
    def do_GET(self):
        parsed = urlparse(self.path)
        path = parsed.path
        qs = parse_qs(parsed.query)
        m = re.match(r"^/api/tracks/(\d+)$", path)
        if path == "/api/tracks":
            with _lock, closing(connect()) as conn:
                data = list_tracks(conn, qs.get("q", [""])[0], qs.get("genre", [""])[0])
            return self.send_json({"tracks": data})
        if m:
            with _lock, closing(connect()) as conn:
                d = get_track(conn, int(m.group(1)), comments=True)
            return self.send_json(d or {"error": "track not found"}, 200 if d else 404)
        if path == "/api/artists":
            with _lock, closing(connect()) as conn:
                rows = conn.execute(
                    """SELECT a.*, EXISTS(SELECT 1 FROM follows f WHERE f.artist_id=a.id) AS following,
                              (SELECT COUNT(*) FROM tracks t WHERE t.artist_id=a.id AND t.visibility='public') AS track_count
                       FROM artists a ORDER BY a.followers DESC, a.name""").fetchall()
                data = [dict(r) for r in rows]
            return self.send_json({"artists": data})
        ma = re.match(r"^/api/artists/(\d+)$", path)
        if ma:
            with _lock, closing(connect()) as conn:
                d = get_artist(conn, int(ma.group(1)))
            return self.send_json(d or {"error": "artist not found"}, 200 if d else 404)
        if path == "/api/albums":
            with _lock, closing(connect()) as conn:
                rows = conn.execute(
                    """SELECT al.*, a.name AS artist_name,
                              (SELECT COUNT(*) FROM tracks t WHERE t.album_id=al.id) AS track_count
                       FROM albums al JOIN artists a ON a.id=al.artist_id ORDER BY al.id DESC""").fetchall()
                data = [dict(r) for r in rows]
            return self.send_json({"albums": data})
        if path == "/api/playlists":
            with _lock, closing(connect()) as conn:
                rows = conn.execute("SELECT * FROM playlists ORDER BY created_at DESC, id DESC").fetchall()
                out = []
                for r in rows:
                    items = conn.execute(
                        """SELECT t.id FROM playlist_items pi JOIN tracks t ON t.id=pi.track_id
                           WHERE pi.playlist_id=? ORDER BY pi.position, pi.track_id""",
                        (r["id"],)).fetchall()
                    d = dict(r)
                    d["track_ids"] = [x["id"] for x in items]
                    d["track_count"] = len(items)
                    out.append(d)
            return self.send_json({"playlists": out})
        if path == "/api/recent":
            with _lock, closing(connect()) as conn:
                rows = conn.execute(
                    """SELECT DISTINCT track_id FROM play_events
                       ORDER BY played_at DESC, id DESC LIMIT 20""").fetchall()
                seen, ids = set(), []
                for r in rows:
                    if r["track_id"] not in seen:
                        seen.add(r["track_id"])
                        ids.append(r["track_id"])
            return self.send_json({"track_ids": ids})
        if path == "/api/stats":
            with _lock, closing(connect()) as conn:
                row = conn.execute(
                    """SELECT (SELECT COUNT(*) FROM tracks WHERE visibility='public') AS tracks,
                              (SELECT COUNT(*) FROM artists) AS artists,
                              (SELECT COUNT(*) FROM albums) AS albums,
                              (SELECT COUNT(*) FROM playlists) AS playlists,
                              (SELECT COALESCE(SUM(plays),0) FROM tracks) AS plays,
                              (SELECT COALESCE(SUM(likes),0) FROM tracks) AS likes,
                              (SELECT COUNT(*) FROM tracks WHERE is_demo=0) AS uploads""").fetchone()
            return self.send_json({"stats": dict(row), "ads_served": 0})
        # static files
        if path in ("/", "/index.html"):
            return self.send_file(os.path.join(STATIC_DIR, "index.html"), "text/html; charset=utf-8", "no-store")
        if path.startswith("/demo/"):
            p = self.safe_join(os.path.join(STATIC_DIR, "demo"), path[len("/demo/"):])
            return self.send_file(p) if p else self.send_json({"error": "not found"}, 404)
        if path.startswith("/uploads/"):
            p = self.safe_join(UPLOAD_DIR, path[len("/uploads/"):])
            return self.send_file(p, cache="public, max-age=86400") if p else self.send_json({"error": "not found"}, 404)
        if path.startswith("/static/"):
            p = self.safe_join(STATIC_DIR, path[len("/static/"):])
            return self.send_file(p, cache="no-store") if p else self.send_json({"error": "not found"}, 404)
        if path == "/favicon.svg":
            p = os.path.join(STATIC_DIR, "favicon.svg")
            return self.send_file(p, "image/svg+xml") if os.path.isfile(p) else self.send_json({"error": "not found"}, 404)
        return self.send_json({"error": "not found"}, 404)

    def do_HEAD(self):
        path = urlparse(self.path).path
        if path in ("/", "/index.html"):
            return self.send_file(os.path.join(STATIC_DIR, "index.html"), "text/html; charset=utf-8", "no-store", head_only=True)
        if path.startswith("/demo/"):
            p = self.safe_join(os.path.join(STATIC_DIR, "demo"), path[len("/demo/"):])
            return self.send_file(p, head_only=True) if p else self.send_json({"error": "not found"}, 404)
        if path.startswith("/uploads/"):
            p = self.safe_join(UPLOAD_DIR, path[len("/uploads/"):])
            return self.send_file(p, cache="public, max-age=86400", head_only=True) if p else self.send_json({"error": "not found"}, 404)
        if path.startswith("/static/"):
            p = self.safe_join(STATIC_DIR, path[len("/static/"):])
            return self.send_file(p, head_only=True) if p else self.send_json({"error": "not found"}, 404)
        if path == "/favicon.svg":
            p = os.path.join(STATIC_DIR, "favicon.svg")
            return self.send_file(p, "image/svg+xml", head_only=True) if os.path.isfile(p) else self.send_json({"error": "not found"}, 404)
        return self.send_json({"error": "not found"}, 404)

    # -- POST ------------------------------------------------------------
    def do_POST(self):
        path = urlparse(self.path).path
        try:
            body = self.read_json()
        except (ValueError, json.JSONDecodeError) as exc:
            return self.send_json({"error": str(exc) or "bad request"}, 400)
        m = re.match(r"^/api/tracks/(\d+)/(play|like|repost|comments)$", path)
        with _lock, closing(connect()) as conn:
            if m:
                tid, action = int(m.group(1)), m.group(2)
                if conn.execute("SELECT 1 FROM tracks WHERE id=?", (tid,)).fetchone() is None:
                    return self.send_json({"error": "track not found"}, 404)
                if action == "play":
                    conn.execute("UPDATE tracks SET plays=plays+1 WHERE id=?", (tid,))
                    conn.execute("INSERT INTO play_events(track_id) VALUES (?)", (tid,))
                    conn.commit()
                    return self.send_json(get_track(conn, tid))
                if action in ("like", "repost"):
                    table = "likes" if action == "like" else "reposts"
                    col = "likes" if action == "like" else "reposts"
                    has = conn.execute(
                        "SELECT 1 FROM %s WHERE track_id=?" % table, (tid,)).fetchone()
                    if has:
                        conn.execute("DELETE FROM %s WHERE track_id=?" % table, (tid,))
                        conn.execute("UPDATE tracks SET %s=MAX(%s-1,0) WHERE id=?" % (col, col), (tid,))
                    else:
                        conn.execute("INSERT INTO %s(track_id) VALUES (?)" % table, (tid,))
                        conn.execute("UPDATE tracks SET %s=%s+1 WHERE id=?" % (col, col), (tid,))
                    conn.commit()
                    return self.send_json(get_track(conn, tid))
                if action == "comments":
                    text = str(body.get("body") or "").strip()
                    if not text:
                        return self.send_json({"error": "comment is empty"}, 422)
                    if len(text) > 500:
                        return self.send_json({"error": "comment is over 500 characters"}, 422)
                    at_sec = 0
                    try:
                        at_sec = max(0, int(body.get("at_sec") or 0))
                    except (TypeError, ValueError):
                        at_sec = 0
                    cur = conn.execute(
                        "INSERT INTO comments(track_id, author, body, at_sec) VALUES (?,?,?,?)",
                        (tid, "You", text, at_sec))
                    conn.commit()
                    row = conn.execute("SELECT * FROM comments WHERE id=?",
                                       (cur.lastrowid,)).fetchone()
                    return self.send_json({"comment": dict(row)}, 201)
            if path == "/api/tracks":
                return self.create_track(conn, body)
            mf = re.match(r"^/api/artists/(\d+)/follow$", path)
            if mf:
                aid = int(mf.group(1))
                if conn.execute("SELECT 1 FROM artists WHERE id=?", (aid,)).fetchone() is None:
                    return self.send_json({"error": "artist not found"}, 404)
                has = conn.execute("SELECT 1 FROM follows WHERE artist_id=?", (aid,)).fetchone()
                if has:
                    conn.execute("DELETE FROM follows WHERE artist_id=?", (aid,))
                    conn.execute("UPDATE artists SET followers=MAX(followers-1,0) WHERE id=?", (aid,))
                else:
                    conn.execute("INSERT INTO follows(artist_id) VALUES (?)", (aid,))
                    conn.execute("UPDATE artists SET followers=followers+1 WHERE id=?", (aid,))
                conn.commit()
                return self.send_json({"artist": get_artist(conn, aid)})
            if path == "/api/playlists":
                name = str(body.get("name") or "").strip()
                if not name:
                    return self.send_json({"error": "playlist needs a name"}, 422)
                desc = str(body.get("description") or "").strip()[:300]
                try:
                    hue = int(body.get("hue") or 262) % 360
                except (TypeError, ValueError):
                    hue = 262
                cur = conn.execute(
                    "INSERT INTO playlists(name, description, hue) VALUES (?,?,?)",
                    (name[:120], desc, hue))
                conn.commit()
                row = conn.execute("SELECT * FROM playlists WHERE id=?",
                                   (cur.lastrowid,)).fetchone()
                d = dict(row)
                d["track_ids"] = []
                d["track_count"] = 0
                return self.send_json({"playlist": d}, 201)
            mi = re.match(r"^/api/playlists/(\d+)/items$", path)
            if mi:
                pid = int(mi.group(1))
                try:
                    tid = int(body.get("track_id"))
                except (TypeError, ValueError):
                    return self.send_json({"error": "track_id is required"}, 422)
                if conn.execute("SELECT 1 FROM playlists WHERE id=?", (pid,)).fetchone() is None:
                    return self.send_json({"error": "playlist not found"}, 404)
                if conn.execute("SELECT 1 FROM tracks WHERE id=?", (tid,)).fetchone() is None:
                    return self.send_json({"error": "track not found"}, 404)
                pos = conn.execute(
                    "SELECT COALESCE(MAX(position),-1)+1 FROM playlist_items WHERE playlist_id=?",
                    (pid,)).fetchone()[0]
                conn.execute(
                    "INSERT OR IGNORE INTO playlist_items(playlist_id, track_id, position) VALUES (?,?,?)",
                    (pid, tid, pos))
                conn.commit()
                items = conn.execute(
                    "SELECT track_id FROM playlist_items WHERE playlist_id=? ORDER BY position",
                    (pid,)).fetchall()
                return self.send_json({"track_ids": [r["track_id"] for r in items]})
        return self.send_json({"error": "not found"}, 404)

    def create_track(self, conn, body):
        title = str(body.get("title") or "").strip()
        artist_name = str(body.get("artist") or "").strip()
        data_b64 = str(body.get("audioData") or "")
        filename = str(body.get("filename") or "")
        if not title:
            return self.send_json({"error": "give your track a title"}, 422)
        if not artist_name:
            return self.send_json({"error": "who made this? add an artist name"}, 422)
        if not data_b64:
            return self.send_json({"error": "choose an audio file first"}, 422)
        ext = os.path.splitext(filename)[1].lower()
        if ext not in AUDIO_EXTS:
            return self.send_json(
                {"error": "that file type does not work here — try MP3, WAV, OGG, M4A or FLAC"}, 422)
        try:
            raw = base64.b64decode(data_b64, validate=True)
        except Exception:
            return self.send_json({"error": "audio data could not be read"}, 422)
        if len(raw) > MAX_UPLOAD_BYTES:
            return self.send_json({"error": "file is over the 25 MB limit"}, 422)
        if not raw:
            return self.send_json({"error": "audio file is empty"}, 422)
        os.makedirs(UPLOAD_DIR, exist_ok=True)
        stored = "%s-%d%s" % (uuid.uuid4().hex[:12], int(time.time()), ext)
        fpath = os.path.join(UPLOAD_DIR, stored)
        with open(fpath, "wb") as fh:
            fh.write(raw)
        duration = wav_duration(fpath) if ext == ".wav" else 0
        genre = (str(body.get("genre") or "Electronic").strip() or "Electronic")[:40]
        desc = str(body.get("description") or "").strip()[:600]
        tags = str(body.get("tags") or "").strip()[:200]
        visibility = "private" if body.get("visibility") == "private" else "public"
        try:
            hue = int(body.get("hue") or 262) % 360
        except (TypeError, ValueError):
            hue = 262
        row = conn.execute("SELECT id FROM artists WHERE name=?", (artist_name,)).fetchone()
        if row:
            aid = row[0]
        else:
            cur = conn.execute("INSERT INTO artists(name, bio) VALUES (?,?)",
                               (artist_name[:80], ""))
            aid = cur.lastrowid
        cur = conn.execute(
            """INSERT INTO tracks(title, artist_id, genre, description, tags,
                   audio_path, hue, duration_sec, visibility, lyrics, is_demo)
               VALUES (?,?,?,?,?,?,?,?,?,'',0)""",
            (title[:160], aid, genre, desc, tags, "/uploads/" + stored, hue,
             duration, visibility))
        conn.commit()
        return self.send_json({"track": get_track(conn, cur.lastrowid)}, 201)

    # -- DELETE ----------------------------------------------------------
    def do_DELETE(self):
        path = urlparse(self.path).path
        m = re.match(r"^/api/playlists/(\d+)/items/(\d+)$", path)
        if not m:
            return self.send_json({"error": "not found"}, 404)
        pid, tid = int(m.group(1)), int(m.group(2))
        with _lock, closing(connect()) as conn:
            conn.execute(
                "DELETE FROM playlist_items WHERE playlist_id=? AND track_id=?",
                (pid, tid))
            conn.commit()
            items = conn.execute(
                "SELECT track_id FROM playlist_items WHERE playlist_id=? ORDER BY position",
                (pid,)).fetchall()
        return self.send_json({"track_ids": [r["track_id"] for r in items]})


def main():
    init_db()
    port = int(os.environ.get("PORT", "8000"))
    server = ThreadingHTTPServer(("0.0.0.0", port), Handler)
    print("dotter listening on http://0.0.0.0:%d" % port, flush=True)
    server.serve_forever()


if __name__ == "__main__":
    main()

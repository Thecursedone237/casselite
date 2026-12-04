"""Casse-site API : FastAPI + SQLite (stdlib sqlite3).

Lancer :  uvicorn main:app --reload --port 8000
"""
import json
import os
import sqlite3
from contextlib import asynccontextmanager, contextmanager
from pathlib import Path

from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field, field_validator

BASE = Path(__file__).parent
DB_PATH = os.environ.get("CASSE_DB", str(BASE / "casse.db"))

COL = {"nav": "#4f7cff", "hero": "#8a5cf6", "img": "#14b8a6", "txt": "#94a3b8",
       "cookie": "#f59e0b", "ad": "#ef4444", "foot": "#475569"}


def row(y, h, n, hp, label, col, pts, x0=40, x1=760, gap=6, vx=0.0):
    """Génère une rangée de briques (n briques côte à côte)."""
    w = (x1 - x0 - gap * (n - 1)) / n
    labels = label if isinstance(label, list) else [label] * n
    return [{"x": round(x0 + i * (w + gap), 1), "y": y, "w": round(w, 1), "h": h,
             "hp": hp, "label": labels[i], "col": COL[col], "pts": pts, "vx": vx}
            for i in range(n)]


SEED_LEVELS = [
    ("monsite.fr", sum([
        row(44, 24, 5, 1, ["Accueil", "Blog", "Produits", "Contact", "Panier"], "nav", 10),
        row(80, 56, 1, 3, "BANNIÈRE HÉROS", "hero", 50),
        row(148, 64, 3, 2, "IMAGE.JPG", "img", 25),
        row(224, 16, 8, 1, "lorem", "txt", 5),
        row(246, 16, 8, 1, "ipsum", "txt", 5),
        row(290, 26, 1, 4, "🍪 J’ACCEPTE LES COOKIES", "cookie", 80),
    ], [])),
    ("blog-de-tonton.io", sum([
        row(44, 28, 1, 2, "LOGO", "nav", 20, 40, 200),
        row(44, 28, 3, 1, ["Home", "Posts", "About"], "nav", 10, 220, 760),
        row(90, 150, 1, 5, "SIDEBAR", "foot", 100, 40, 180),
        row(90, 60, 2, 3, "ARTICLE", "hero", 40, 196, 760),
        row(160, 16, 6, 1, "texte…", "txt", 5, 196, 760),
        row(182, 16, 6, 1, "texte…", "txt", 5, 196, 760),
        row(204, 16, 6, 1, "texte…", "txt", 5, 196, 760),
        row(260, 24, 4, 2, "NEWSLETTER", "cookie", 30),
    ], [])),
    ("banque-secure.com", sum([
        row(40, 26, 6, 1, "menu", "nav", 10),
        row(80, 30, 5, 2, "💰 GAGNE UN IPHONE", "ad", 40, 40, 760, 10, 1.3),
        row(122, 30, 5, 2, "CLIQUE ICI !!!", "ad", 40, 40, 760, 10, -1.3),
        row(166, 50, 3, 3, "SOLDE : 0,00 €", "img", 60),
        row(230, 16, 10, 1, "•••", "txt", 5),
        row(270, 26, 1, 6, "⚠️ MISE À JOUR REQUISE", "cookie", 150),
        row(306, 22, 4, 1, "CGU", "foot", 10),
    ], [])),
]


@contextmanager
def db():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    try:
        yield conn
        conn.commit()
    finally:
        conn.close()


def init_db():
    Path(DB_PATH).parent.mkdir(parents=True, exist_ok=True)
    with db() as c:
        c.executescript("""
        CREATE TABLE IF NOT EXISTS levels(
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            position INTEGER NOT NULL UNIQUE,
            name TEXT NOT NULL,
            bricks TEXT NOT NULL);
        CREATE TABLE IF NOT EXISTS scores(
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            player TEXT NOT NULL,
            score INTEGER NOT NULL,
            level INTEGER NOT NULL,
            won INTEGER NOT NULL DEFAULT 0,
            created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
        CREATE INDEX IF NOT EXISTS idx_scores_score ON scores(score DESC);
        """)
        if c.execute("SELECT COUNT(*) FROM levels").fetchone()[0] == 0:
            c.executemany("INSERT INTO levels(position,name,bricks) VALUES(?,?,?)",
                          [(i, n, json.dumps(b)) for i, (n, b) in enumerate(SEED_LEVELS)])


@asynccontextmanager
async def lifespan(_: FastAPI):
    init_db()
    yield


app = FastAPI(title="Casse-site API", lifespan=lifespan)
app.add_middleware(CORSMiddleware, allow_origins=["http://localhost:5173"],
                   allow_methods=["*"], allow_headers=["*"])


class ScoreIn(BaseModel):
    player: str = Field(min_length=1, max_length=20)
    score: int = Field(ge=0)
    level: int = Field(ge=1)
    won: bool = False

    @field_validator("player")
    @classmethod
    def clean(cls, v: str) -> str:
        v = " ".join(v.split())
        if not v:
            raise ValueError("pseudo vide")
        return v


@app.get("/api/health")
def health():
    return {"ok": True}


@app.get("/api/levels")
def levels():
    with db() as c:
        rows = c.execute("SELECT position,name,bricks FROM levels ORDER BY position").fetchall()
    return [{"position": r["position"], "name": r["name"], "bricks": json.loads(r["bricks"])}
            for r in rows]


@app.get("/api/scores")
def scores(limit: int = Query(10, ge=1, le=100)):
    with db() as c:
        rows = c.execute(
            "SELECT player,score,level,won,created_at FROM scores "
            "ORDER BY score DESC, created_at ASC LIMIT ?", (limit,)).fetchall()
    return [{**dict(r), "won": bool(r["won"])} for r in rows]


@app.post("/api/scores", status_code=201)
def add_score(s: ScoreIn):
    # Jeu infini : plus de plafond lié aux niveaux, juste une limite de bon sens.
    if s.score > 10_000_000 or s.level > 10_000:
        raise HTTPException(422, "score invalide")
    with db() as c:
        cur = c.execute("INSERT INTO scores(player,score,level,won) VALUES(?,?,?,?)",
                        (s.player, s.score, s.level, int(s.won)))
        rank = c.execute("SELECT COUNT(*)+1 FROM scores WHERE score > ?", (s.score,)).fetchone()[0]
    return {"id": cur.lastrowid, "rank": rank}

# En production : sert le build React (npm run build) depuis le même serveur.
DIST = BASE.parent / "frontend" / "dist"
if DIST.exists():
    app.mount("/", StaticFiles(directory=DIST, html=True), name="web")

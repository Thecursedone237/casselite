# 💥 Casse-site — casse-briques React + FastAPI + SQLite

Les briques sont les éléments d’un faux site web (menu, bannière, cookies, pubs…).
- **Frontend** : React 18 + Vite, jeu en canvas (`src/engine.js`)
- **API** : FastAPI (`backend/main.py`)
- **Base** : SQLite (`backend/casse.db`, créée et remplie au 1er lancement) — tables `levels` et `scores`

## Lancer en développement (2 terminaux)
```bash
# 1) API
cd backend
python -m venv .venv && source .venv/bin/activate   # Windows : .venv\Scripts\activate
pip install -r requirements.txt
uvicorn main:app --reload --port 8000

# 2) Front
cd frontend
npm install
npm run dev        # http://localhost:5173 (proxy /api -> :8000)
```

## Production (un seul serveur)
```bash
cd frontend && npm install && npm run build
cd ../backend && uvicorn main:app --port 8000   # sert aussi le build React
```

## API
| Méthode | Route | Rôle |
|---|---|---|
| GET | `/api/levels` | niveaux et briques (depuis SQLite) |
| GET | `/api/scores?limit=10` | classement |
| POST | `/api/scores` | `{player, score, level, won}` → `{id, rank}` |
| GET | `/api/health` | test |

Docs interactives : http://localhost:8000/docs

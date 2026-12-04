import { useEffect, useState } from "react";
import Game from "./Game.jsx";
import Leaderboard from "./Leaderboard.jsx";
import { getLevels, getScores, postScore } from "./api.js";

export default function App() {
  const [view, setView] = useState("menu"); // menu | game | end
  const [levels, setLevels] = useState(null);
  const [scores, setScores] = useState(null);
  const [player, setPlayer] = useState(() => localStorage.getItem("player") || "");
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");

  const refresh = () => getScores().then(setScores).catch(() => setError("API injoignable (FastAPI lancé sur le port 8000 ?)"));

  useEffect(() => {
    getLevels().then(setLevels).catch(() => setError("API injoignable (FastAPI lancé sur le port 8000 ?)"));
    refresh();
  }, []);

  const start = (e) => {
    e.preventDefault();
    if (!player.trim() || !levels) return;
    localStorage.setItem("player", player.trim());
    setView("game");
  };

  const end = async (r) => {
    setResult({ ...r, rank: null });
    setView("end");
    try {
      const saved = await postScore({ player: player.trim(), ...r });
      setResult({ ...r, rank: saved.rank });
      refresh();
    } catch {
      setError("Score non enregistré (erreur serveur).");
    }
  };

  return (
    <main>
      <h1>💥 Casse-site</h1>
      {error && <p className="error">{error}</p>}

      {view === "menu" && (
        <section className="card">
          <p className="muted">Démolis le web, une page à la fois. Souris, tactile ou ← → · Espace pour lancer.</p>
          <form onSubmit={start}>
            <input value={player} onChange={(e) => setPlayer(e.target.value)} maxLength={20} placeholder="Ton pseudo" autoFocus />
            <button disabled={!player.trim() || !levels}>Démolir !</button>
          </form>
          <h2>🏆 Classement</h2>
          <Leaderboard scores={scores} />
        </section>
      )}

      {view === "game" && <Game levels={levels} onEnd={end} />}

            {view === "end" && result && (
        <section className="card">
          <h2>You have used all your hearts, better luck next time</h2>
          <p className="big">{result.score} pts</p>
          <p className="muted">
            Tu as atteint la vague {result.level}
            {result.rank ? ` · n°${result.rank} au classement` : " · enregistrement…"}
          </p>
          <Leaderboard scores={scores} highlight={player.trim()} />
          <button onClick={() => setView("game")}>Rejouer</button>{" "}
          <button className="ghost" onClick={() => setView("menu")}>Menu</button>
        </section>
      )}
      
    </main>
  );
}

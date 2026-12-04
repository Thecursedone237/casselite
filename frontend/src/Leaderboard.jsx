const MEDALS = ["🥇", "🥈", "🥉"];

export default function Leaderboard({ scores }) {
  if (!scores) return <p className="muted">Chargement du classement…</p>;
  if (!scores.length) return <p className="muted">Aucun score pour l’instant : sois le premier à tout casser !</p>;
  return (
    <ol className="board">
      {scores.map((s, i) => (
        <li key={i}>
          <span className="rank">{MEDALS[i] || i + 1}</span>
          <span className="name">{s.player}</span>
          <span className="lvl">{`N${s.level}`}</span>
          <span className="pts">{s.score}</span>
        </li>
      ))}
    </ol>
  );
}
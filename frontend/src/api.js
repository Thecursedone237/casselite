// Petit client pour l'API FastAPI.
async function req(url, opts) {
  const r = await fetch(url, opts);
  if (!r.ok) throw new Error((await r.text()) || r.statusText);
  return r.json();
}

export const getLevels = () => req("/api/levels");
export const getScores = (limit = 10) => req(`/api/scores?limit=${limit}`);
export const postScore = (data) =>
  req("/api/scores", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });

// app/services/api.js
const BASE = "https://api.projectpal.online/api";

export async function listFolders(userId) {
  const res = await fetch(`${BASE}/folders/${encodeURIComponent(userId)}`);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

export async function createFolder(userId, folderName) {
  const res = await fetch(`${BASE}/folders`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ userId, folderName }),
  });
  if (!res.ok) {
    const txt = await res.text().catch(() => null);
    let err = txt;
    try { err = JSON.parse(txt); } catch(e){}
    throw new Error((err && (err.error || err.message)) || `HTTP ${res.status}`);
  }
  return res.json();
}

export async function deleteFolder(userId, folderName) {
  const res = await fetch(`${BASE}/folders/${encodeURIComponent(userId)}/${encodeURIComponent(folderName)}`, {
    method: "DELETE"
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

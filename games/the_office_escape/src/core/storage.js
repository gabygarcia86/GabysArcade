/* Settings, the run in progress and personal records, all kept in this browser. */
const KEY = "officeEscape.";
export function load(name, fallback) {
  try { const v = JSON.parse(localStorage.getItem(KEY + name)); return v ?? fallback; } catch { return fallback; }
}
export function store(name, value) {
  try { if (value === null) localStorage.removeItem(KEY + name); else localStorage.setItem(KEY + name, JSON.stringify(value)); return true; } catch { return false; }
}

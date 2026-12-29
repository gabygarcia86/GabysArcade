/*
 * Talks to Art Motion Studio through its own MCP server (the same tools Claude uses), so textures.mjs
 * can draw, save and export whole texture projects. The app must be open.
 */
import { spawn } from "node:child_process";
const DIR = process.env.AMS_DIR || "C:\\Program Files\\Art Motion Studio";
export async function connect() {
  const child = spawn(`${DIR}\\Art Motion Studio.exe`, [`${DIR}\\resources\\mcp\\server.mjs`], { stdio: ["pipe", "pipe", "ignore"], env: { ...process.env, ELECTRON_RUN_AS_NODE: "1" } });
  const waiting = new Map();
  let nextId = 1, buffer = "";
  child.stdout.setEncoding("utf8");
  child.stdout.on("data", (text) => {
    buffer += text;
    for (let end; (end = buffer.indexOf("\n")) >= 0;) {
      const line = buffer.slice(0, end).trim();
      buffer = buffer.slice(end + 1);
      if (!line) continue;
      const m = JSON.parse(line), w = waiting.get(m.id);
      if (!w) continue;
      waiting.delete(m.id);
      m.error ? w.no(new Error(JSON.stringify(m.error))) : w.ok(m.result);
    }
  });
  const send = (m) => child.stdin.write(JSON.stringify({ jsonrpc: "2.0", ...m }) + "\n");
  const request = (method, params) => new Promise((ok, no) => { const id = nextId++; waiting.set(id, { ok, no }); send({ id, method, params }); });
  await request("initialize", { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "byte-size-3-textures", version: "1.0" } });
  send({ method: "notifications/initialized" });
  async function call(name, args = {}) {
    const r = await request("tools/call", { name, arguments: args }), text = (r.content || []).filter((c) => c.type === "text").map((c) => c.text).join("\n");
    if (r.isError) throw new Error(`${name}: ${text.slice(0, 900)}`);
    try { return r.structuredContent || JSON.parse(text); } catch { return { text }; }
  }
  const batch = async (steps) => { for (let i = 0; i < steps.length; i += 190) await call("run_batch", { steps: steps.slice(i, i + 190) }); };
  return { call, batch, close: () => { child.stdin.end(); setTimeout(() => child.kill(), 300); } };
}

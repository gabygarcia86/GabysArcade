/*
 * Talks to Sprite Stacker Studio through its own MCP server (the same tools Claude uses), so the
 * scripts in this folder can build, animate, save and export whole projects. The app must be open.
 */
import { spawn } from "node:child_process";
const DIR = process.env.SSS_DIR || "C:\\Program Files\\Sprite Stacker Studio";
export async function connect() {
  const child = spawn(`${DIR}\\Sprite Stacker Studio.exe`, [`${DIR}\\resources\\mcp\\server.mjs`], { stdio: ["pipe", "pipe", "ignore"], env: { ...process.env, ELECTRON_RUN_AS_NODE: "1" } });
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
  await request("initialize", { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "art-pipeline", version: "1.0" } });
  send({ method: "notifications/initialized" });
  // Returns the tool's data. Pictures come back in .images as base64
  async function call(name, args = {}) {
    const r = await request("tools/call", { name, arguments: args }), text = (r.content || []).filter((c) => c.type === "text").map((c) => c.text).join("\n");
    if (r.isError) throw new Error(`${name}: ${text.slice(0, 1500)}`);
    let out = r.structuredContent;
    if (!out) try { out = JSON.parse(text); } catch { out = { text }; }
    const images = (r.content || []).filter((c) => c.type === "image");
    if (images.length) out = { ...out, images: images.map((c) => c.data) };
    return out;
  }
  const batch = async (steps) => { for (let i = 0; i < steps.length; i += 400) await call("run_batch", { steps: steps.slice(i, i + 400) }); };
  return { call, batch, tools: () => request("tools/list", {}), close: () => child.stdin.end() };
}

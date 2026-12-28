/*
 * Talks to Pixel Craft Studio through its own MCP server (the same tools Claude uses), so that
 * the art scripts in this folder can draw, animate, save and export whole projects at once.
 */
import { spawn } from "node:child_process";

const EXE = process.env.PCS_MCP || "C:\\Program Files\\Pixel Craft Studio\\pcs-mcp.exe";

export async function connect() {
  const child = spawn(EXE, [], { stdio: ["pipe", "pipe", "inherit"] });
  const waiting = new Map();
  let nextId = 1;
  let buffer = "";
  child.stdout.setEncoding("utf8");
  child.stdout.on("data", (text) => {
    buffer += text;
    let end;
    while ((end = buffer.indexOf("\n")) >= 0) {
      const line = buffer.slice(0, end).trim();
      buffer = buffer.slice(end + 1);
      if (!line) continue;
      const message = JSON.parse(line);
      const entry = waiting.get(message.id);
      if (!entry) continue;
      waiting.delete(message.id);
      if (message.error) entry.reject(new Error(JSON.stringify(message.error)));
      else entry.resolve(message.result);
    }
  });
  const send = (message) => child.stdin.write(JSON.stringify({ jsonrpc: "2.0", ...message }) + "\n");
  const request = (method, params) =>
    new Promise((resolve, reject) => {
      const id = nextId++;
      waiting.set(id, { resolve, reject });
      send({ id, method, params });
    });
  await request("initialize", {
    protocolVersion: "2025-06-18",
    capabilities: {},
    clientInfo: { name: "art-pipeline", version: "1.0" },
  });
  send({ method: "notifications/initialized" });

  async function call(name, args = {}) {
    const result = await request("tools/call", { name, arguments: args });
    const text = (result.content || []).filter((c) => c.type === "text").map((c) => c.text).join("\n");
    if (result.isError) throw new Error(`${name}: ${text.slice(0, 1500)}`);
    if (result.structuredContent) return result.structuredContent;
    try {
      return JSON.parse(text);
    } catch {
      return text;
    }
  }
  return { call, close: () => child.stdin.end() };
}

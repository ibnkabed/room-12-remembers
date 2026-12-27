import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname } from "node:path";
import { openApp } from "./src/app.js";
import { open } from "./src/open.js";

const TYPES = { ".html": "text/html; charset=utf-8", ".css": "text/css", ".js": "text/javascript", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png" };
const SAFE = { "X-Content-Type-Options": "nosniff", "Referrer-Policy": "no-referrer", "Content-Security-Policy": "default-src 'self'; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'" };
const handle = openApp(await open());
const port = Number(process.env.PORT || 4112);

createServer(async (req, res) => {
  const url = new URL(req.url, `http://127.0.0.1:${port}`);
  try {
    if (url.pathname.startsWith("/api/")) {
      const parts = [];
      let size = 0;
      for await (const p of req) { size += p.length; if (size > 20000) { res.writeHead(413).end(); return; } parts.push(p); }
      const reply = await handle(new Request(url, { method: req.method, headers: req.headers, body: parts.length ? Buffer.concat(parts) : undefined }));
      res.writeHead(reply.status, { ...Object.fromEntries(reply.headers), ...SAFE }).end(Buffer.from(await reply.arrayBuffer()));
      return;
    }
    const path = url.pathname === "/" ? "/index.html" : url.pathname;
    if (!/^\/[\w-]+\.\w+$/.test(path)) throw new Error("no such page");
    const file = await readFile(new URL("public" + path, import.meta.url));
    res.writeHead(200, { "Content-Type": TYPES[extname(path)] || "application/octet-stream", "Cache-Control": "no-cache", ...SAFE }).end(file);
  } catch { res.writeHead(404, { "Content-Type": "text/plain" }).end("Not found"); }
}).listen(port, "127.0.0.1", () => console.log(`Room 12 is open at http://127.0.0.1:${port}`));

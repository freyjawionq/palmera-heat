// Palmera Heat - tiny static server for local play.
// Serves the game/ folder only; anything outside it is a 404.
import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { extname, join, normalize } from "node:path";

const gameDir = join(new URL(".", import.meta.url).pathname, "game");
const port = Number(process.env.PORT || 8080);

const MIME: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".jpg": "image/jpeg",
  ".png": "image/png",
  ".css": "text/css; charset=utf-8",
};

const server = createServer(async (req, res) => {
  try {
    const urlPath = decodeURIComponent((req.url || "/").split("?")[0]);
    const rel = normalize(urlPath === "/" ? "index.html" : urlPath.replace(/^\/+/, ""));
    if (rel.startsWith("..")) throw new Error("outside root");
    const filePath = join(gameDir, rel);
    const data = await readFile(filePath);
    res.writeHead(200, { "Content-Type": MIME[extname(filePath)] || "application/octet-stream" });
    res.end(data);
  } catch {
    res.writeHead(404, { "Content-Type": "text/plain" });
    res.end("404 - not found in Palmera");
  }
});

server.listen(port, () => {
  console.log("Palmera Heat serving on http://127.0.0.1:" + port);
});

/**
 * Static server for local development, no dependencies (only node itself).
 * Serves the whole directory of the project, the same way as GitHub Pages do in production.
 *
 *   node server.js
 *
 * Port is taken from NODE_API_PORT defined in .env (env var with the same name set in the shell wins:
 *   NODE_API_PORT=4300 node server.js)
 *
 * - nothing is cached by the browser: after a change of a file a simple reload is enough
 * - directory with index.html shows it, directory without it shows the list of its files
 * - /ping answers "ok" (to check if the server is alive)
 */
import http from "node:http";

import fs from "node:fs";

import path from "node:path";

const log = console.log;

const envfile = path.resolve(".", ".env");

if (!fs.existsSync(envfile)) {
  throw new Error(`server.js error: file >${envfile}< doesn't exist`);
}

// variables already defined in the environment are not overridden
process.loadEnvFile(envfile);

const port = process.env.NODE_API_PORT;

if (typeof port !== "string" || !/^\d+$/.test(port.trim())) {
  throw new Error(`server.js error: NODE_API_PORT=>${port}< is not a number`);
}

const host = "0.0.0.0";

const web = import.meta.dirname;

const types = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".ts": "text/plain; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".webmanifest": "application/manifest+json; charset=utf-8",
  ".md": "text/plain; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
  ".svg": "image/svg+xml",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".gif": "image/gif",
  ".bmp": "image/bmp",
  ".ico": "image/x-icon",
  ".mp3": "audio/mpeg",
  ".wav": "audio/wav",
};

const escape = (text) =>
  text.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

function send(res, status, body, headers = {}) {
  res.writeHead(status, {
    "Content-Type": "text/plain; charset=utf-8",
    "Cache-Control": "no-store",
    ...headers,
  });

  res.end(body);
}

function listing(res, pathname, directory) {
  const entries = fs
    .readdirSync(directory, { withFileTypes: true })
    .filter((entry) => !entry.name.startsWith("."))
    .sort((a, b) => Number(b.isDirectory()) - Number(a.isDirectory()) || a.name.localeCompare(b.name))
    .map((entry) => {
      const name = entry.name + (entry.isDirectory() ? "/" : "");

      return `<li><a href="${escape(encodeURIComponent(entry.name))}${entry.isDirectory() ? "/" : ""}">${escape(name)}</a></li>`;
    });

  const up = pathname === "/" ? "" : `<li><a href="../">../</a></li>`;

  send(
    res,
    200,
    `<!doctype html><meta charset="utf-8"><title>${escape(pathname)}</title><h1>${escape(pathname)}</h1><ul>${up}${entries.join("")}</ul>`,
    { "Content-Type": "text/html; charset=utf-8" },
  );
}

const server = http.createServer((req, res) => {
  let pathname;

  try {
    pathname = decodeURIComponent(new URL(req.url, "http://localhost").pathname);
  } catch (e) {
    return send(res, 400, "bad request");
  }

  if (pathname === "/ping") {
    return send(res, 200, "ok");
  }

  log(`${req.method} ${req.url}`);

  if (req.method !== "GET" && req.method !== "HEAD") {
    return send(res, 405, "method not allowed");
  }

  const file = path.join(web, path.normalize(pathname));

  // never outside of the directory of the project
  if (file !== web && !file.startsWith(web + path.sep)) {
    return send(res, 403, "forbidden");
  }

  fs.stat(file, (error, stat) => {
    if (error) {
      return send(res, 404, "not found");
    }

    if (stat.isDirectory()) {
      // relative links on the page work only when the url of a directory ends with /
      if (!pathname.endsWith("/")) {
        return send(res, 301, "", { Location: `${pathname}/` });
      }

      const index = path.join(file, "index.html");

      if (fs.existsSync(index)) {
        return stream(index);
      }

      return listing(res, pathname, file);
    }

    stream(file, stat.size);
  });

  function stream(target, size) {
    const headers = {
      "Content-Type": types[path.extname(target).toLowerCase()] || "application/octet-stream",
      "Cache-Control": "no-store",
    };

    if (typeof size === "number") {
      headers["Content-Length"] = size;
    }

    res.writeHead(200, headers);

    if (req.method === "HEAD") {
      return res.end();
    }

    fs.createReadStream(target)
      .on("error", () => res.destroy())
      .pipe(res);
  }
});

server.on("error", (e) => {
  // the most common reason: the port is taken by another instance of this server
  log(`server.js error: ${e.message}`);

  process.exit(1);
});

server.listen(Number(port), host, () => {
  log(`
  
 🌎  Server is running 
        http://localhost:${port}/src/game.html
 
`);
});

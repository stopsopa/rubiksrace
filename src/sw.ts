/**
 * Service worker of the game: keeps the files of the game in the browser, so the game installed as an app
 * (or just opened again) starts also without the network. See "Installable app" in README.md.
 *
 * Registered by rubiks-mount.entry.ts, always from this url (src/sw.js, never from src/<version>/): it controls
 * every page in src/ and sees every request they make.
 *
 * Not a module on purpose (no import / export): a classic worker runs in every browser which has service workers.
 * Typechecked separately (tsconfig.sw.json): a worker has different globals than a page.
 *
 * Two kinds of files, see .github/version_assets.sh:
 *
 *   with the version in the url (src/<version>/..., ...?v=<version>)
 *       never change, so: from the cache when they are there, the network only the first time.
 *       All of them are downloaded when this worker is installed (list: src/precache.json, made by the deploy),
 *       so after one visit the whole game works offline, also the styles of the tiles nobody picked yet.
 *
 *   everything else (game.html, files during development)
 *       always from the network, the cache is used only when there is no network.
 *       So a new deploy is visible at once, and nothing gets stale during development.
 *
 * Only GET requests to the origin of the game are handled, everything else (giphy, firebase, the ribbon...)
 * goes straight to the network as if this file didn't exist.
 */

// replaced with the commit by .github/version_assets.sh. It also makes this file different after every deploy,
// which is how a browser notices that there is a new version to install
const VERSION = "dev";

const PREFIX = "rubiksrace-";

const CACHE = `${PREFIX}${VERSION}`;

const sw = self as unknown as ServiceWorkerGlobalScope;

/**
 * Downloads everything the game needs to the cache. One missing file doesn't stop the rest:
 * a worker which is not installed at all would be worse than one without a file (it will be cached when used)
 */
async function precache() {
  // during development there is no list and nothing has a version
  if (VERSION === "dev") {
    return;
  }

  try {
    const response = await fetch(`./precache.json?v=${VERSION}`, { cache: "reload" });

    if (!response.ok) {
      return;
    }

    const list: unknown = await response.json();

    if (!Array.isArray(list)) {
      return;
    }

    const cache = await caches.open(CACHE);

    await Promise.allSettled(
      list.map(async (url: string) => {
        // "reload": straight from the server, not what the browser remembers (game.html of the previous deploy)
        const file = await fetch(url, { cache: "reload" });

        if (file.status === 200) {
          await cache.put(url, file);
        }
      }),
    );
  } catch (e) {
    // no list, no network: the files will be cached when they are used
  }
}

function hasVersion(url: URL) {
  return VERSION !== "dev" && (url.pathname.includes(`/${VERSION}/`) || url.searchParams.get("v") === VERSION);
}

async function store(request: Request, response: Response) {
  // 200 only: not errors, not parts of files (206)
  if (response.status !== 200 || response.type !== "basic") {
    return;
  }

  try {
    const cache = await caches.open(CACHE);

    await cache.put(request, response);
  } catch (e) {
    // no space left...: the game works without the cache
  }
}

async function cacheFirst(event: FetchEvent): Promise<Response> {
  const cached = await caches.match(event.request);

  if (cached) {
    return cached;
  }

  const response = await fetch(event.request);

  event.waitUntil(store(event.request, response.clone()));

  return response;
}

async function networkFirst(event: FetchEvent): Promise<Response> {
  try {
    const response = await fetch(event.request);

    event.waitUntil(store(event.request, response.clone()));

    return response;
  } catch (e) {
    // a page is the same page whatever is after "?" (game.html?debug)
    const cached = await caches.match(event.request, { ignoreSearch: event.request.mode === "navigate" });

    if (cached) {
      return cached;
    }

    throw e;
  }
}

sw.addEventListener("install", (event) => {
  // the new version takes over at once, also in the tabs which are open (they keep the files they already loaded)
  event.waitUntil(precache().then(() => sw.skipWaiting()));
});

sw.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      // files of the previous versions
      const names = await caches.keys();

      await Promise.all(
        names.filter((name) => name.startsWith(PREFIX) && name !== CACHE).map((name) => caches.delete(name)),
      );

      await sw.clients.claim();
    })(),
  );
});

sw.addEventListener("fetch", (event) => {
  const request = event.request;

  if (request.method !== "GET") {
    return;
  }

  const url = new URL(request.url);

  // a part of a file (sounds played by <audio>) can't be kept in the cache
  if (url.origin !== sw.location.origin || request.headers.has("range")) {
    return;
  }

  event.respondWith(hasVersion(url) ? cacheFirst(event) : networkFirst(event));
});

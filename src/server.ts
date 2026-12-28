import "./lib/error-capture";
import { isNonSearchPage } from "./lib/public-search-pages";
import { canonicalRedirectUrl } from "./lib/canonical-host";

import { consumeLastCapturedError } from "./lib/error-capture";
import { renderErrorPage } from "./lib/error-page";
import {
  prewarmResellerCatalog,
  configureResellerCatalogCache,
} from "./lib/reseller-catalog-cache";
import { createResellerCatalogFileStore } from "./lib/reseller-catalog-file-store.server";

type ServerEntry = {
  fetch: (request: Request, env: unknown, ctx: unknown) => Promise<Response> | Response;
};

let serverEntryPromise: Promise<ServerEntry> | undefined;

const catalogFileStore = createResellerCatalogFileStore();
if (catalogFileStore) {
  (
    globalThis as typeof globalThis & {
      __djiwa_reseller_catalog_store__?: typeof catalogFileStore;
    }
  ).__djiwa_reseller_catalog_store__ = catalogFileStore;
  configureResellerCatalogCache({ store: catalogFileStore });
}

// Warm the browse catalog without delaying the first HTML response.
void prewarmResellerCatalog();

async function getServerEntry(): Promise<ServerEntry> {
  if (!serverEntryPromise) {
    serverEntryPromise = import("@tanstack/react-start/server-entry").then(
      (m) => (m.default ?? m) as ServerEntry,
    );
  }
  return serverEntryPromise;
}

// h3 swallows in-handler throws into a normal 500 Response with body
// {"unhandled":true,"message":"HTTPError"} — try/catch alone never fires for those.
async function normalizeCatastrophicSsrResponse(response: Response): Promise<Response> {
  if (response.status < 500) return response;
  const contentType = response.headers.get("content-type") ?? "";
  if (!contentType.includes("application/json")) return response;

  const body = await response.clone().text();
  if (!isH3SwallowedErrorBody(body)) return response;

  console.error(consumeLastCapturedError() ?? new Error(`h3 swallowed SSR error: ${body}`));
  return new Response(renderErrorPage(), {
    status: 500,
    headers: { "content-type": "text/html; charset=utf-8" },
  });
}

function isH3SwallowedErrorBody(body: string): boolean {
  try {
    const payload = JSON.parse(body) as { unhandled?: unknown; message?: unknown };
    return payload.unhandled === true && payload.message === "HTTPError";
  } catch {
    return false;
  }
}

export default {
  async fetch(request: Request, env: unknown, ctx: unknown) {
    try {
      const canonicalRedirect = canonicalRedirectUrl(request.url);
      if (canonicalRedirect) {
        return new Response(null, {
          status: request.method === "GET" || request.method === "HEAD" ? 301 : 308,
          headers: { location: canonicalRedirect, "cache-control": "no-store" },
        });
      }

      // A verified reseller domain serves that reseller's store at "/"; every other path is shared.
      const reqUrl = new URL(request.url);
      if (reqUrl.pathname === "/" && (request.method === "GET" || request.method === "HEAD")) {
        const slug = await import("./lib/reseller-host.server")
          .then((m) => m.storeSlugForHost(request.headers.get("host")))
          .catch(() => null);
        if (slug) {
          reqUrl.pathname = `/r/${slug}`;
          request = new Request(reqUrl, request);
        }
      }

      void import("./lib/traffic-hits.server")
        .then((m) => m.noteDocumentRequest(request))
        .catch(() => undefined);

      const handler = await getServerEntry();
      const response = await handler.fetch(request, env, ctx);
      const normalized = await normalizeCatastrophicSsrResponse(response);
      if (!isNonSearchPage(new URL(request.url).pathname)) return normalized;
      const headers = new Headers(normalized.headers);
      headers.set("X-Robots-Tag", "noindex, nofollow");
      return new Response(normalized.body, {
        status: normalized.status,
        statusText: normalized.statusText,
        headers,
      });
    } catch (error) {
      console.error(error);
      return new Response(renderErrorPage(), {
        status: 500,
        headers: { "content-type": "text/html; charset=utf-8" },
      });
    }
  },
};

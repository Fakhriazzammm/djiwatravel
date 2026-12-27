#!/usr/bin/env node
/**
 * Ping IndexNow (Bing, Yandex, Seznam, …) with every URL in the live sitemap.
 *
 * Why: ChatGPT Search, Copilot and Perplexity lean on the Bing index, and a brand-new domain is not
 * crawled on its own — nothing on this site was indexed at all until we told the engines about it.
 * IndexNow needs no account: the key file at `public/<key>.txt` is served from the same host and is
 * the proof of ownership. `autodeploy.sh` runs this after a successful deploy, so every new page is
 * announced instead of waiting for a crawl cycle that may never come.
 *
 * Usage: node scripts/submit-indexnow.mjs [--dry-run]
 * Exit: 0 = accepted (200/202), 1 = rejected, 2 = nothing to submit.
 */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const HOST = process.env.INDEXNOW_HOST ?? "djiwatravel.com";
const SITEMAP = `https://${HOST}/sitemap.xml`;
const ENDPOINT = "https://api.indexnow.org/indexnow";
const PUBLIC_DIR = join(process.cwd(), "public");
const MAX_URLS = 10_000;
const dryRun = process.argv.includes("--dry-run");

/** The key is whatever 32-hex-char .txt file sits in public/ — the same file the host serves. */
function readKey() {
  const candidate = readdirSync(PUBLIC_DIR).find((name) => /^[a-f0-9]{32}\.txt$/.test(name));
  if (!candidate) throw new Error("IndexNow key file public/<32 hex>.txt tidak ditemukan");
  const key = candidate.replace(/\.txt$/, "");
  const body = readFileSync(join(PUBLIC_DIR, candidate), "utf8").trim();
  if (body !== key) throw new Error(`${candidate} harus berisi key-nya sendiri`);
  return key;
}

async function sitemapUrls() {
  const response = await fetch(SITEMAP, { headers: { accept: "application/xml" } });
  if (!response.ok) throw new Error(`sitemap ${response.status}`);
  const xml = await response.text();
  const urls = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1].trim());
  return [...new Set(urls)].slice(0, MAX_URLS);
}

async function submit(key, urlList) {
  const response = await fetch(ENDPOINT, {
    method: "POST",
    headers: { "content-type": "application/json; charset=utf-8" },
    body: JSON.stringify({
      host: HOST,
      key,
      keyLocation: `https://${HOST}/${key}.txt`,
      urlList,
    }),
  });
  return { status: response.status, text: (await response.text()).slice(0, 300) };
}

const key = readKey();
const urlList = await sitemapUrls();
if (urlList.length === 0) {
  console.error("Sitemap kosong; tidak ada yang dikirim.");
  process.exit(2);
}
if (dryRun) {
  console.log(`[dry-run] ${urlList.length} URL akan dikirim ke ${ENDPOINT} (key ${key})`);
  process.exit(0);
}
const result = await submit(key, urlList);
console.log(`IndexNow ${result.status} · ${urlList.length} URL · ${SITEMAP}`);
if (result.text) console.log(result.text);
process.exit(result.status === 200 || result.status === 202 ? 0 : 1);

#!/usr/bin/env node
// Submits every URL in the public sitemap to the IndexNow endpoint
// (Bing / Yandex / Seznam / Naver) in batches of up to 10,000 URLs.
//
// Usage:
//   node scripts/indexnow-submit.mjs            # fetch sitemap and submit all URLs
//   node scripts/indexnow-submit.mjs --dry-run  # fetch sitemap and only print the count
//
// No third-party dependencies: uses Node's global fetch and node:fs.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";

const HOST = "djiwatravel.com";
const SITEMAP_URL = `https://${HOST}/sitemap.xml`;
const ENDPOINT = "https://api.indexnow.org/indexnow";
const KEY = "563e94249f24d3cb8cc958a7927653f7";
const KEY_LOCATION = `https://${HOST}/${KEY}.txt`;
const MAX_URLS_PER_BATCH = 10_000;

const dryRun = process.argv.slice(2).includes("--dry-run");

const scriptDir = dirname(fileURLToPath(import.meta.url));
const keyFile = resolve(scriptDir, "..", "public", `${KEY}.txt`);
const keyFileContents = readFileSync(keyFile, "utf8").trim();
if (keyFileContents !== KEY) {
  console.error(`Key file ${keyFile} does not contain the expected key.`);
  process.exitCode = 1;
  throw new Error("IndexNow key file mismatch");
}

/** Extract the text of every <loc> element in a sitemap document. */
function extractLocs(xml) {
  const urls = [];
  const re = /<loc>(.*?)<\/loc>/gis;
  let match;
  while ((match = re.exec(xml)) !== null) {
    const url = match[1].trim();
    if (!url) continue;
    try {
      if (new URL(url).hostname === HOST) urls.push(url);
    } catch {
      console.warn(`Skipping unparseable <loc>: ${url}`);
    }
  }
  return [...new Set(urls)];
}

/** Send one batch and report its HTTP status and response body. */
async function submitBatch(index, total, urlList) {
  const body = { host: HOST, key: KEY, keyLocation: KEY_LOCATION, urlList };
  try {
    const res = await fetch(ENDPOINT, {
      method: "POST",
      headers: {
        "content-type": "application/json; charset=utf-8",
        accept: "application/json,text/plain",
      },
      body: JSON.stringify(body),
    });
    const text = (await res.text()).trim();
    console.log(`batch ${index}/${total}: HTTP ${res.status} ${text}`);
    return res.ok;
  } catch (error) {
    console.error(`batch ${index}/${total}: request failed — ${error.message}`);
    return false;
  }
}

async function main() {
  const res = await fetch(SITEMAP_URL, { headers: { accept: "application/xml, text/xml" } });
  if (!res.ok) {
    throw new Error(`Failed to fetch ${SITEMAP_URL}: HTTP ${res.status}`);
  }
  const xml = await res.text();
  const urls = extractLocs(xml);

  if (dryRun) {
    console.log(`dry-run: ${urls.length} URL(s) would be submitted`);
    return;
  }

  if (urls.length === 0) {
    console.log("No <loc> URLs found in the sitemap; nothing to submit.");
    return;
  }

  const total = Math.ceil(urls.length / MAX_URLS_PER_BATCH);
  let failures = 0;
  for (let i = 0; i < urls.length; i += MAX_URLS_PER_BATCH) {
    const ok = await submitBatch(
      i / MAX_URLS_PER_BATCH + 1,
      total,
      urls.slice(i, i + MAX_URLS_PER_BATCH),
    );
    if (!ok) failures += 1;
  }
  if (failures > 0) {
    console.error(`${failures}/${total} batch(es) failed.`);
    process.exitCode = 1;
  } else {
    console.log(`Submitted ${urls.length} URL(s) in ${total} batch(es).`);
  }
}

main().catch((error) => {
  console.error(`indexnow-submit failed: ${error.message}`);
  process.exitCode = 1;
});

// Fetches Bangalore gold (24k/22k/18k) and silver per-gram prices from GoodReturns
// and writes them to data/rates.json. No dependencies; needs Node 18+.
//
// If GoodReturns changes its page layout, only the IDs in SELECTORS below need fixing.

import { mkdir, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const GOLD_URL = "https://www.goodreturns.in/gold-rates/bangalore.html";
const SILVER_URL = "https://www.goodreturns.in/silver-rates/bangalore.html";

// Element IDs on the GoodReturns pages that hold the per-gram price.
const SELECTORS = {
  gold24: { url: GOLD_URL, id: "24K-price" },
  gold22: { url: GOLD_URL, id: "22K-price" },
  gold18: { url: GOLD_URL, id: "18K-price" },
  silver: { url: SILVER_URL, id: "silver-1g-price" },
};

const HEADERS = {
  "User-Agent":
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36",
  "Accept-Language": "en-IN,en;q=0.9",
};

async function fetchHtml(url) {
  const res = await fetch(url, { headers: HEADERS, signal: AbortSignal.timeout(30000) });
  if (!res.ok) throw new Error(`${url} returned HTTP ${res.status}`);
  return res.text();
}

// Reads the text inside <... id="ID">TEXT</...> and converts "&#x20b9;13,200" to 13200.
function extractPrice(html, id) {
  const match = html.match(new RegExp(`id="${id}"[^>]*>([^<]+)<`));
  if (!match) throw new Error(`Element with id "${id}" not found`);
  const digits = match[1].replace(/&#x?[0-9a-f]+;/gi, "").replace(/[^0-9.]/g, "");
  const value = Number(digits);
  if (!Number.isFinite(value) || value <= 0) {
    throw new Error(`Could not parse a price from "${match[1]}" (id "${id}")`);
  }
  return value;
}

async function main() {
  const pages = new Map();
  for (const { url } of Object.values(SELECTORS)) {
    if (!pages.has(url)) pages.set(url, await fetchHtml(url));
  }

  const rates = {};
  for (const [key, { url, id }] of Object.entries(SELECTORS)) {
    rates[key] = extractPrice(pages.get(url), id);
  }

  // Sanity checks so a bad scrape never overwrites good data.
  if (!(rates.gold24 > rates.gold22 && rates.gold22 > rates.gold18)) {
    throw new Error(`Gold prices are not in expected order: ${JSON.stringify(rates)}`);
  }
  if (rates.gold24 < 1000 || rates.gold24 > 100000) {
    throw new Error(`24k gold price looks implausible: ${rates.gold24}`);
  }
  if (rates.silver < 10 || rates.silver > 10000) {
    throw new Error(`Silver price looks implausible: ${rates.silver}`);
  }

  const output = {
    city: "Bangalore",
    unit: "INR per gram",
    source: "goodreturns.in",
    updatedAt: new Date().toISOString(),
    ...rates,
  };

  const outFile = resolve(dirname(fileURLToPath(import.meta.url)), "..", "data", "rates.json");
  await mkdir(dirname(outFile), { recursive: true });
  await writeFile(outFile, JSON.stringify(output, null, 2) + "\n", "utf8");
  console.log("Wrote", outFile);
  console.log(output);
}

main().catch((err) => {
  console.error("Scrape failed:", err.message);
  process.exit(1);
});

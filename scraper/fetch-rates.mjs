// Fetches Bangalore gold (24k/22k/18k) and silver per-gram prices from GoodReturns
// and writes them to data/rates.json. No dependencies; needs Node 18+.
//
// If GoodReturns changes its page layout, only the IDs in SELECTORS below need fixing.

import { mkdir, readFile, writeFile } from "node:fs/promises";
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

const KEYS = ["gold24", "gold22", "gold18", "silver"];

// Reads the existing rates.json, or returns null if it is missing or unreadable.
async function readPrevious(file) {
  try {
    const parsed = JSON.parse(await readFile(file, "utf8"));
    return KEYS.every((k) => Number.isFinite(parsed[k])) ? parsed : null;
  } catch {
    return null;
  }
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

  const outFile =
    process.env.RATES_FILE ||
    resolve(dirname(fileURLToPath(import.meta.url)), "..", "data", "rates.json");

  // Remember the price before the latest move, so the widget can show up/down arrows.
  // The "previous" values only change when a price actually changes, so the arrow keeps
  // showing the last move until the next one.
  const previous = await readPrevious(outFile);
  const changed = !previous || KEYS.some((k) => previous[k] !== rates[k]);

  const prev = {};
  for (const k of KEYS) {
    const prevKey = "prev" + k[0].toUpperCase() + k.slice(1);
    if (!previous) prev[prevKey] = rates[k]; // first ever run: no change to show
    else if (changed) prev[prevKey] = previous[k]; // price moved: old price becomes "previous"
    else prev[prevKey] = previous[prevKey] ?? previous[k]; // unchanged: keep earlier comparison
  }

  const nowIso = new Date().toISOString();
  const output = {
    city: "Bangalore",
    unit: "INR per gram",
    source: "goodreturns.in",
    updatedAt: nowIso,
    changedAt: changed && previous ? nowIso : previous?.changedAt ?? nowIso,
    ...rates,
    ...prev,
  };

  await mkdir(dirname(outFile), { recursive: true });
  await writeFile(outFile, JSON.stringify(output, null, 2) + "\n", "utf8");
  console.log("Wrote", outFile);
  console.log(output);
}

main().catch((err) => {
  console.error("Scrape failed:", err.message);
  process.exit(1);
});

// Gold Rates - iPhone home screen widget for the free Scriptable app.
// Shows Bangalore 24K / 22K / 18K gold and silver per gram, with an up/down marker.
// Data: https://github.com/arfath-abbas/Mobile_Widget  (data/rates.json)
//
// Setup: see the "iPhone" section of the README.

const RATES_URL =
  "https://raw.githubusercontent.com/arfath-abbas/Mobile_Widget/main/data/rates.json";
const CACHE_FILE = "gold-rates-cache.json";

// One entry per tile. Colours match the Android widget.
const TILES = [
  { key: "gold24", prev: "prevGold24", label: "24K Gold", from: "#FFE48F", to: "#E2A521", text: "#1E1604", sub: "#4A3606" },
  { key: "gold22", prev: "prevGold22", label: "22K Gold", from: "#F7CD63", to: "#C98A12", text: "#1E1604", sub: "#3D2905" },
  { key: "gold18", prev: "prevGold18", label: "18K Gold", from: "#F6C3A6", to: "#C9825F", text: "#2A1208", sub: "#4A2412" },
  { key: "silver", prev: "prevSilver", label: "Silver", from: "#EEF1F5", to: "#A9B2BD", text: "#111418", sub: "#2D3239" },
];

// Widget sizes in points, by iPhone screen height. Used to make the tiles equal width.
// Falls back to the iPhone 13/14 sizes if the device is not listed.
const SIZES = {
  932: { small: 170, medium: [364, 170], large: [364, 382] },
  926: { small: 170, medium: [364, 170], large: [364, 382] },
  896: { small: 169, medium: [360, 169], large: [360, 379] },
  852: { small: 158, medium: [338, 158], large: [338, 354] },
  844: { small: 158, medium: [338, 158], large: [338, 354] },
  812: { small: 155, medium: [329, 155], large: [329, 345] },
  736: { small: 157, medium: [348, 157], large: [348, 357] },
  667: { small: 148, medium: [321, 148], large: [321, 324] },
};

// 13200 -> "13,200" (Indian digit grouping; prices here stay below 1,00,000).
function inr(n) {
  const s = String(Math.abs(Math.round(n)));
  if (s.length <= 3) return s;
  const last3 = s.slice(-3);
  const rest = s.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ",");
  return rest + "," + last3;
}

// Downloads the latest rates and caches them. Falls back to the cache when offline.
async function loadRates() {
  const fm = FileManager.local();
  const path = fm.joinPath(fm.documentsDirectory(), CACHE_FILE);
  try {
    const req = new Request(RATES_URL);
    req.timeoutInterval = 15;
    const data = await req.loadJSON();
    if (typeof data.gold24 !== "number") throw new Error("Unexpected data");
    fm.writeString(path, JSON.stringify(data));
    return { data: data, offline: false };
  } catch (e) {
    if (fm.fileExists(path)) {
      return { data: JSON.parse(fm.readString(path)), offline: true };
    }
    return { data: null, offline: true };
  }
}

function gradient(from, to, start, end) {
  const g = new LinearGradient();
  g.colors = [new Color(from), new Color(to)];
  g.locations = [0, 1];
  g.startPoint = start;
  g.endPoint = end;
  return g;
}

// Adds text to a stack, pinned to the left edge.
function leftText(parent, text, size, colorHex, weight) {
  const row = parent.addStack();
  row.layoutHorizontally();
  const t = row.addText(text);
  t.font = weight ? Font.boldSystemFont(size) : Font.systemFont(size);
  t.textColor = new Color(colorHex);
  t.lineLimit = 1;
  t.minimumScaleFactor = 0.6;
  row.addSpacer();
  return t;
}

function updatedText(iso) {
  if (!iso) return "";
  const df = new DateFormatter();
  df.dateFormat = "d MMM, h:mm a";
  return "Updated " + df.string(new Date(iso));
}

async function buildWidget() {
  const family = config.widgetFamily || "large"; // previewing inside the app = large
  const { data, offline } = await loadRates();

  const w = new ListWidget();
  w.backgroundGradient = gradient("#1E1A12", "#0F0D09", new Point(0, 0), new Point(0, 1));
  w.refreshAfterDate = new Date(Date.now() + 60 * 60 * 1000); // a hint; iOS decides

  if (!data) {
    w.setPadding(14, 14, 14, 14);
    const t = w.addText("Could not load gold rates. Check your internet and tap to retry.");
    t.textColor = new Color("#E8D9A8");
    t.font = Font.systemFont(14);
    return w;
  }

  // Layout numbers per widget size.
  const dim = SIZES[Device.screenSize().height] || SIZES[844];
  const [W, H] = family === "small" ? [dim.small, dim.small] : dim[family];
  const pad = 10;
  const gap = 6;
  const cols = family === "medium" ? 4 : 2;
  const rows = 4 / cols;
  const titleH = family === "small" ? 0 : 20;
  const footerH = family === "small" ? 0 : 16;
  const tileW = Math.floor((W - 2 * pad - gap * (cols - 1)) / cols);
  const tileH = Math.floor((H - 2 * pad - titleH - footerH - gap * (rows - 1)) / rows);
  const font = {
    small: { label: 11, price: 15, pill: 10 },
    medium: { label: 12, price: 16, pill: 10 },
    large: { label: 16, price: 28, pill: 14 },
  }[family] || { label: 16, price: 28, pill: 14 };

  w.setPadding(pad, pad, pad, pad);
  w.spacing = 0;

  if (titleH > 0) {
    const title = w.addText("Bangalore \u2022 per gram");
    title.font = Font.boldSystemFont(13);
    title.textColor = new Color("#E8D9A8");
    title.lineLimit = 1;
    w.addSpacer(titleH - 15 > 0 ? titleH - 15 : 2);
  }

  for (let r = 0; r < rows; r++) {
    const row = w.addStack();
    row.layoutHorizontally();
    for (let c = 0; c < cols; c++) {
      const cfg = TILES[r * cols + c];
      const price = data[cfg.key];
      const prev = typeof data[cfg.prev] === "number" ? data[cfg.prev] : price;
      const diff = price - prev;

      const tile = row.addStack();
      tile.size = new Size(tileW, tileH);
      tile.cornerRadius = 14;
      tile.backgroundGradient = gradient(cfg.from, cfg.to, new Point(0, 0), new Point(1, 1));
      tile.layoutVertically();
      tile.setPadding(6, 8, 6, 8);

      tile.addSpacer();
      leftText(tile, cfg.label, font.label, cfg.sub, true);
      leftText(tile, "\u20B9" + inr(price), font.price, cfg.text, true);
      tile.addSpacer(4);

      const pillRow = tile.addStack();
      pillRow.layoutHorizontally();
      const pill = pillRow.addStack();
      pill.cornerRadius = 9;
      pill.setPadding(2, 7, 2, 7);
      pill.backgroundColor = new Color(diff > 0 ? "#15803D" : diff < 0 ? "#B91C1C" : "#6B7280");
      const label = diff > 0 ? "\u25B2 \u20B9" + inr(diff) : diff < 0 ? "\u25BC \u20B9" + inr(-diff) : "\u2013 same";
      const pt = pill.addText(label);
      pt.font = Font.boldSystemFont(font.pill);
      pt.textColor = new Color("#FFFFFF");
      pt.lineLimit = 1;
      pillRow.addSpacer();
      tile.addSpacer();

      if (c < cols - 1) row.addSpacer(gap);
    }
    if (r < rows - 1) w.addSpacer(gap);
  }

  if (footerH > 0) {
    w.addSpacer(4);
    const foot = w.addText((offline ? "Offline \u2022 " : "") + updatedText(data.updatedAt));
    foot.font = Font.systemFont(11);
    foot.textColor = new Color("#BFB48E");
    foot.centerAlignText();
    foot.lineLimit = 1;
  }

  return w;
}

const widget = await buildWidget();
if (config.runsInWidget) {
  Script.setWidget(widget);
} else {
  await widget.presentLarge();
}
Script.complete();

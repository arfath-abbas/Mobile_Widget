# Mobile_Widget

An Android (and iPhone, via Scriptable) home screen widget that shows today's **Bangalore** gold prices (24K, 22K, 18K) and **silver**, all per gram, with an up or down marker showing the last price move.

I built it for my parents: no app to open, no login, just the prices on the home screen. It costs nothing to run.

<p align="center">
  <img src="docs/widget-preview.svg" width="300" alt="Illustration of the Gold Rates widget: four tiles for 24K, 22K, 18K gold and silver with up and down markers">
</p>

**Website and download:** https://arfath-abbas.github.io/Mobile_Widget/

> The image above is an illustration with sample numbers. The website shows the live prices.

> Prices are scraped from [GoodReturns](https://www.goodreturns.in/) and are indicative only. They can differ from your jeweller's rate and from other websites. This is not financial advice.

## How it works

```
GitHub Actions (every 6 hours)
   -> scraper/fetch-rates.mjs reads GoodReturns
   -> commits data/rates.json to this repo
Android widget (every 6 hours, or tap to refresh)
   -> downloads data/rates.json
   -> shows the prices
```

The widget never scrapes a website itself. If GoodReturns changes its page layout, only the scraper needs fixing and the phones keep working without a new APK.

## Specifications

| Area | Detail |
| --- | --- |
| Platform | Android 7.0 or newer (minSdk 24), built against SDK 34. iPhone via the free Scriptable app |
| Language | Kotlin 1.9.24, no third-party libraries |
| Build | Android Gradle Plugin 8.5.2, Gradle 8.9, JDK 17 |
| Widget | Home screen widget, default 4x3 cells, resizable, `RemoteViews` layout |
| Refresh | Every 6 hours, plus tap the widget to refresh. Last prices are cached for offline use |
| Permissions | `INTERNET` only |
| Data source | GoodReturns, Bangalore gold and silver pages |
| Scraper | Node.js 18 or newer (CI uses 20), no dependencies |
| Hosting | GitHub (repo, Actions, Releases). No server |
| Data format | `data/rates.json`, prices in INR per gram |
| Change marker | Compares with the price before the latest move: green up, red down, grey if unchanged |

### `data/rates.json`

| Field | Meaning |
| --- | --- |
| `gold24`, `gold22`, `gold18`, `silver` | Current price in rupees per gram |
| `prevGold24`, `prevGold22`, `prevGold18`, `prevSilver` | Price before the latest move |
| `updatedAt` | When the scraper last ran (UTC) |
| `changedAt` | When a price last changed (UTC) |

## Install on a phone

1. Open the latest APK on the phone:
   `https://github.com/arfath-abbas/Mobile_Widget/releases/latest/download/GoldRates.apk`
2. If asked, allow "Install unknown apps" for the browser you used.
3. Install it. To update later, download the new APK from the same link and install over the old one. The widget stays where it is.
4. Long-press the home screen, tap **Widgets**, find **Gold Rates**, and drag it onto the home screen.

## Install on an iPhone

There is no iPhone app, because publishing one needs a paid Apple developer account. Instead, the free **Scriptable** app can run a small script as a home screen widget, using the same data.

1. Install **Scriptable** from the App Store (free).
2. On the iPhone, open the script and copy all of it:
   `https://raw.githubusercontent.com/arfath-abbas/Mobile_Widget/main/ios/GoldRates.js`
   (Select all, then Copy.)
3. In Scriptable, tap **+** to make a new script, paste the code, and name it **Gold Rates**. Tap the play button to preview it.
4. On the home screen, touch and hold an empty space, tap **+**, choose **Scriptable**, pick a size (small, medium or large), and add it.
5. Touch and hold the new widget, tap **Edit Widget**, set **Script** to **Gold Rates**, and set **When Interacting** to **Run Script** so tapping refreshes it.

iOS decides when widgets refresh, usually every 15 minutes to a few hours, so the numbers may lag a little.

## Project layout

```
android/                 Android app (widget) - Kotlin
ios/GoldRates.js         iPhone widget script for the Scriptable app
scraper/fetch-rates.mjs  Scraper that writes data/rates.json
data/rates.json          Latest prices (updated by the bot)
docs/                    Website (GitHub Pages) and the preview image
.github/workflows/
  update-rates.yml       Runs the scraper every 6 hours
  build-apk.yml          Builds the APK; publishes a Release from main
```

## Run the scraper locally

```
node scraper/fetch-rates.mjs
```

It writes `data/rates.json`. Set `RATES_FILE` to write somewhere else, for example when testing.

## Make your own copy

You can run the same widget for your own city or family.

1. **Fork** this repo and make your fork public (the widget reads the data file from `raw.githubusercontent.com`).
2. In `android/app/src/main/java/com/arfath/goldwidget/RatesWidget.kt`, change `RATES_URL` to point to your fork.
3. To use another city, change `GOLD_URL` and `SILVER_URL` in `scraper/fetch-rates.mjs`, and the title in `android/app/src/main/res/values/strings.xml`. Check the page still has the same element IDs.
4. **Replace the signing key.** `android/app/release.p12` is the key used for this project's APKs and it is public in this repo. Create your own and update the passwords and alias in `android/app/build.gradle.kts`. Never install an APK signed with a key you don't control.
5. In your fork, enable GitHub Actions, then run **Update rates** once from the Actions tab.
6. Push to `main`. **Build APK** publishes a Release with your APK.

## Updating the app

- **Price data:** automatic. Nothing to do.
- **Design or code changes:** push to the `dev` branch. **Build APK** builds the APK and attaches it as a downloadable artifact so you can test it. Merge into `main` to publish a Release. Each build gets a higher version number, so it installs as an update.

## Known limitations

- The source is an unofficial scrape. If the website changes its layout or blocks requests, the prices stop updating until the scraper is fixed. The widget keeps showing the last prices.
- Indian gold rates are published about twice a day, so a 6-hour check can lag behind a change.
- Android may delay widget updates to save battery.
- Not published on Google Play. APKs are installed manually.

## Contributing

Issues and pull requests are welcome. Please fork the repo and open a pull request against `main`. Only the maintainer can merge. See the notes above on how to test your changes with a `dev` build.

## License

Released under the [MIT License](LICENSE). The license covers this project's code only, not the price data from GoodReturns.

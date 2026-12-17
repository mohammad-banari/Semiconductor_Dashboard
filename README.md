# WaferScope · Semiconductor process monitoring

[![Verify](https://github.com/mohammad-banari/Semiconductor_Dashboard/actions/workflows/verify.yml/badge.svg)](https://github.com/mohammad-banari/Semiconductor_Dashboard/actions/workflows/verify.yml)

Explore thin-film deposition runs, trace out-of-spec measurements to individual wafers, and compare spatial thickness patterns. Built with strict TypeScript, SVG and browser APIs. No backend or external scripts.

**[Try the live demo](https://mohammad-banari.github.io/demo.html)** · [Example walkthrough](#a-60-second-walkthrough) · [Build and test](#developer-setup)

For offline use, open [WaferScope.html](WaferScope.html), select **Download raw file**, and open the downloaded file in your browser. The file is the entire application; there is no server or account to set up.

## A 60-second walkthrough

1. Start with **48 synthetic wafers** across four lots and two PVD tools. **43 of 48 (89.6%)** meet all four demo specifications.
2. Click **W-036** in the review queue. Its mean film thickness is **104.36 nm**, above the **103 nm** upper limit. Hover over the map to inspect individual sites.
3. Switch the trend to **Pressure**. The same wafer exceeds 5.5 mTorr. These two observations justify review, but do not establish a cause.
4. In **Specifications**, raise the thickness upper limit to 105 nm. W-047 now passes, but W-036 still fails pressure. Click **Restore defaults**, then **Apply limits** to undo.
5. Filter by lot and tool, open **Wafer log**, choose **Review**, and export a CSV. Overview exports the whole lot/tool selection. The log also applies its search and status filters across all pages.

## What the numbers mean

| Measurement | Demo acceptance range | Input per wafer |
| --- | ---: | --- |
| Film thickness | 97–103 nm | Single reading or mean of 137 sites |
| Temperature | 440–460 °C | One value |
| Pressure | 4.5–5.5 mTorr | One value |
| Sheet resistance | 45–55 Ω/□ | One value |

- All limits are inclusive. Comparisons use unrounded readings. Each wafer counts once, even with multiple violations. This pass rate is **not die yield**.
- Summary means weight each wafer equally. The pass-rate sparkline uses the last six runs or fewer at the start; other sparklines show individual measurements.
- Trend points are equally spaced in run order, not elapsed time. Red markers apply only to the selected metric. Dashed lines are user-defined specifications, not statistically estimated control limits.
- Each thickness map uses its **own** min–max scale. Compare actual numbers across wafers, not color alone. Range = maximum minus minimum. A scalar input does not generate a map.

## Import your own CSV

Choose **Import CSV → Download example CSV** for the full map template. For scalar data, this minimal example works:

```csv
wafer_id,lot,tool,timestamp_utc,temp_c,pressure_mtorr,sheet_ohm_sq,thickness_nm
W-001,LOT-001,PVD-01,2026-03-01T08:30Z,449.5,4.93,50.2,99.4
W-002,LOT-001,PVD-02,2026-03-01T09:30Z,451.1,5.62,48.9,104.1
```

- UTF-8, strict unquoted comma-separated format with the exact header above. Maximum 5 MB and 2,000 records. No spaces around fields. UTC timestamps have minute resolution.
- Unique wafer IDs. Wafer, lot and tool IDs must begin with an ASCII letter or digit and contain only letters, digits, hyphens or underscores (1–24 characters).
- Decimal point, up to 4 fractional places. Measurements must be positive except for temperature (minimum −273.15 °C). Maximum 1,000,000 per measurement.
- For a map, join 137 thicknesses in the last field using `|`. Scan y from −6 to 6 (top to bottom), x from −6 to 6 (left to right), retaining sites where x² + y² ≤ 6.5². See [grid definition](src/core.ts).
- Invalid files are rejected without replacing the current view. A valid import replaces the dataset but retains the session limits. Exported reports contain aggregate results and violation names, not raw site data for reimport.

## Developer setup

Use Node.js 24. No package installation is required for the local build or unit tests.

```powershell
git clone https://github.com/mohammad-banari/Semiconductor_Dashboard.git
cd Semiconductor_Dashboard
npm test
npm run build
Start-Process .\dist\WaferScope.html
```

Edit [core.ts](src/core.ts) for data and rules, [app.ts](src/app.ts) for interaction and charts, and [index.html](src/index.html) or [style.css](src/style.css) for layout. Run `node build.mjs --release` to refresh the root HTML before committing. Do not edit the generated file by hand.

[GitHub Actions](.github/workflows/verify.yml) runs strict type checking, [unit tests](test/core.test.mjs), a build, [offline Chrome checks](test/browser.mjs) and a comparison with the downloadable file. The workflow lists the exact development tools for reproducing these checks with Chrome installed.

## Scope

All demo data and thresholds are fictional. This is a local, snapshot-based portfolio project, not a live equipment connection, validated process recipe, or manufacturing release system. Data stays in browser memory until reload. Use only approved, nonconfidential data and never commit factory records.

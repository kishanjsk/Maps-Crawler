# Chrome Extension: Venue Crawler Assistant

## What this extension does

- Adds a popup UI to deep crawl listing pages using CSS selectors.
- **Preset selector profiles** for one-click setup (Google Maps, Justdial, Playo, Generic Card layouts).
- Extracts all target fields:
  - Venue Name
  - Area/Location
  - Slot Timings
  - Price (Per Hour)
  - Owner Contact
  - Status (Booked/Open)
  - Notes
- Stores crawled rows in `chrome.storage.local`.
- Prevents duplicates by `venueName + areaLocation + ownerContact`.
- Exports collected venue data as CSV.
- Exports run history as CSV.
- Supports auto-scroll rounds and optional next-page selector traversal.
- Uses background service-worker orchestration for multipage crawling across page reloads.
- Shows live crawl progress in popup and supports manual stop during active run.

## Folder

- `manifest.json`
- `src/popup.html`
- `src/popup.css`
- `src/popup.js`
- `src/contentScript.js`
- `src/background.js`

## Load in Chrome

1. Open `chrome://extensions`
2. Enable **Developer mode**
3. Click **Load unpacked**
4. Select folder: `chrome-extension-crawler`

## How to use

### Quick Start (with Preset)

1. Open any venue/search listing page in Chrome.
2. Open the extension popup.
3. Select a **Preset Profile** from dropdown (e.g., "Google Maps", "Justdial", "Playo").
4. Selectors auto-fill instantly.
5. Click **Start Crawl**.
6. Click **Export CSV** for venue rows.

### Manual Setup

1. Open the extension popup.
2. Keep Preset as "-- Manual --".
3. Set CSS selectors:
   - Item container (required)
   - Name selector (required)
   - Location selector (required)
   - Timings, Price, Contact, Status, Notes (optional)
4. Configure crawl options:
   - Auto scroll rounds
   - Scroll delay
   - Optional next page selector
   - Max pages
5. Click **Start Crawl**.
6. Use **Stop Crawl** any time to cancel.
7. Click **Export CSV** for venues, **Export Run History** for logs.

## Supported Presets

- **Google Maps**: Default Google Maps UI cards
- **Justdial**: Justdial business listings
- **Playo**: Playo sports/recreation venues
- **Generic Card**: Fallback for card-based layouts

## Notes

- If optional selectors are not set, the extension uses text-regex fallback for timings, price, contact, and status where possible.
- Presets use best-guess selectors; adjust manually for site updates or custom layouts.
- Next page traversal works best on dynamic/SPAs where pagination updates the current document.
- Full page reload pagination is supported via the background workflow.
- Use this only on websites where crawling is allowed by terms and law.


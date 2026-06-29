# ✈️ Overhead Flight Tracker

A simple web app that shows every aircraft flying above your location in real time, using live ADS-B data from the [OpenSky Network](https://opensky-network.org).

## Features

- 📍 Auto-detects your location via browser geolocation, or enter coordinates manually
- 🛫 Identifies flight phase: **Taking off / Climbing / Cruising / On approach / Landing**
- ✈️ Shows airline name, altitude, speed, heading, vertical rate, and distance from you
- 🎚️ Adjustable search radius (10–150 km)
- 🌙 Automatic dark mode support

## Run Locally (no install needed)

```bash
# Just open the file directly
open index.html        # macOS
start index.html       # Windows
xdg-open index.html    # Linux
```

Or use a local server (fixes geolocation in some browsers):
```bash
npx serve .            # Node.js
python -m http.server  # Python
```
Then open `http://localhost:3000` or `http://localhost:8000`.

## Flight Phase Logic

| Phase | Condition |
|---|---|
| Taking off | Alt < 600 m, climbing |
| Climbing | Alt < 3,000 m, climbing |
| Cruising | Alt ≥ 3,000 m |
| On approach | Alt < 3,000 m, descending |
| Landing | Alt < 600 m, descending |

## Files

```
flight-tracker/
├── index.html   # App markup
├── style.css    # Styling & dark mode
├── app.js       # All logic
└── README.md    # This file
```

## Data Source

[OpenSky Network REST API](https://opensky-network.org/apidoc/rest.html) — free, no API key needed.
Rate limit: 1 request per 10 seconds on the anonymous tier.

## License

MIT

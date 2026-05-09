# FX Terminal — Dukascopy Historical Dashboard

A professional Forex market data dashboard built with Flask and Chart.js,
pulling historical tick data from the Dukascopy public feed.

## Project Structure

```
fx_terminal/
│
├── run.py                  # Entry point — start the server from here
├── requirements.txt        # Python dependencies
│
├── app/                    # Flask backend (Python)
│   ├── __init__.py         # App factory (create_app)
│   ├── routes.py           # HTTP route definitions
│   ├── data.py             # Dukascopy fetch, tick parsing, OHLCV resampling
│   └── validators.py       # Input validation for API parameters
│
├── templates/              # Jinja2 HTML templates
│   └── index.html          # Main dashboard page
│
└── static/                 # Frontend assets
    ├── css/
    │   └── main.css        # All styles (design system, components, layout)
    └── js/
        └── dashboard.js    # Charts, metrics, table, export logic
```

## Quick Start

```bash
# Install dependencies
pip install -r requirements.txt

# Run in development mode
python run.py
```

Then open http://localhost:5000 in your browser.

## Production Deployment

```bash
gunicorn -w 4 -b 0.0.0.0:5000 "run:app"
```

## API Endpoints

| Method | Route | Description |
|--------|-------|-------------|
| GET | `/` | Main dashboard |
| GET | `/api/data` | OHLCV data as JSON |
| GET | `/api/download?fmt=csv` | Download as CSV file |
| GET | `/api/download?fmt=json` | Download as JSON file |
| GET | `/api/pairs` | List supported pairs |

### Query Parameters (`/api/data`, `/api/download`)

| Param | Values | Description |
|-------|--------|-------------|
| `pair` | EURUSD, GBPUSD, ... | Currency pair (see `/api/pairs`) |
| `date` | YYYY-MM-DD | Trading date (weekdays only) |
| `hour` | 00–23 | UTC hour |
| `tf` | 1, 5, 15, 30 | Timeframe in minutes |

## Supported Pairs

EURUSD · GBPUSD · USDJPY · AUDUSD · USDCHF · USDCAD · EURGBP · EURJPY · GBPJPY · NZDUSD

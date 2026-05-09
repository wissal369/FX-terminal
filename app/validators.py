"""
app/validators.py
-----------------
Input validation for all API query parameters.
Centralises all checks before any network or processing work is done.
"""

from datetime import datetime

from flask import jsonify

from .data import fetch_dukascopy, parse_ticks, resample_ohlc

SUPPORTED_PAIRS = [
    "EURUSD", "GBPUSD", "USDJPY", "AUDUSD",
    "USDCHF", "USDCAD", "EURGBP", "EURJPY",
    "GBPJPY", "NZDUSD",
]

VALID_TIMEFRAMES = [1, 5, 15, 30]


def validate_and_fetch(args):
    """
    Validate request arguments, fetch and process tick data.

    Returns:
        (result, None, None)      on success  — result = (ohlc_df, meta_dict)
        (None, error_response, status_code)   on failure
    """
    pair   = args.get("pair", "").upper().strip()
    date   = args.get("date", "").strip()
    hour   = args.get("hour", "12").strip().zfill(2)
    tf_min = int(args.get("tf", 1))

    # ── Pair check ──
    if pair not in SUPPORTED_PAIRS:
        return None, jsonify({"error": f"Unsupported pair: {pair}. Choose from {SUPPORTED_PAIRS}."}), 400

    # ── Date check ──
    try:
        dt = datetime.strptime(date, "%Y-%m-%d")
    except ValueError:
        return None, jsonify({"error": "Invalid date format. Use YYYY-MM-DD."}), 400

    if dt.weekday() >= 5:
        return None, jsonify({"error": "No forex data available on weekends."}), 400

    # ── Timeframe check ──
    if tf_min not in VALID_TIMEFRAMES:
        return None, jsonify({"error": f"Timeframe must be one of {VALID_TIMEFRAMES}."}), 400

    year  = dt.strftime("%Y")
    month = dt.strftime("%m")
    day   = dt.strftime("%d")

    # ── Fetch ──
    try:
        import requests
        raw = fetch_dukascopy(pair, year, month, day, hour)
    except requests.HTTPError as e:
        return None, jsonify({"error": f"Dukascopy returned HTTP {e.response.status_code}."}), 502
    except Exception as e:
        return None, jsonify({"error": str(e)}), 502

    if not raw:
        return None, jsonify({"error": "No tick data available for this time slot."}), 200

    # ── Parse ──
    df = parse_ticks(raw, year, month, day, hour)
    if df.empty:
        return None, jsonify({"error": "Tick data parsed but produced no rows."}), 200

    # ── Resample ──
    ohlc = resample_ohlc(df, tf_min)
    if ohlc.empty:
        return None, jsonify({"error": "Resampling produced no candles for this timeframe."}), 200

    meta = {"pair": pair, "date": date, "hour": hour, "tf": tf_min}
    return (ohlc, meta), None, None

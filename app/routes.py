"""
app/routes.py
-------------
All Flask route definitions for the FX Terminal.

Routes:
  GET /              — Main dashboard (HTML)
  GET /api/data      — OHLCV data as JSON
  GET /api/download  — OHLCV data as CSV or JSON file download
  GET /api/pairs     — List of supported currency pairs
"""

import io

from flask import Blueprint, Response, jsonify, render_template, request

from .validators import SUPPORTED_PAIRS, validate_and_fetch

bp = Blueprint("main", __name__)


@bp.route("/")
def home():
    """Render the main dashboard."""
    return render_template("index.html", pairs=SUPPORTED_PAIRS)


@bp.route("/api/data")
def get_data():
    """
    Return OHLCV candles as a JSON array.

    Query params:
      pair  — currency pair (e.g. EURUSD)
      date  — YYYY-MM-DD
      hour  — 00–23 (UTC)
      tf    — timeframe in minutes: 1, 5, 15, or 30
    """
    result, err, code = validate_and_fetch(request.args)
    if err:
        return err, code

    ohlc, _ = result
    return jsonify(ohlc.to_dict(orient="records"))


@bp.route("/api/download")
def download_data():
    """
    Return OHLCV data as a downloadable file (CSV or JSON).

    Query params: same as /api/data, plus:
      fmt — 'csv' (default) or 'json'
    """
    fmt = request.args.get("fmt", "csv").lower()
    result, err, code = validate_and_fetch(request.args)
    if err:
        return err, code

    ohlc, meta = result
    fname = f"{meta['pair']}_{meta['date']}_{meta['hour']}h_{meta['tf']}min"

    if fmt == "json":
        return Response(
            ohlc.to_json(orient="records", indent=2),
            mimetype="application/json",
            headers={"Content-Disposition": f"attachment; filename={fname}.json"},
        )

    buf = io.StringIO()
    ohlc.to_csv(buf, index=False)
    return Response(
        buf.getvalue(),
        mimetype="text/csv",
        headers={"Content-Disposition": f"attachment; filename={fname}.csv"},
    )


@bp.route("/api/pairs")
def get_pairs():
    """Return the list of supported currency pairs."""
    return jsonify(SUPPORTED_PAIRS)

"""
app/data.py
-----------
Handles all data acquisition from the Dukascopy historical feed:
  - HTTP download of .bi5 tick files
  - LZMA decompression
  - Binary tick parsing (struct)
  - OHLCV resampling via pandas
"""

import lzma
import struct

import pandas as pd
import requests

DUKASCOPY_BASE = "https://datafeed.dukascopy.com/datafeed"
TICK_SIZE = 20  # Each tick record is exactly 20 bytes


def fetch_dukascopy(pair: str, year: str, month: str, day: str, hour: str) -> bytes:
    """
    Download and decompress a Dukascopy .bi5 tick file.

    Dukascopy months are 0-indexed (January = 00), so we subtract 1.
    Returns raw decompressed bytes, or an empty bytes object if the file is empty.
    """
    dukas_month = str(int(month) - 1).zfill(2)
    url = f"{DUKASCOPY_BASE}/{pair}/{year}/{dukas_month}/{day}/{hour}h_ticks.bi5"

    resp = requests.get(url, timeout=15)
    resp.raise_for_status()

    if len(resp.content) == 0:
        return b""

    return lzma.decompress(resp.content)


def parse_ticks(raw: bytes, year: str, month: str, day: str, hour: str) -> pd.DataFrame:
    """
    Decode raw binary tick data into a pandas DataFrame.

    Each 20-byte record uses big-endian unsigned ints:
      [0:4]   time_ms   — milliseconds since start of the hour
      [4:8]   ask_raw   — ask price × 100_000
      [8:12]  bid_raw   — bid price × 100_000
      [12:16] bid_vol   — bid volume × 2_000_000
      [16:20] ask_vol   — ask volume × 2_000_000

    Returns a DataFrame indexed by UTC timestamp with columns:
      price, spread, volume
    """
    base = pd.Timestamp(f"{year}-{month}-{day} {hour}:00:00", tz="UTC")
    rows = []

    for i in range(0, len(raw) - TICK_SIZE + 1, TICK_SIZE):
        chunk = raw[i : i + TICK_SIZE]
        time_ms, ask_raw, bid_raw, bid_vol_raw, ask_vol_raw = struct.unpack(">IIIII", chunk)

        ask = ask_raw / 100_000
        bid = bid_raw / 100_000

        rows.append({
            "ts":     base + pd.to_timedelta(time_ms, unit="ms"),
            "price":  (ask + bid) / 2,
            "spread": ask - bid,
            "volume": (bid_vol_raw + ask_vol_raw) / 2_000_000,
        })

    df = pd.DataFrame(rows)
    if not df.empty:
        df.set_index("ts", inplace=True)
    return df


def resample_ohlc(df: pd.DataFrame, tf_min: int) -> pd.DataFrame:
    """
    Resample tick data into OHLCV candles at the given timeframe (minutes).

    Returns a DataFrame with columns:
      UTC, Open, High, Low, Close, Volume, Spread
    """
    rule = f"{tf_min}min"

    ohlc   = df["price"].resample(rule).ohlc()
    vol    = df["volume"].resample(rule).sum()
    spread = df["spread"].resample(rule).mean()

    out = ohlc.copy()
    out["Volume"] = vol
    out["Spread"] = spread
    out.dropna(subset=["open"], inplace=True)
    out.reset_index(inplace=True)
    out.rename(columns={
        "ts":    "UTC",
        "open":  "Open",
        "high":  "High",
        "low":   "Low",
        "close": "Close",
    }, inplace=True)

    out["UTC"] = out["UTC"].dt.strftime("%Y-%m-%dT%H:%M:%SZ")
    return out

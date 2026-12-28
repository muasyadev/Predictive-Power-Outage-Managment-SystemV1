

import pandas as pd
import numpy as np
import random
import time
import json
import joblib
import firebase_admin

from firebase_admin import credentials, db
from datetime import datetime, timezone
from collections import deque


# CONFIG

CSV_PATH        = "data/ smart_grid_dataset.csv"
GEOJSON_PATH    = "data/transmission-lines-11kv.json"

MODEL_PATH      = "models/RandomForest_model_new.pkl"
SCALER_PATH     = "models/RFscaler _new.pkl"
THRESHOLD_PATH  = "models/optimal_threshold_new.txt"
LSTM_MODEL_PATH = "models/lstm_transformer_model (1).h5"

FIREBASE_KEY    = "serviceAccountKey.json"
FIREBASE_URL    = "https://p-omsv1-default-rtdb.firebaseio.com/"

UPDATE_INTERVAL        = 1
BATCH_SIZE             = 5
SEQUENCE_LENGTH        = 20
LSTM_FORECAST_INTERVAL = 5

#  GIS coverage: Nairobi North + Kiambu
FID_START     = 19930
FID_END       = 20642
ACTIVE_ASSETS = 300      # concurrent assets to simulate  tune up to 713

# RF thresholds
CRITICAL_BOUNDARY = 0.9725   # top ~5% → CRITICAL_FAULT


FEATURE_COLS = [
    "Voltage (V)",
    "Current (A)",
    "Power Consumption (kW)",
    "Reactive Power (kVAR)",
    "Power Factor",
    "Voltage Fluctuation (%)",
    "Temperature (°C)",
]

LSTM_FEATURE_COLS = FEATURE_COLS   # same columns for LSTM


# FIREBASE

def initialize_firebase():
    try:
        cred = credentials.Certificate(FIREBASE_KEY)
        firebase_admin.initialize_app(cred, {"databaseURL": FIREBASE_URL})
        print("✅ Firebase Connected")
        return True
    except Exception as e:
        print(f" Firebase Error: {e}")
        return False


def firebase_push(data):
    try:
        db.reference("/").update(data)
    except Exception as e:
        print(f" Firebase push error: {e}")


def cleanup_stale_assets(valid_fids: list):
    """
    Removes any Firebase asset keys that are NOT in the current FID list.
    This clears out LINE_* keys and old numeric FIDs from previous runs.
    """
    try:
        existing = db.reference("/assets").get()
        if not existing:
            return

        valid_set = {str(f) for f in valid_fids}
        stale     = [k for k in existing.keys() if str(k) not in valid_set]

        if stale:
            print(f"🧹 Removing {len(stale)} stale asset keys: {stale[:5]}{'...' if len(stale)>5 else ''}")
            removal = {f"assets/{k}": None for k in stale}
            db.reference("/").update(removal)
            print(f" Cleanup complete — {len(stale)} stale keys removed")
        else:
            print(" No stale assets found")

    except Exception as e:
        print(f"  Cleanup error (non-fatal): {e}")


# DATASET

def load_dataset():
    df = pd.read_csv(CSV_PATH)
    df.columns = df.columns.str.strip()
    df = df.dropna(subset=FEATURE_COLS)
    df[FEATURE_COLS] = df[FEATURE_COLS].astype(float)
    print(f" Dataset Loaded: {len(df)} rows, {len(df.columns)} columns")
    return df


def load_geojson_fids():
    
    try:
        with open(GEOJSON_PATH, "r") as f:
            geojson = json.load(f)

        # Filter to coverage area only
        all_fids = [
            int(feat["properties"]["FID"])
            for feat in geojson["features"]
            if "FID" in feat["properties"]
               and FID_START <= int(feat["properties"]["FID"]) <= FID_END
        ]

        if not all_fids:
            raise ValueError("No FIDs found in range 19930–20642")

        all_fids.sort()
        print(f" GIS Loaded: {len(all_fids)} lines in FID {FID_START}–{FID_END}")
        print(f"   Counties: Nairobi North + Kiambu")
        return all_fids

    except Exception as e:
        print(f"  GIS load failed ({e})")
        print(f"   Falling back to FID range {FID_START}–{FID_START + 99}")
        return list(range(FID_START, FID_START + 100))


# MODELS

def load_models():
    components = {
        "model":     joblib.load(MODEL_PATH),
        "scaler":    joblib.load(SCALER_PATH),
        "threshold": 0.1729,
        "lstm":      None,
    }

    try:
        with open(THRESHOLD_PATH) as f:
            components["threshold"] = float(f.read().strip())
        print(f" Threshold Loaded: {components['threshold']:.4f}")
    except Exception as e:
        print(f"  Threshold file error ({e}), using default {components['threshold']}")

    try:
        from tensorflow.keras.models import load_model
        components["lstm"] = load_model(LSTM_MODEL_PATH)
        print(" LSTM Loaded")
    except Exception as e:
        print(f"  LSTM not loaded: {e}")

    print(" Models Ready")
    return components


def inspect_model_output(df, components):
    """Verifys model probability distribution at startup."""
    sample = df.sample(min(500, len(df)), random_state=42)
    X = pd.DataFrame(
        components["scaler"].transform(sample[FEATURE_COLS]),
        columns=FEATURE_COLS
    )
    probs     = components["model"].predict_proba(X)[:, 1]
    threshold = components["threshold"]

    print(f"\n Model probability distribution (n=500 sample):")
    print(f"   Mean        : {probs.mean():.4f}")
    print(f"   Median      : {np.median(probs):.4f}")
    print(f"   > threshold : {(probs > threshold).sum()} ({(probs > threshold).mean()*100:.1f}%)  ← fault candidates")
    print(f"   > {CRITICAL_BOUNDARY:.4f} : {(probs > CRITICAL_BOUNDARY).sum()} ({(probs > CRITICAL_BOUNDARY).mean()*100:.1f}%)  ← CRITICAL")
    print(f"\n   Expected dashboard split:")
    print(f"    CRITICAL : ~5%")
    print(f"    WARNING  : ~11%")
    print(f"    NORMAL   : ~84%\n")


# PER-ASSET LSTM BUFFERS


asset_buffers    = {}   # {fid: deque(maxlen=SEQUENCE_LENGTH)}
last_lstm_cache  = {}   # {fid: {"probability": float|None, "status": str}}


def get_asset_buffer(fid):
    """Returns  (or creates) the sequence buffer for a given asset FID."""
    if fid not in asset_buffers:
        asset_buffers[fid]   = deque(maxlen=SEQUENCE_LENGTH)
        last_lstm_cache[fid] = {"probability": None, "status": "WAITING_SEQUENCE"}
    return asset_buffers[fid]


def run_lstm(fid, components):
    """Runs LSTM inference for a specific asset using its own buffer."""
    model = components.get("lstm")
    buf   = get_asset_buffer(fid)

    if model is None:
        return None, "UNAVAILABLE"

    if len(buf) < SEQUENCE_LENGTH:
        return None, "WAITING_SEQUENCE"

    seq  = np.array(buf, dtype=float).reshape(
        1, SEQUENCE_LENGTH, len(LSTM_FEATURE_COLS)
    )
    prob = float(model.predict(seq, verbose=0)[0][0])

    if prob > 0.85:
        status = "HIGH_RISK"
    elif prob > 0.6:
        status = "MEDIUM_RISK"
    else:
        status = "LOW_RISK"

    return round(prob, 4), status


# RF PREDICTION

def predict_rf(row, components):
    x = pd.DataFrame([row[FEATURE_COLS].values], columns=FEATURE_COLS)
    x_scaled = pd.DataFrame(
        components["scaler"].transform(x),
        columns=FEATURE_COLS
    )

    prob      = float(np.clip(
        components["model"].predict_proba(x_scaled)[0][1], 0.0, 0.999
    ))
    threshold = components["threshold"]

    if prob >= threshold:
        fault  = 1
        status = "CRITICAL_FAULT" if prob >= CRITICAL_BOUNDARY else "WARNING"
    else:
        fault  = 0
        status = "NORMAL"

    return fault, prob, status


# PAYLOAD

def build_payload(row, fid, components, step):
    """Builds the complete Firebase payload for one asset."""

    telemetry = {c: float(row[c]) for c in FEATURE_COLS}

    # Append  asset's  to its own buffer
    buf = get_asset_buffer(fid)
    buf.append([row[c] for c in LSTM_FEATURE_COLS])

  
    if step % LSTM_FORECAST_INTERVAL == 0:
        p, s = run_lstm(fid, components)
        last_lstm_cache[fid] = {"probability": p, "status": s}

    fault, prob, status = predict_rf(row, components)

    return {
        "sensor_id": int(fid),          
        "telemetry": telemetry,
        "prediction": {
            "fault_detected": fault,
            "probability":    round(prob, 4),
            "status":         status,
            "threshold":      components["threshold"],
        },
        "future_prediction": last_lstm_cache[fid],
        "metadata": {
            "time":          int(time.time()),
            "updated_at":    datetime.now(timezone.utc).isoformat(),
            "model_version": "v4.1",
        },
    }


# SIMULATION LOOP

def run(df, fids, components):
    print("\n PREDICTIVE MAINTENANCE STARTED")
    print("=" * 70)
    print(f"Dataset        : {len(df)} samples")
    print(f"  Active assets  : {len(fids)}")
    print(f" Coverage       : Nairobi North + Kiambu (FID {FID_START}–{FID_END})")
    print(f"  Interval       : {UPDATE_INTERVAL}s")
    print(f" Batch size     : {BATCH_SIZE}")
    print(f" Threshold      : {components['threshold']:.4f}")
    print(f" Critical bound : {CRITICAL_BOUNDARY:.4f}")
    print("=" * 70 + "\n")

    i            = 0
    step         = 0
    update_count = 0
    fault_count  = 0
    total_assets = 0

    try:
        while True:
            batch        = random.sample(fids, min(BATCH_SIZE, len(fids)))
            updates      = {}
            batch_faults = []

            for fid in batch:
                row     = df.iloc[i]
                payload = build_payload(row, fid, components, step)

                updates[f"assets/{fid}"] = payload
                total_assets += 1

                if payload["prediction"]["fault_detected"]:
                    fault_count += 1
                    batch_faults.append((
                        fid,
                        payload["prediction"]["status"],
                        payload["prediction"]["probability"],
                    ))

                i = (i + 1) % len(df)

            firebase_push(updates)
            update_count += 1
            timestamp = datetime.now().strftime("%H:%M:%S")

            if batch_faults:
                print(f" #{update_count} | {timestamp} | ⚠️  {len(batch_faults)} FAULT(S)")
                for f in batch_faults:
                    print(f"   └─ FID {f[0]}: {f[1]} (p={f[2]:.3f})")
            else:
                print(f" #{update_count} | {timestamp} | ✅ All Normal")

            # Summary every 20 updates
            if update_count % 20 == 0 and total_assets:
                rate = fault_count / total_assets * 100
                print(f"\n {update_count} updates | {fault_count} faults | {rate:.1f}% fault rate\n")

            step += 1
            time.sleep(UPDATE_INTERVAL)

    except KeyboardInterrupt:
        print("\n STOPPED")
        print(f"Updates : {update_count}")
        print(f"Faults  : {fault_count}")
        if total_assets:
            print(f"Rate    : {fault_count/total_assets*100:.1f}%")


# MAIN

if __name__ == "__main__":
    print("\n P-OMS TRANSFORMER PREDICTIVE MAINTENANCE — v4.1")
    print("=" * 70 + "\n")

    initialize_firebase()
    df         = load_dataset()
    components = load_models()

    # Load FIDs from GeoJSON filtered to Nairobi North + Kiambu
    all_fids = load_geojson_fids()

    
    random.seed(42)
    fids = sorted(random.sample(all_fids, min(ACTIVE_ASSETS, len(all_fids))))

    print(f"  Simulating {len(fids)} assets")
    print(f"   First 5 FIDs : {fids[:5]}")
    print(f"   Last  5 FIDs : {fids[-5:]}")

    inspect_model_output(df, components)

    
    cleanup_stale_assets(fids)

    print("Press Ctrl+C to stop\n")
    time.sleep(2)

    run(df, fids, components)
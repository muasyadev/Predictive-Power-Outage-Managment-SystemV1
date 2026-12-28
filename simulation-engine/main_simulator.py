"""
P-OMS Simulator Engine — updated for retrained RF model
========================================================
Changes vs previous version:
  1. predict_rf() uses new threshold (0.1729) and CRITICAL boundary (0.9725)
  2. Only 3 status tiers: CRITICAL_FAULT / WARNING / NORMAL (matches dashboard)
  3. CSV path whitespace bug fixed
  4. SCALER_PATH whitespace bug fixed
  5. inspect_model_output() called at startup to verify new model output
  6. prob cap raised to 0.999 (calibrated model outputs are already realistic)
"""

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

# ============================================================
# CONFIG
# ============================================================

CSV_PATH        = "data/ smart_grid_dataset.csv"       # ← fixed leading space
GEOJSON_PATH    = "data/transmission-lines-11kv.json"

MODEL_PATH      = "models/RandomForest_model_new.pkl"
SCALER_PATH     = "models/RFscaler _new.pkl"           # ← fixed leading space
THRESHOLD_PATH  = "models/optimal_threshold_new.txt"

LSTM_MODEL_PATH = "models/lstm_transformer_model (1).h5"

FIREBASE_KEY    = "serviceAccountKey.json"
FIREBASE_URL    = "https://p-omsv1-default-rtdb.firebaseio.com/"

UPDATE_INTERVAL = 1
BATCH_SIZE      = 5

SEQUENCE_LENGTH       = 20
LSTM_FORECAST_INTERVAL = 5

# Must match FEATURE_COLS used during retraining exactly
FEATURE_COLS = [
    "Voltage (V)",
    "Current (A)",
    "Power Consumption (kW)",
    "Reactive Power (kVAR)",
    "Power Factor",
    "Voltage Fluctuation (%)",
    "Temperature (°C)",
]

LSTM_FEATURE_COLS = [
    "Voltage (V)",
    "Current (A)",
    "Power Consumption (kW)",
    "Reactive Power (kVAR)",
    "Power Factor",
    "Voltage Fluctuation (%)",
    "Temperature (°C)",
]

# Derived from retraining Step 13 output — update if you retrain again
CRITICAL_BOUNDARY = 0.9725   # top ~5% of fleet → red
# WARNING boundary = threshold loaded from optimal_threshold_new.txt (0.1729)

# ============================================================
# FIREBASE
# ============================================================

def initialize_firebase():
    try:
        cred = credentials.Certificate(FIREBASE_KEY)
        firebase_admin.initialize_app(cred, {"databaseURL": FIREBASE_URL})
        print("✅ Firebase Connected")
        return True
    except Exception as e:
        print(f"❌ Firebase Error: {e}")
        return False


def firebase_push(data):
    try:
        db.reference("/").update(data)
    except Exception as e:
        print(f"❌ Firebase push error: {e}")

# ============================================================
# DATASET
# ============================================================

def load_dataset():
    df = pd.read_csv(CSV_PATH)
    df.columns = df.columns.str.strip()
    df = df.dropna(subset=FEATURE_COLS)
    df[FEATURE_COLS] = df[FEATURE_COLS].astype(float)
    print(f"✅ Dataset Loaded: {len(df)} rows, {len(df.columns)} columns")
    return df


def load_geojson_fids():
    try:
        with open(GEOJSON_PATH, "r") as f:
            geojson = json.load(f)
        fids = [
            feat["properties"].get("FID", f"LINE_{i}")
            for i, feat in enumerate(geojson["features"])
        ]
        print(f"✅ GIS Loaded: {len(fids)} power lines")
        return fids
    except Exception as e:
        print(f"⚠️ GIS load failed ({e}), using fallback FIDs")
        return [f"LINE_{i}" for i in range(100)]

# ============================================================
# MODELS
# ============================================================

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
        print(f"✅ Threshold Loaded: {components['threshold']:.4f}")
    except Exception as e:
        print(f"⚠️ Threshold file not found ({e}), using default {components['threshold']}")

    try:
        from tensorflow.keras.models import load_model
        components["lstm"] = load_model(LSTM_MODEL_PATH)
        print("✅ LSTM Loaded")
    except Exception as e:
        print(f"⚠️ LSTM not loaded: {e}")

    print("✅ Models Ready")
    return components


def inspect_model_output(df, components):
    """Verify new model probability distribution at startup."""
    sample = df.sample(min(500, len(df)), random_state=42)
    X = pd.DataFrame(
        components["scaler"].transform(sample[FEATURE_COLS]),
        columns=FEATURE_COLS
    )
    probs = components["model"].predict_proba(X)[:, 1]
    threshold = components["threshold"]

    print(f"\n📊 Model probability distribution (n=500 sample):")
    print(f"   Mean          : {probs.mean():.4f}")
    print(f"   Median        : {np.median(probs):.4f}")
    print(f"   > threshold   : {(probs > threshold).sum()} ({(probs > threshold).mean()*100:.1f}%)  ← fault candidates")
    print(f"   > {CRITICAL_BOUNDARY:.4f}    : {(probs > CRITICAL_BOUNDARY).sum()} ({(probs > CRITICAL_BOUNDARY).mean()*100:.1f}%)  ← CRITICAL")
    print(f"\n   Expected dashboard split:")
    print(f"   🔴 CRITICAL : ~5%")
    print(f"   🟡 WARNING  : ~11%")
    print(f"   🟢 NORMAL   : ~84%\n")

# ============================================================
# LSTM
# ============================================================

buffer    = deque(maxlen=SEQUENCE_LENGTH)
last_lstm = {"probability": None, "status": "WAITING"}


def run_lstm(components):
    model = components.get("lstm")

    if model is None:
        return None, "NO_MODEL"

    if len(buffer) < SEQUENCE_LENGTH:
        return None, "WAITING"

    seq = np.array(buffer, dtype=float).reshape(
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

# ============================================================
# RF PREDICTION 
# ============================================================

def predict_rf(row, components):
    x = pd.DataFrame([row[FEATURE_COLS].values], columns=FEATURE_COLS)

    x_scaled = pd.DataFrame(
        components["scaler"].transform(x),
        columns=FEATURE_COLS
    )

    
    prob      = float(np.clip(
        components["model"].predict_proba(x_scaled)[0][1], 0.0, 0.999
    ))
    threshold = components["threshold"]   # 0.1729 from file

    if prob >= threshold:
        fault = 1
        if prob >= CRITICAL_BOUNDARY:     # 0.9725 — top ~5% of fleet
            status = "CRITICAL_FAULT"     
        else:
            status = "WARNING"            
    else:
        fault = 0
        status = "NORMAL"                

    return fault, prob, status

# ============================================================
# PAYLOAD
# ============================================================

def build_payload(row, fid, components, step):
    global last_lstm

    telemetry = {c: float(row[c]) for c in FEATURE_COLS}

    # Feed LSTM buffer
    buffer.append([row[c] for c in LSTM_FEATURE_COLS])

    # Run LSTM every N steps
    if step % LSTM_FORECAST_INTERVAL == 0:
        p, s      = run_lstm(components)
        last_lstm = {"probability": p, "status": s}

    fault, prob, status = predict_rf(row, components)

    return {
        "sensor_id": fid,
        "telemetry": telemetry,
        "prediction": {
            "fault_detected": fault,
            "probability":    round(prob, 4),
            "status":         status,
            "threshold":      components["threshold"],
        },
        "future_prediction": last_lstm,
        "metadata": {
            "time":    int(time.time()),
            "updated": datetime.now(timezone.utc).isoformat(),
            "model_version": "v4.0",
        },
    }

# ============================================================
# SIMULATION
# ============================================================

def run(df, fids, components):
    print("\n🚀 PREDICTIVE MAINTENANCE STARTED")
    print("=" * 70)
    print(f"📊 Dataset        : {len(df)} samples")
    print(f"🗺️  Power lines    : {len(fids)}")
    print(f"⏱️  Interval       : {UPDATE_INTERVAL}s")
    print(f"📦 Batch size     : {BATCH_SIZE}")
    print(f"🎯 Threshold      : {components['threshold']:.4f}")
    print(f"🔴 Critical bound : {CRITICAL_BOUNDARY:.4f}")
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
                print(f"📡 #{update_count} | {timestamp} | ⚠️ {len(batch_faults)} FAULT(S)")
                for f in batch_faults:
                    print(f"   └─ {f[0]}: {f[1]} (p={f[2]:.3f})")
            else:
                print(f"📡 #{update_count} | {timestamp} | ✅ All Normal")

            # Summary every 20 updates
            if update_count % 20 == 0 and total_assets:
                rate = fault_count / total_assets * 100
                print(f"\n📊 {update_count} updates | {fault_count} faults | {rate:.1f}% fault rate\n")

            step += 1
            time.sleep(UPDATE_INTERVAL)

    except KeyboardInterrupt:
        print("\n🛑 STOPPED")
        print(f"Updates : {update_count}")
        print(f"Faults  : {fault_count}")
        if total_assets:
            print(f"Rate    : {fault_count/total_assets*100:.1f}%")

# ============================================================
# MAIN
# ============================================================

if __name__ == "__main__":
    print("\n🔧 P-OMS TRANSFORMER PREDICTIVE MAINTENANCE — v4.0")
    print("=" * 70 + "\n")

    initialize_firebase()
    df         = load_dataset()
    components = load_models()
    fids       = load_geojson_fids()

    # Verify new model behaves as expected before starting
    inspect_model_output(df, components)

    print("Press Ctrl+C to stop\n")
    time.sleep(2)

    run(df, fids, components)
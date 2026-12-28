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

CSV_PATH = "data/ smart_grid_dataset.csv"
GEOJSON_PATH = "data/transmission-lines-11kv.json"

MODEL_PATH = "models/RandomForest_model_new.pkl"
SCALER_PATH = "models/RFscaler _new.pkl"
THRESHOLD_PATH = "models/optimal_threshold_new.txt"

LSTM_MODEL_PATH = "models/lstm_transformer_model (1).h5"

FIREBASE_KEY = "serviceAccountKey.json"
FIREBASE_URL = "https://p-omsv1-default-rtdb.firebaseio.com/"

UPDATE_INTERVAL = 1
BATCH_SIZE = 5

SEQUENCE_LENGTH = 20
LSTM_FORECAST_INTERVAL = 5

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
        print("❌ Firebase push error (ignored):", e)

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
            f["properties"].get("FID", f"LINE_{i}")
            for i, f in enumerate(geojson["features"])
        ]

        print(f"✅ GIS Loaded: {len(fids)} power lines")
        return fids

    except:
        print("⚠️ GIS load failed, using fallback FIDs")
        return [f"LINE_{i}" for i in range(100)]

# ============================================================
# MODELS
# ============================================================

def load_models():
    components = {
        "model": joblib.load(MODEL_PATH),
        "scaler": joblib.load(SCALER_PATH),
        "threshold": 0.78,
        "lstm": None
    }

    try:
        with open(THRESHOLD_PATH) as f:
            components["threshold"] = float(f.read().strip())
    except:
        pass

    try:
        from tensorflow.keras.models import load_model
        components["lstm"] = load_model(LSTM_MODEL_PATH)
        print("✅ LSTM Loaded")
    except:
        print("⚠️ LSTM not loaded")

    print("✅ Models Ready")
    return components

def inspect_model_output(df, components):
    sample = df.sample(min(500, len(df)))
    X = pd.DataFrame(
        components["scaler"].transform(sample[FEATURE_COLS]),
        columns=FEATURE_COLS
    )
    probs = components["model"].predict_proba(X)[:, 1]
    print(f"\n📊 Model probability distribution (n=500 sample):")
    print(f"   Mean:   {probs.mean():.4f}")
    print(f"   Median: {np.median(probs):.4f}")
    print(f"   >0.75:  {(probs > 0.75).sum()} samples ({(probs > 0.75).mean()*100:.1f}%)")
    print(f"   >0.90:  {(probs > 0.90).sum()} samples ({(probs > 0.90).mean()*100:.1f}%)")
    print(f"   >0.97:  {(probs > 0.97).sum()} samples ({(probs > 0.97).mean()*100:.1f}%)\n")
# ============================================================
# LSTM MEMORY (ADDED)
# ============================================================

buffer = deque(maxlen=SEQUENCE_LENGTH)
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
# RF PREDICTION (UNCHANGED, ONLY CLEANED INPUT)
# ============================================================

def predict_rf(row, components):
    x = pd.DataFrame([row[FEATURE_COLS].values], columns=FEATURE_COLS)

    x_scaled = components["scaler"].transform(x)
    x_scaled = pd.DataFrame(x_scaled, columns=FEATURE_COLS)

    prob = components["model"].predict_proba(x_scaled)[0][1]
    prob = float(min(max(prob, 0), 0.98))

    threshold = components["threshold"]

    if prob >= threshold:
        fault =1
        if prob >= 0.99:
            status = "CRITICAL_FAULT"   # red  — very high confidence
        elif prob >= 0.80:
            status = "FAULT"            # orange — high confidence
        else:
            status = "WARNING"          # yellow — above threshold but uncertain
        
    else:
        status = "NORMAL"
        fault = 0

    return fault, prob, status

# ============================================================
# PAYLOAD (LSTM INTEGRATED HERE)
# ============================================================

def build_payload(row, fid, components, step):
    global last_lstm

    telemetry = {c: float(row[c]) for c in FEATURE_COLS}

    # ADD TO LSTM BUFFER
    buffer.append([row[c] for c in LSTM_FEATURE_COLS])

    # RUN LSTM EVERY N STEPS
    if step % LSTM_FORECAST_INTERVAL == 0:
        p, s = run_lstm(components)
        last_lstm = {"probability": p, "status": s}

    fault, prob, status = predict_rf(row, components)

    return {
        "sensor_id": fid,
        "telemetry": telemetry,
        "prediction": {
            "fault_detected": fault,
            "probability": round(prob, 4),
            "status": status,
            "threshold": components["threshold"]
        },
        "future_prediction": last_lstm,   # ✅ LSTM ADDED HERE
        "metadata": {
            "time": int(time.time()),
            "updated": datetime.now(timezone.utc).isoformat()
        }
    }

# ============================================================
# SIMULATION
# ============================================================

def run(df, fids, components):

    print("\n🚀 PREDICTIVE MAINTENANCE STARTED")
    print("=" * 70)

    i = 0
    step = 0
    update_count = 0
    fault_count = 0

    try:
        while True:

            batch = random.sample(fids, min(BATCH_SIZE, len(fids)))
            updates = {}
            batch_faults = []

            for fid in batch:
                row = df.iloc[i]

                payload = build_payload(row, fid, components, step)

                updates[f"assets/{fid}"] = payload

                if payload["prediction"]["fault_detected"]:
                    fault_count += 1
                    batch_faults.append((fid,
                                         payload["prediction"]["status"],
                                         payload["prediction"]["probability"]))

                i = (i + 1) % len(df)

            firebase_push(updates)

            update_count += 1
            timestamp = datetime.now().strftime("%H:%M:%S")

            if batch_faults:
                print(f"📡 Update #{update_count} | {timestamp} | ⚠️ {len(batch_faults)} FAULTS")
                for f in batch_faults:
                    print(f"   └─ {f[0]}: {f[1]} (p={f[2]:.3f})")
            else:
                print(f"📡 Update #{update_count} | {timestamp} | ✅ All Normal")

            step += 1
            time.sleep(UPDATE_INTERVAL)

    except KeyboardInterrupt:
        print("\n🛑 STOPPED")
        print(f"Updates: {update_count}")
        print(f"Faults: {fault_count}")

# ============================================================
# MAIN
# ============================================================

if __name__ == "__main__":
    initialize_firebase()
    df = load_dataset()
    components = load_models()

    fids = load_geojson_fids()

    print("\nPress Ctrl+C to stop\n")
    time.sleep(2)

    run(df, fids, components)
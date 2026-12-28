from sklearn.metrics import precision_recall_curve
import joblib, pandas as pd  # pyright: ignore[reportMissingModuleSource]

df = pd.read_csv("data/ smart_grid_dataset.csv")
df.columns = df.columns.str.strip()

FEATURE_COLS = [
    "Voltage (V)", "Current (A)", "Power Consumption (kW)",
    "Reactive Power (kVAR)", "Power Factor",
    "Voltage Fluctuation (%)", "Temperature (°C)",
]

X = df[FEATURE_COLS].dropna()
y = df.loc[X.index, "Transformer Fault"]

scaler = joblib.load("models/RFscaler.pkl")
model  = joblib.load("models/RandomForest_model.pkl")

X_scaled = scaler.transform(X)
probs    = model.predict_proba(X_scaled)[:, 1]

precision, recall, thresholds = precision_recall_curve(y, probs)


for p, r, t in zip(precision, recall, thresholds):
    if p >= 0.80:
        print(f"Threshold: {t:.4f}  |  Precision: {p:.3f}  |  Recall: {r:.3f}")
        break
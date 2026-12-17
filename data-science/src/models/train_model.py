"""Latih model risiko tidak hadir dan konversi trial (DATA DUMMY).

Jalankan:  python src/models/train_model.py   (menulis models/*.pkl dan models/metrics.json)

Split berdasarkan waktu: latih < validasi < uji. Model dipilih dari F1 validasi, lalu
dilatih ulang pada latih+validasi dan dinilai sekali pada data uji.
"""
import json
import sys
from pathlib import Path

import joblib
import pandas as pd
import sklearn
from sklearn.compose import ColumnTransformer
from sklearn.ensemble import RandomForestClassifier
from sklearn.impute import SimpleImputer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import confusion_matrix, f1_score, precision_score, recall_score, roc_auc_score
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import OneHotEncoder, StandardScaler

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "src" / "features"))
from build_features import CATEGORICAL, FEATURES, PROCESSED, TARGET, build_features, finalize, load  # noqa: E402

MODELS = ROOT / "models"
SEED = 42
TRIAL_CATEGORICAL = ["instrumen", "studio"]
TRIAL_NUMERIC = ["jam_mulai", "akhir_pekan", "usia", "punya_wali", "pengingat_terkirim",
                 "hadir_trial", "follow_up"]
TASKS = {  # nama: (kolom kategori, semua fitur, target, awal validasi, awal uji)
    "no_show": (CATEGORICAL, FEATURES, TARGET, "2026-06-01", "2026-09-01"),
    "trial": (TRIAL_CATEGORICAL, TRIAL_CATEGORICAL + TRIAL_NUMERIC, "lanjut", "2026-04-01", "2026-07-01"),
}


def trial_features(t, base=None):
    """Satu baris per trial. Titik prediksi: setelah sesi trial, sebelum memutuskan follow-up."""
    base = build_features(t) if base is None else base
    e = t["pendaftaran"]
    trial = base[base["jenis_sesi"] == "TRIAL"].copy()
    trial = trial[trial["id_pendaftaran"].isin(e.loc[e["jenis"] == "TRIAL", "id"])]
    sent = t["notifikasi"].query("jenis == 'FOLLOW_UP_TRIAL' and status == 'TERKIRIM'")["id_pendaftaran"]
    trial["hadir_trial"] = 1 - trial[TARGET]
    trial["follow_up"] = trial["id_pendaftaran"].isin(sent).astype(int)
    trial["lanjut"] = trial["id_siswa"].isin(e.loc[e["jenis"] == "REGULER", "id_siswa"]).astype(int)
    return trial.reset_index(drop=True)


def make_models(categorical, features, balanced=True):
    numeric = [f for f in features if f not in categorical]
    weight = "balanced" if balanced else None
    estimators = {
        "Logistic Regression": LogisticRegression(class_weight=weight, max_iter=1000),
        "Random Forest": RandomForestClassifier(
            n_estimators=200, max_depth=8, min_samples_leaf=20, class_weight=weight,
            random_state=SEED, n_jobs=1),
    }
    return {name: make_pipeline(ColumnTransformer([
        ("kategori", OneHotEncoder(handle_unknown="ignore"), categorical),
        ("angka", make_pipeline(SimpleImputer(strategy="median"), StandardScaler()), numeric),
    ]), estimator) for name, estimator in estimators.items()}


def score(y, predicted, probability=None):
    tn, fp, fn, tp = confusion_matrix(y, predicted, labels=[0, 1]).ravel()
    out = {"f1": f1_score(y, predicted, zero_division=0), "recall": recall_score(y, predicted, zero_division=0),
           "precision": precision_score(y, predicted, zero_division=0),
           "tp": int(tp), "fp": int(fp), "fn": int(fn), "tn": int(tn)}
    if probability is not None:
        out["roc_auc"] = roc_auc_score(y, probability)
    return out


def time_split(df, valid_start, test_start):
    day = df["waktu_mulai"].dt.strftime("%Y-%m-%d")
    return df[day < valid_start], df[(day >= valid_start) & (day < test_start)], df[day >= test_start]


def evaluate(df, task, balanced=True):
    """Latih pada `latih`, nilai di validasi; latih ulang pada latih+validasi, nilai di uji."""
    categorical, features, target, valid_start, test_start = TASKS[task]
    train, valid, test = time_split(df, valid_start, test_start)
    rows, fitted = [], {}
    for split, fit_on, check in [("validasi", train, valid), ("uji", pd.concat([train, valid]), test)]:
        for name, model in make_models(categorical, features, balanced).items():
            model.fit(fit_on[features], fit_on[target])
            rows.append({"model": name, "data": split, **score(
                check[target], model.predict(check[features]), model.predict_proba(check[features])[:, 1])})
            if split == "uji":
                fitted[name] = model
        rows.append({"model": "Pembanding: tebak semua positif", "data": split,
                     **score(check[target], [1] * len(check))})
    sizes = {n: {"baris": len(d), "positif": round(float(d[target].mean()), 3),
                 "dari": str(d["waktu_mulai"].min().date()), "sampai": str(d["waktu_mulai"].max().date())}
             for n, d in [("latih", train), ("validasi", valid), ("uji", test)]}
    result = pd.DataFrame(rows).set_index(["data", "model"])
    chosen = result.loc["validasi"].drop("Pembanding: tebak semua positif")["f1"].idxmax()
    return result, sizes, chosen, fitted


def train_all(t=None):
    t = finalize(load(PROCESSED)) if t is None else t
    base = build_features(t)
    data = {"no_show": base, "trial": trial_features(t, base)}
    MODELS.mkdir(exist_ok=True)
    report = {"catatan": "DATA DUMMY", "sklearn": sklearn.__version__}
    output = {}
    for task, df in data.items():
        result, sizes, chosen, fitted = evaluate(df, task)
        joblib.dump({"model": fitted[chosen], "nama": chosen, "fitur": TASKS[task][1],
                     "sklearn": sklearn.__version__, "catatan": "DATA DUMMY"},
                    MODELS / f"{task}_model.pkl", compress=3)
        report[task] = {"model_terpilih": chosen, "split": sizes,
                        "metrik": json.loads(result.reset_index().round(4).to_json(orient="records"))}
        output[task] = (result, sizes, chosen, fitted, df)
    (MODELS / "metrics.json").write_text(json.dumps(report, indent=2), encoding="utf-8")
    return output


def main():
    for task, (result, sizes, chosen, *_) in train_all().items():
        print(f"\n== {task} ==", pd.DataFrame(sizes).T.to_string(),
              result[["f1", "recall", "precision", "roc_auc"]].round(3).to_string(),
              f"Terpilih: {chosen}", sep="\n")


if __name__ == "__main__":
    main()

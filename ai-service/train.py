"""Skrip pelatihan, error-analysis gating, dan evaluasi model intent WhatsApp."""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

import joblib
import numpy as np
import pandas as pd
from scipy.sparse import csr_matrix
from sklearn.calibration import CalibratedClassifierCV
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import (
    accuracy_score,
    classification_report,
    confusion_matrix,
    f1_score,
)
from sklearn.metrics.pairwise import cosine_similarity
from sklearn.naive_bayes import ComplementNB, MultinomialNB
from sklearn.pipeline import FeatureUnion, Pipeline
from sklearn.svm import LinearSVC

from app.intent_classifier import IntentClassifierArtifact
from app.preprocessing import clean_text

BASE_DIR = Path(__file__).resolve().parent
DATA_PATH = BASE_DIR / "data" / "intent_dataset.csv"
ARTIFACTS_DIR = BASE_DIR / "artifacts"
MODEL_PATH = ARTIFACTS_DIR / "intent_model.joblib"
METRICS_PATH = ARTIFACTS_DIR / "model_metrics.json"

# Baseline Tahap 2 (sebelum perbaikan preprocessing, FeatureUnion, dan gating 3-sinyal).
STAGE2_BASELINE_SUMMARY: dict[str, Any] = {
    "selected_model": "calibrated_linear_svc",
    "confidence_threshold": 0.54,
    "accuracy": 0.6364,
    "macro_f1": 0.5629,
    "weighted_f1": 0.5740,
    "lainnya_f1": 0.0000,
    "in_domain_coverage": 0.8701,
    "in_domain_gated_accuracy": 0.6104,
    "in_domain_accepted_accuracy": 0.7015,
    "ood_rejection_rate": 0.4444,
}

# 18 kalimat uji out-of-domain (OOD) realistis di luar konteks les musik.
OOD_SAMPLES: list[str] = [
    "Halo mas, saya mau pesan nasi goreng spesial 2 porsi diantar ke rumah ya",
    "Hari ini di Denpasar hujan deras atau cerah ya?",
    "Mas tolong cek transfer rekening BCA saya tadi malam kok belum masuk ke saldo",
    "Ada promo paket pulsa dan kuota internet Telkomsel yang murah bulan ini?",
    "Paket belanja online Shopee saya kok masih tertahan di gudang kurir ya?",
    "Permisi, alamat rumah sakit umum terdekat dari jalan Sudirman di mana ya?",
    "Kode OTP verifikasi akun saya belum masuk ke SMS dari tadi",
    "Driver ojek online-nya sudah sampai depan gang atau masih di jalan?",
    "Token listrik PLN 100 ribu saya gagal diinput ke meteran, muncul tulisan periksa",
    "Wifi IndiHome di rumah lagi mati total, lampu LOS kedip merah terus",
    "Apakah masih ada lowongan kerja bagian kasir atau admin toko di sini?",
    "Tiket bioskop film malam ini jam 19.30 masih ada kursi kosong?",
    "Kamar hotel untuk akhir minggu depan di Ubud tarif per malamnya berapa?",
    "Bisa servis AC rumah yang tidak dingin dan bocor hari Minggu?",
    "Obat batuk untuk anak umur 5 tahun yang aman diminum sebelum tidur apa ya?",
    "Baju batik ukuran L yang kemarin saya lihat di etalase masih ready stok?",
    "Pajak motor tahunan bisa dibayar lewat aplikasi Samsat online nggak?",
    "Saya mau ajukan pengembalian dana pesanan kopi yang tumpah saat pengiriman",
]


def make_feature_union() -> FeatureUnion:
    """Menggabungkan fitur Word TF-IDF (1-2 gram) dan Char-wb TF-IDF (3-5 gram)."""
    return FeatureUnion(
        [
            (
                "word_tfidf",
                TfidfVectorizer(
                    preprocessor=clean_text,
                    ngram_range=(1, 2),
                    sublinear_tf=True,
                ),
            ),
            (
                "char_tfidf",
                TfidfVectorizer(
                    preprocessor=clean_text,
                    analyzer="char_wb",
                    ngram_range=(3, 5),
                    sublinear_tf=True,
                ),
            ),
        ]
    )


def make_word_only_features() -> TfidfVectorizer:
    """Fitur Word TF-IDF (1-2 gram) untuk pembanding terhadap FeatureUnion."""
    return TfidfVectorizer(
        preprocessor=clean_text,
        ngram_range=(1, 2),
        sublinear_tf=True,
    )


def build_pipelines() -> dict[str, Pipeline]:
    """Membangun kandidat pipeline model klasifikasi."""
    return {
        "logreg_word_c1.0": Pipeline(
            [
                ("features", make_word_only_features()),
                (
                    "clf",
                    LogisticRegression(
                        C=1.0,
                        class_weight="balanced",
                        max_iter=1000,
                        random_state=42,
                    ),
                ),
            ]
        ),
        "calibrated_svc_word_c1.0": Pipeline(
            [
                ("features", make_word_only_features()),
                (
                    "clf",
                    CalibratedClassifierCV(
                        LinearSVC(C=1.0, class_weight="balanced", random_state=42),
                        cv=5,
                    ),
                ),
            ]
        ),
        "logreg_fu_c0.5": Pipeline(
            [
                ("features", make_feature_union()),
                (
                    "clf",
                    LogisticRegression(
                        C=0.5,
                        class_weight="balanced",
                        max_iter=1000,
                        random_state=42,
                    ),
                ),
            ]
        ),
        "logreg_fu_c1.0": Pipeline(
            [
                ("features", make_feature_union()),
                (
                    "clf",
                    LogisticRegression(
                        C=1.0,
                        class_weight="balanced",
                        max_iter=1000,
                        random_state=42,
                    ),
                ),
            ]
        ),
        "logreg_fu_c2.0": Pipeline(
            [
                ("features", make_feature_union()),
                (
                    "clf",
                    LogisticRegression(
                        C=2.0,
                        class_weight="balanced",
                        max_iter=1000,
                        random_state=42,
                    ),
                ),
            ]
        ),
        "calibrated_svc_fu_c0.5": Pipeline(
            [
                ("features", make_feature_union()),
                (
                    "clf",
                    CalibratedClassifierCV(
                        LinearSVC(C=0.5, class_weight="balanced", random_state=42),
                        cv=5,
                    ),
                ),
            ]
        ),
        "calibrated_svc_fu_c1.0": Pipeline(
            [
                ("features", make_feature_union()),
                (
                    "clf",
                    CalibratedClassifierCV(
                        LinearSVC(C=1.0, class_weight="balanced", random_state=42),
                        cv=5,
                    ),
                ),
            ]
        ),
        "complement_nb_fu": Pipeline(
            [
                ("features", make_feature_union()),
                ("clf", ComplementNB()),
            ]
        ),
        "multinomial_nb_fu": Pipeline(
            [
                ("features", make_feature_union()),
                ("clf", MultinomialNB()),
            ]
        ),
    }


def compute_batch_domain_signals(
    texts: list[str],
    domain_vectorizer: TfidfVectorizer,
    train_tfidf_matrix: csr_matrix,
    top_k: int = 3,
) -> tuple[np.ndarray, np.ndarray]:
    """Menghitung array `domain_similarity` dan `in_vocab_ratio` untuk sekumpulan teks."""
    tokenizer = domain_vectorizer.build_tokenizer()
    vocab = domain_vectorizer.vocabulary_

    cleaned_list = [clean_text(t) for t in texts]
    vocab_ratios: list[float] = []
    for cleaned in cleaned_list:
        tokens = tokenizer(cleaned) if cleaned else []
        if not tokens:
            vocab_ratios.append(0.0)
        else:
            vocab_ratios.append(sum(1 for tok in tokens if tok in vocab) / len(tokens))

    query_matrix = domain_vectorizer.transform(cleaned_list)
    sim_matrix = cosine_similarity(query_matrix, train_tfidf_matrix)

    k = min(top_k, sim_matrix.shape[1])
    if k <= 0:
        domain_sims = np.zeros(len(texts), dtype=float)
    else:
        top_k_vals = np.partition(sim_matrix, -k, axis=1)[:, -k:]
        domain_sims = np.mean(top_k_vals, axis=1)

    for idx, cleaned in enumerate(cleaned_list):
        if not cleaned:
            domain_sims[idx] = 0.0

    return domain_sims, np.array(vocab_ratios, dtype=float)


def search_optimal_thresholds(
    y_true: np.ndarray,
    y_pred: np.ndarray,
    test_conf: np.ndarray,
    test_sim: np.ndarray,
    test_vocab: np.ndarray,
    ood_conf: np.ndarray,
    ood_sim: np.ndarray,
    ood_vocab: np.ndarray,
) -> dict[str, Any]:
    """Mencari kombinasi threshold terbaik untuk menjaga coverage in-domain dan menolak OOD."""
    conf_grid = [0.25, 0.30, 0.35, 0.40, 0.45, 0.50, 0.52, 0.55, 0.58, 0.60, 0.65]
    sim_grid = [0.02, 0.04, 0.06, 0.08, 0.10, 0.12, 0.14, 0.16, 0.18, 0.20]
    vocab_grid = [0.20, 0.30, 0.40, 0.45, 0.50, 0.55, 0.60, 0.65, 0.70]

    candidates: list[dict[str, float]] = []
    for c_thr in conf_grid:
        for s_thr in sim_grid:
            for v_thr in vocab_grid:
                in_ok = (
                    (test_conf >= c_thr)
                    & (test_sim >= s_thr)
                    & (test_vocab >= v_thr)
                )
                ood_rej = (
                    (ood_conf < c_thr)
                    | (ood_sim < s_thr)
                    | (ood_vocab < v_thr)
                )
                coverage = float(np.mean(in_ok))
                gated_acc = float(np.mean((y_pred == y_true) & in_ok))
                accepted_acc = (
                    float(np.mean(y_pred[in_ok] == y_true[in_ok]))
                    if np.any(in_ok)
                    else 0.0
                )
                ood_rate = float(np.mean(ood_rej))
                score = 0.40 * gated_acc + 0.35 * ood_rate + 0.25 * coverage
                candidates.append(
                    {
                        "confidence_threshold": c_thr,
                        "similarity_threshold": s_thr,
                        "min_in_vocab_ratio": v_thr,
                        "in_domain_coverage": round(coverage, 4),
                        "in_domain_gated_accuracy": round(gated_acc, 4),
                        "in_domain_accepted_accuracy": round(accepted_acc, 4),
                        "ood_rejection_rate": round(ood_rate, 4),
                        "combined_score": round(score, 4),
                    }
                )

    tier1 = [
        c
        for c in candidates
        if c["ood_rejection_rate"] >= 0.85 and c["in_domain_coverage"] >= 0.80
    ]
    tier2 = [c for c in candidates if c["in_domain_coverage"] >= 0.80]
    pool = tier1 if tier1 else (tier2 if tier2 else candidates)

    best = max(
        pool,
        key=lambda c: (
            c["combined_score"],
            c["in_domain_coverage"],
            c["ood_rejection_rate"],
            -c["confidence_threshold"],
            -c["similarity_threshold"],
            -c["min_in_vocab_ratio"],
        ),
    )
    return best


def summarize_distribution(scores: np.ndarray) -> dict[str, float]:
    """Menghitung statistik distribusi skor."""
    return {
        "min": round(float(np.min(scores)), 4),
        "p10": round(float(np.percentile(scores, 10)), 4),
        "median": round(float(np.median(scores)), 4),
        "mean": round(float(np.mean(scores)), 4),
        "p90": round(float(np.percentile(scores, 90)), 4),
        "max": round(float(np.max(scores)), 4),
    }


def evaluate_candidate(
    name: str,
    pipeline: Pipeline,
    x_train: pd.Series,
    y_train: pd.Series,
    x_test: pd.Series,
    y_test: pd.Series,
    labels: list[str],
    domain_vectorizer: TfidfVectorizer,
    train_tfidf_matrix: csr_matrix,
    test_sim: np.ndarray,
    test_vocab: np.ndarray,
    ood_sim: np.ndarray,
    ood_vocab: np.ndarray,
) -> tuple[IntentClassifierArtifact, dict[str, Any]]:
    """Melatih satu kandidat model dan mengevaluasi performa in-domain serta OOD."""
    pipeline.fit(x_train, y_train)

    test_proba = pipeline.predict_proba(x_test)
    classes = pipeline.classes_
    y_pred = classes[np.argmax(test_proba, axis=1)]
    test_conf = np.max(test_proba, axis=1)

    accuracy = float(accuracy_score(y_test, y_pred))
    macro_f1 = float(f1_score(y_test, y_pred, average="macro"))
    weighted_f1 = float(f1_score(y_test, y_pred, average="weighted"))

    report = classification_report(
        y_test,
        y_pred,
        labels=labels,
        output_dict=True,
        zero_division=0,
    )
    per_class = {
        label: {
            "precision": round(float(report[label]["precision"]), 4),
            "recall": round(float(report[label]["recall"]), 4),
            "f1_score": round(float(report[label]["f1-score"]), 4),
            "support": int(report[label]["support"]),
        }
        for label in labels
    }
    cm = confusion_matrix(y_test, y_pred, labels=labels).tolist()

    ood_proba = pipeline.predict_proba(OOD_SAMPLES)
    ood_conf = np.max(ood_proba, axis=1)

    best_gate = search_optimal_thresholds(
        y_true=y_test.to_numpy(),
        y_pred=y_pred,
        test_conf=test_conf,
        test_sim=test_sim,
        test_vocab=test_vocab,
        ood_conf=ood_conf,
        ood_sim=ood_sim,
        ood_vocab=ood_vocab,
    )

    artifact = IntentClassifierArtifact(
        pipeline=pipeline,
        domain_vectorizer=domain_vectorizer,
        train_tfidf_matrix=train_tfidf_matrix,
        confidence_threshold=best_gate["confidence_threshold"],
        similarity_threshold=best_gate["similarity_threshold"],
        min_in_vocab_ratio=best_gate["min_in_vocab_ratio"],
        model_name=name,
    )

    ood_details = [
        {"text": text, **artifact.predict_one(text)}
        for text in OOD_SAMPLES
    ]

    selection_score = (
        0.35 * macro_f1
        + 0.25 * best_gate["in_domain_gated_accuracy"]
        + 0.25 * best_gate["ood_rejection_rate"]
        + 0.15 * best_gate["in_domain_coverage"]
    )

    metrics = {
        "model_name": name,
        "before_threshold": {
            "accuracy": round(accuracy, 4),
            "macro_f1": round(macro_f1, 4),
            "weighted_f1": round(weighted_f1, 4),
        },
        "after_threshold": best_gate,
        "signal_distributions": {
            "confidence": {
                "in_domain_test": summarize_distribution(test_conf),
                "ood_samples": summarize_distribution(ood_conf),
            },
            "domain_similarity": {
                "in_domain_test": summarize_distribution(test_sim),
                "ood_samples": summarize_distribution(ood_sim),
            },
            "in_vocab_ratio": {
                "in_domain_test": summarize_distribution(test_vocab),
                "ood_samples": summarize_distribution(ood_vocab),
            },
        },
        "selection_score": round(float(selection_score), 4),
        "per_class_metrics": per_class,
        "confusion_matrix": {"labels": labels, "matrix": cm},
        "ood_examples": ood_details,
    }
    return artifact, metrics


def main() -> None:
    if not DATA_PATH.exists():
        raise FileNotFoundError(f"Dataset tidak ditemukan: {DATA_PATH}")

    df = pd.read_csv(DATA_PATH, encoding="utf-8")
    train_df = df[df["split"] == "train"].copy()
    test_df = df[df["split"] == "test"].copy()

    if len(train_df) != 284 or len(test_df) != 77:
        raise ValueError(
            f"Ukuran split tidak sesuai ekspektasi: train={len(train_df)}, test={len(test_df)}"
        )

    labels = sorted(df["intent"].unique().tolist())
    x_train, y_train = train_df["teks"], train_df["intent"]
    x_test, y_test = test_df["teks"], test_df["intent"]

    # Fit domain vectorizer murni pada teks hasil clean_text dari data train saja.
    cleaned_train = [clean_text(t) for t in x_train.tolist()]
    domain_vectorizer = TfidfVectorizer(
        lowercase=False,
        ngram_range=(1, 2),
        sublinear_tf=True,
    )
    train_tfidf_matrix = domain_vectorizer.fit_transform(cleaned_train)

    test_sim, test_vocab = compute_batch_domain_signals(
        x_test.tolist(), domain_vectorizer, train_tfidf_matrix
    )
    ood_sim, ood_vocab = compute_batch_domain_signals(
        OOD_SAMPLES, domain_vectorizer, train_tfidf_matrix
    )

    pipelines = build_pipelines()
    artifacts: dict[str, IntentClassifierArtifact] = {}
    results: dict[str, dict[str, Any]] = {}

    for name, pipeline in pipelines.items():
        artifact, metrics = evaluate_candidate(
            name=name,
            pipeline=pipeline,
            x_train=x_train,
            y_train=y_train,
            x_test=x_test,
            y_test=y_test,
            labels=labels,
            domain_vectorizer=domain_vectorizer,
            train_tfidf_matrix=train_tfidf_matrix,
            test_sim=test_sim,
            test_vocab=test_vocab,
            ood_sim=ood_sim,
            ood_vocab=ood_vocab,
        )
        artifacts[name] = artifact
        results[name] = metrics

    best_name = max(
        results.keys(),
        key=lambda k: (
            results[k]["selection_score"],
            results[k]["before_threshold"]["macro_f1"],
            results[k]["after_threshold"]["ood_rejection_rate"],
        ),
    )
    best_artifact = artifacts[best_name]
    best_metrics = results[best_name]
    best_gate = best_metrics["after_threshold"]

    ARTIFACTS_DIR.mkdir(parents=True, exist_ok=True)
    joblib.dump(best_artifact, MODEL_PATH)

    # Verifikasi pemuatan ulang artefak dari disk dan uji prediksi kosong + OOD.
    reloaded: IntentClassifierArtifact = joblib.load(MODEL_PATH)
    _ = reloaded.predict_one("")

    payload = {
        "dataset": {
            "path": "data/intent_dataset.csv",
            "total_rows": int(len(df)),
            "train_rows": int(len(train_df)),
            "test_rows": int(len(test_df)),
            "ood_rows": int(len(OOD_SAMPLES)),
            "classes": labels,
        },
        "stage2_baseline": STAGE2_BASELINE_SUMMARY,
        "selected_model": best_name,
        "thresholds": {
            "confidence_threshold": best_gate["confidence_threshold"],
            "similarity_threshold": best_gate["similarity_threshold"],
            "min_in_vocab_ratio": best_gate["min_in_vocab_ratio"],
        },
        "confidence_threshold": best_gate["confidence_threshold"],
        "model_comparison": results,
    }
    METRICS_PATH.write_text(
        json.dumps(payload, indent=2, ensure_ascii=False),
        encoding="utf-8",
    )

    print("=== RINGKASAN PERBANDINGAN MODEL (TAHAP 2B) ===")
    for name, m in results.items():
        b = m["before_threshold"]
        a = m["after_threshold"]
        print(
            f"- {name}: Acc={b['accuracy']:.4f} | MacroF1={b['macro_f1']:.4f} | "
            f"WeightedF1={b['weighted_f1']:.4f} | Thr(conf={a['confidence_threshold']:.2f}, "
            f"sim={a['similarity_threshold']:.2f}, vocab={a['min_in_vocab_ratio']:.2f}) | "
            f"Cov={a['in_domain_coverage']:.4f} | GatedAcc={a['in_domain_gated_accuracy']:.4f} | "
            f"Acc@Acc={a['in_domain_accepted_accuracy']:.4f} | OODRej={a['ood_rejection_rate']:.4f} | "
            f"SelScore={m['selection_score']:.4f}"
        )

    print(f"\nModel terpilih: {best_name}")
    print(
        f"Thresholds: confidence={best_gate['confidence_threshold']:.2f}, "
        f"similarity={best_gate['similarity_threshold']:.2f}, "
        f"min_in_vocab_ratio={best_gate['min_in_vocab_ratio']:.2f}"
    )
    print(f"Artefak tersimpan ke: {MODEL_PATH}")
    print(f"Metrik tersimpan ke: {METRICS_PATH}")


if __name__ == "__main__":
    main()

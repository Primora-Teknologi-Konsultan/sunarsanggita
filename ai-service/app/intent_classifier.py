"""Wrapper artefak model klasifikasi intent beserta deteksi out-of-domain (OOD)."""

from __future__ import annotations

from dataclasses import dataclass
from typing import Any

import numpy as np
from scipy.sparse import csr_matrix
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity
from sklearn.pipeline import Pipeline

from app.preprocessing import clean_text


@dataclass
class IntentClassifierArtifact:
    """Bundel model klasifikasi intent dengan pengecekan kesamaan domain dan kosakata."""

    pipeline: Pipeline
    domain_vectorizer: TfidfVectorizer
    train_tfidf_matrix: csr_matrix
    confidence_threshold: float
    similarity_threshold: float
    min_in_vocab_ratio: float
    model_name: str = "intent_classifier"
    top_k_similarity: int = 3
    manual_review_margin: float = 0.05

    def compute_domain_signals(self, text: str) -> tuple[str, float, float]:
        """Menghitung `cleaned_text`, rata-rata top-k cosine similarity, dan rasio kosakata."""
        cleaned = clean_text(text)
        if not cleaned:
            return "", 0.0, 0.0

        tokenizer = self.domain_vectorizer.build_tokenizer()
        tokens = tokenizer(cleaned)
        if not tokens:
            return cleaned, 0.0, 0.0

        vocab = self.domain_vectorizer.vocabulary_
        in_vocab_count = sum(1 for token in tokens if token in vocab)
        in_vocab_ratio = float(in_vocab_count / len(tokens))

        query_vec = self.domain_vectorizer.transform([cleaned])
        if query_vec.nnz == 0:
            return cleaned, 0.0, in_vocab_ratio

        sims = cosine_similarity(query_vec, self.train_tfidf_matrix).ravel()
        k = min(self.top_k_similarity, len(sims))
        if k <= 0:
            domain_similarity = 0.0
        else:
            top_k = np.partition(sims, -k)[-k:]
            domain_similarity = float(np.mean(top_k))

        return cleaned, domain_similarity, in_vocab_ratio

    def predict_one(self, text: str) -> dict[str, Any]:
        """Memprediksi intent satu pesan WhatsApp beserta sinyal OOD dan manual review."""
        cleaned, domain_similarity, in_vocab_ratio = self.compute_domain_signals(text)
        classes = [str(c) for c in self.pipeline.classes_]

        if not cleaned or not classes:
            return {
                "intent": "out_of_domain",
                "predicted_label_raw": None,
                "confidence": 0.0,
                "domain_similarity": 0.0,
                "in_vocab_ratio": 0.0,
                "is_out_of_domain": True,
                "needs_manual_review": True,
                "ood_reasons": ["empty_cleaned_text"],
                "probabilities": {label: 0.0 for label in classes},
            }

        probs = self.pipeline.predict_proba([text])[0]
        best_idx = int(np.argmax(probs))
        raw_label = classes[best_idx]
        confidence = float(probs[best_idx])

        ood_reasons: list[str] = []
        if confidence < self.confidence_threshold:
            ood_reasons.append("low_confidence")
        if domain_similarity < self.similarity_threshold:
            ood_reasons.append("low_domain_similarity")
        if in_vocab_ratio < self.min_in_vocab_ratio:
            ood_reasons.append("low_in_vocab_ratio")

        is_ood = len(ood_reasons) > 0
        final_intent = "out_of_domain" if is_ood else raw_label
        needs_manual_review = (
            is_ood
            or final_intent == "lainnya"
            or confidence < min(1.0, self.confidence_threshold + self.manual_review_margin)
        )

        return {
            "intent": final_intent,
            "predicted_label_raw": raw_label,
            "confidence": round(confidence, 4),
            "domain_similarity": round(domain_similarity, 4),
            "in_vocab_ratio": round(in_vocab_ratio, 4),
            "is_out_of_domain": is_ood,
            "needs_manual_review": needs_manual_review,
            "ood_reasons": ood_reasons,
            "probabilities": {
                label: round(float(score), 4) for label, score in zip(classes, probs)
            },
        }

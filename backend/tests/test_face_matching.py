"""Unit tests for face matching (embedding distance and threshold logic)."""
import numpy as np
import pytest
from app.services.face_service import (
    embedding_to_string,
    string_to_embedding,
    face_distance,
    match_embedding,
)


def test_embedding_roundtrip():
    emb = np.random.randn(128).astype(np.float64)
    s = embedding_to_string(emb)
    back = string_to_embedding(s)
    assert np.allclose(emb, back)


def test_face_distance_same_is_zero():
    emb = np.random.randn(128).astype(np.float64)
    assert face_distance(emb, emb) == pytest.approx(0.0)


def test_face_distance_symmetric():
    a = np.random.randn(128).astype(np.float64)
    b = np.random.randn(128).astype(np.float64)
    assert face_distance(a, b) == face_distance(b, a)


def test_match_embedding_empty_returns_none():
    probe = np.random.randn(128).astype(np.float64)
    assert match_embedding(probe, [], 0.6) is None


def test_match_embedding_exact_match():
    emb = np.random.randn(128).astype(np.float64)
    stored = [("S001", emb)]
    result = match_embedding(emb, stored, 0.6)
    assert result is not None
    sid, conf = result
    assert sid == "S001"
    assert conf >= 0.99


def test_match_embedding_above_threshold_returns_none():
    probe = np.random.randn(128).astype(np.float64)
    other = np.random.randn(128).astype(np.float64)  # unrelated
    stored = [("S001", other)]
    # With strict threshold, random vectors are usually far apart
    result = match_embedding(probe, stored, 0.1)
    assert result is None


def test_match_embedding_best_match_wins():
    probe = np.random.randn(128).astype(np.float64)
    close = probe + 0.01 * np.random.randn(128)
    far = np.random.randn(128).astype(np.float64)
    stored = [("far", far), ("close", close)]
    result = match_embedding(probe, stored, 0.6)
    assert result is not None
    assert result[0] == "close"

"""Tests for API routes."""

from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)


def test_index():
    resp = client.get("/")
    assert resp.status_code == 200
    assert "Self-Purifying" in resp.text


def test_get_state():
    # Reset first to have a clean state
    client.post("/api/reset")
    resp = client.get("/api/state")
    assert resp.status_code == 200
    data = resp.json()
    assert "tick" in data
    assert "resource_grid" in data
    assert "decomposers" in data


def test_step():
    client.post("/api/reset")
    resp = client.post("/api/step")
    assert resp.status_code == 200
    data = resp.json()
    assert data["tick"] == 1


def test_reset():
    resp = client.post("/api/reset", json={"grid_size": 15, "initial_decomposers": 10})
    assert resp.status_code == 200
    data = resp.json()
    assert data["tick"] == 0
    assert data["grid_size"] == 15


def test_update_params():
    resp = client.post("/api/params", json={"grid_size": 20, "resource_bound": 50})
    assert resp.status_code == 200
    data = resp.json()
    assert data["params"]["grid_size"] == 20

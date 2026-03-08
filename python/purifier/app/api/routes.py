"""API routes for the simulation."""

from __future__ import annotations

from fastapi import APIRouter

from app.simulation.models import SimulationParams
from app.simulation.state import get_engine, reset_engine

router = APIRouter(prefix="/api")


@router.get("/state")
def get_state() -> dict:
    """Return the current simulation state."""
    return get_engine().get_state()


@router.post("/step")
def step() -> dict:
    """Advance the simulation by one tick."""
    engine = get_engine()
    engine.step()
    return engine.get_state()


@router.post("/reset")
def reset(params: SimulationParams | None = None) -> dict:
    """Reset the simulation, optionally with new parameters."""
    engine = reset_engine(params)
    return engine.get_state()


@router.post("/params")
def update_params(params: SimulationParams) -> dict:
    """Update simulation parameters (takes effect on next step or reset)."""
    engine = get_engine()
    engine.params = params
    return {"status": "ok", "params": params.model_dump()}

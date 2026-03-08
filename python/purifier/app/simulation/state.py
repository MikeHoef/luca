"""Global simulation state singleton."""

from __future__ import annotations

from app.simulation.engine import Engine
from app.simulation.models import SimulationParams

_engine: Engine | None = None


def get_engine() -> Engine:
    global _engine
    if _engine is None:
        _engine = Engine(SimulationParams())
    return _engine


def reset_engine(params: SimulationParams | None = None) -> Engine:
    global _engine
    if params is None:
        params = SimulationParams()
    _engine = Engine(params)
    return _engine

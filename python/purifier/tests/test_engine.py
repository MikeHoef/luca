"""Tests for simulation engine."""

from app.simulation.engine import Engine
from app.simulation.models import SimulationParams


def test_engine_init():
    params = SimulationParams(grid_size=10, initial_decomposers=5)
    engine = Engine(params)
    assert engine.tick == 0
    assert len(engine.resource_grid) == 10
    assert len(engine.decomposers) == 5


def test_engine_step():
    params = SimulationParams(grid_size=10, initial_decomposers=5)
    engine = Engine(params)
    engine.step()
    assert engine.tick == 1


def test_engine_reset():
    params = SimulationParams(grid_size=10, initial_decomposers=5)
    engine = Engine(params)
    engine.step()
    engine.step()
    engine.reset()
    assert engine.tick == 0


def test_engine_get_state():
    params = SimulationParams(grid_size=10, initial_decomposers=3)
    engine = Engine(params)
    s = engine.get_state()
    assert s["tick"] == 0
    assert s["grid_size"] == 10
    assert len(s["decomposers"]) == 3
    assert len(s["resource_grid"]) == 10

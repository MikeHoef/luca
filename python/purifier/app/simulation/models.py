"""Data models for the Self-Purifying Model of Life simulation."""

from __future__ import annotations

from pydantic import BaseModel, Field


class SimulationParams(BaseModel):
    """Configurable parameters for the simulation."""

    grid_size: int = Field(default=40, ge=5, le=200)
    resource_bound: int = Field(default=100, ge=1, le=10000)
    initial_decomposers: int = Field(default=60, ge=0, le=5000)
    resource_regen_amount: int = Field(default=5, ge=0)
    resource_regen_sites_per_step: int = Field(default=10, ge=0)
    resource_cap: int = Field(default=100, ge=1, le=10000)
    movement_cost: float = Field(default=1.0, ge=0.0, le=100.0)
    initial_size: int = Field(default=0, ge=0, le=10000)
    decomposer_display_size: float = Field(default=0.7, ge=0.1, le=2.0)
    decomposer_brightness_scale: float = Field(default=1.0, ge=0.1, le=10.0)


class Decomposer:
    """A decomposer entity on the grid."""

    _next_id: int = 0

    def __init__(self, row: int, col: int, traits: set[int], size: int = 0):
        Decomposer._next_id += 1
        self.id: int = Decomposer._next_id
        self.row: int = row
        self.col: int = col
        self.traits: set[int] = set(traits)
        self.size: int = size

    def to_dict(self) -> dict:
        return {
            "id": self.id,
            "row": self.row,
            "col": self.col,
            "traits": sorted(self.traits),
            "size": self.size,
        }

    @classmethod
    def reset_ids(cls) -> None:
        cls._next_id = 0

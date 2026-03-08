"""Simulation engine — orchestrates one full time step."""

from __future__ import annotations

from app.simulation.models import Decomposer, SimulationParams
from app.simulation.rules import (
    death,
    decompose,
    fuse,
    move_decomposers,
    regenerate,
)


class Engine:
    """Runs the Self-Purifying Model of Life simulation."""

    def __init__(self, params: SimulationParams) -> None:
        self.params = params
        self.tick: int = 0
        self.total_fusions: int = 0
        self.resource_grid: list[list[int]] = []
        self.decomposers: list[Decomposer] = []
        self.reset()

    def reset(self) -> None:
        import random

        Decomposer.reset_ids()
        n = self.params.grid_size
        bound = self.params.resource_bound

        # Initialize resource grid with random values
        self.resource_grid = [
            [random.randint(0, bound) for _ in range(n)] for _ in range(n)
        ]

        # Initialize decomposers
        self.decomposers = []
        for _ in range(self.params.initial_decomposers):
            row = random.randint(0, n - 1)
            col = random.randint(0, n - 1)
            trait = random.randint(1, bound)
            self.decomposers.append(Decomposer(row, col, {trait}, size=self.params.initial_size))

        self.tick = 0
        self.total_fusions = 0

    def step(self) -> None:
        """Advance the simulation by one time step."""
        p = self.params

        # 1. Movement
        move_decomposers(self.decomposers, p.grid_size, p.movement_cost)

        # 2. Decomposition (on cells with positive resource)
        decompose(self.decomposers, self.resource_grid)

        # 3. Fusion (on cells with zero resource)
        self.decomposers, fusions = fuse(self.decomposers, self.resource_grid)
        self.total_fusions += fusions

        # 4. Death
        self.decomposers = death(self.decomposers, self.resource_grid, p.resource_bound)

        # 5. Regeneration
        regenerate(
            self.resource_grid,
            p.grid_size,
            p.resource_regen_amount,
            p.resource_regen_sites_per_step,
            p.resource_cap,
        )

        self.tick += 1

    def get_state(self) -> dict:
        """Return the full simulation state as a serializable dict."""
        return {
            "tick": self.tick,
            "total_fusions": self.total_fusions,
            "grid_size": self.params.grid_size,
            "resource_bound": self.params.resource_bound,
            "resource_grid": self.resource_grid,
            "decomposers": [d.to_dict() for d in self.decomposers],
            "params": self.params.model_dump(),
        }

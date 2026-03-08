"""Simulation rules for the Self-Purifying Model of Life."""

from __future__ import annotations

import random
from collections import defaultdict
from math import prod

from app.simulation.models import Decomposer


def move_decomposers(decomposers: list[Decomposer], grid_size: int, movement_cost: float = 1.0) -> None:
    """Move each decomposer one step randomly to a neighboring cell, staying in bounds.
    Each move costs int(len(traits) * movement_cost) size."""
    directions = [(-1, 0), (1, 0), (0, -1), (0, 1), (-1, -1), (-1, 1), (1, -1), (1, 1)]
    for d in decomposers:
        dr, dc = random.choice(directions)
        new_row = d.row + dr
        new_col = d.col + dc
        if 0 <= new_row < grid_size and 0 <= new_col < grid_size:
            d.row = new_row
            d.col = new_col
            cost = int(len(d.traits) * movement_cost)
            d.size = max(d.size - cost, 0)


def valuation(t: int, r: int) -> int:
    """Compute v_t(R): the largest k >= 0 such that t^k divides R."""
    if t <= 1:
        return 0
    k = 0
    while r > 0 and r % t == 0:
        r //= t
        k += 1
    return k


def decompose(decomposers: list[Decomposer], resource_grid: list[list[int]]) -> None:
    """Apply decomposition rule: decomposers on cells with positive resource gain size."""
    cells: dict[tuple[int, int], list[Decomposer]] = defaultdict(list)
    for d in decomposers:
        cells[(d.row, d.col)].append(d)

    for (row, col), group in cells.items():
        r = resource_grid[row][col]
        if r > 0:
            for d in group:
                delta = sum(valuation(t, r) for t in d.traits)
                d.size += delta
            resource_grid[row][col] = 0
        else:
            for d in group:
                d.size = max(d.size - 1, 0)


def fuse(decomposers: list[Decomposer], resource_grid: list[list[int]]) -> tuple[list[Decomposer], int]:
    """Fuse decomposers on zero-resource cells. Returns (updated list, fusion count)."""
    cells: dict[tuple[int, int], list[Decomposer]] = defaultdict(list)
    for d in decomposers:
        cells[(d.row, d.col)].append(d)

    result: list[Decomposer] = []
    fusions = 0
    for (row, col), group in cells.items():
        if len(group) <= 1:
            result.extend(group)
        elif resource_grid[row][col] == 0:
            # Fuse all into one
            union_traits: set[int] = set()
            total_size = 0
            for d in group:
                union_traits |= d.traits
                total_size += d.size
            fused = Decomposer(row, col, union_traits, total_size)
            result.append(fused)
            fusions += 1
        else:
            result.extend(group)
    return result, fusions


def death(
    decomposers: list[Decomposer],
    resource_grid: list[list[int]],
    resource_bound: int,
) -> list[Decomposer]:
    """Remove decomposers with size 0; return product of traits to the resource grid."""
    survivors: list[Decomposer] = []
    for d in decomposers:
        if d.size == 0:
            trait_product = prod(d.traits) if d.traits else 1
            resource_grid[d.row][d.col] = min(
                resource_grid[d.row][d.col] + trait_product, resource_bound
            )
        else:
            survivors.append(d)
    return survivors


def regenerate(
    resource_grid: list[list[int]],
    grid_size: int,
    regen_amount: int,
    regen_sites: int,
    resource_cap: int,
) -> None:
    """Randomly regenerate resources across the grid."""
    for _ in range(regen_sites):
        r = random.randint(0, grid_size - 1)
        c = random.randint(0, grid_size - 1)
        amount = random.randint(0, regen_amount)
        resource_grid[r][c] = min(resource_grid[r][c] + amount, resource_cap)

"""Tests for simulation rules."""

from app.simulation.models import Decomposer
from app.simulation.rules import decompose, death, fuse, valuation


def test_valuation_basic():
    assert valuation(2, 64) == 6
    assert valuation(8, 64) == 2
    assert valuation(3, 60) == 1
    assert valuation(2, 60) == 2
    assert valuation(5, 60) == 1


def test_valuation_edge():
    assert valuation(1, 100) == 0  # t=1 always returns 0
    assert valuation(7, 3) == 0
    assert valuation(2, 0) == 0


def test_decompose_example_from_readme():
    """traits {2, 8}, resource 64 → delta = 6 + 2 = 8."""
    Decomposer.reset_ids()
    d = Decomposer(0, 0, {2, 8}, size=0)
    grid = [[64]]
    decompose([d], grid)
    assert d.size == 8
    assert grid[0][0] == 0


def test_decompose_no_resource():
    Decomposer.reset_ids()
    d = Decomposer(0, 0, {2, 3}, size=5)
    grid = [[0]]
    decompose([d], grid)
    assert d.size == 4  # decreased by 1 on zero-resource cell


def test_fuse():
    Decomposer.reset_ids()
    d1 = Decomposer(0, 0, {2}, size=3)
    d2 = Decomposer(0, 0, {3}, size=5)
    grid = [[0]]
    result, fusions = fuse([d1, d2], grid)
    assert len(result) == 1
    assert result[0].traits == {2, 3}
    assert result[0].size == 8
    assert fusions == 1


def test_fuse_nonzero_resource_no_fusion():
    Decomposer.reset_ids()
    d1 = Decomposer(0, 0, {2}, size=3)
    d2 = Decomposer(0, 0, {3}, size=5)
    grid = [[10]]
    result, fusions = fuse([d1, d2], grid)
    assert len(result) == 2
    assert fusions == 0


def test_death():
    Decomposer.reset_ids()
    d1 = Decomposer(0, 0, {2, 5}, size=0)
    d2 = Decomposer(1, 1, {3}, size=4)
    grid = [[0, 0], [0, 0]]
    survivors = death([d1, d2], grid, 100)
    assert len(survivors) == 1
    assert survivors[0].size == 4
    # Product of {2,5} = 10 added to grid[0][0]
    assert grid[0][0] == 10


def test_death_caps_resource():
    Decomposer.reset_ids()
    d = Decomposer(0, 0, {50, 3}, size=0)
    grid = [[90]]
    survivors = death([d], grid, 100)
    assert len(survivors) == 0
    # 50*3=150, but capped at 100
    assert grid[0][0] == 100

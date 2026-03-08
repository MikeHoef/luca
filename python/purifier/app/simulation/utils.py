"""Utility helpers for the simulation."""

from __future__ import annotations

from math import prod


def trait_product(traits: set[int]) -> int:
    """Return the product of all traits, or 1 if empty."""
    return prod(traits) if traits else 1

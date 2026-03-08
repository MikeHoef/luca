# Gravity Lab — Barnes–Hut Playground

An interactive, high-performance 2D N-body laboratory that showcases the Barnes–Hut approximation. Tune accuracy vs. speed, launch custom bodies, and watch complex orbital structures emerge in real time.

## Highlights

- 📈 **Barnes–Hut algorithm (θ adjustable)** keeps large swarms smooth without sacrificing too much fidelity.
- 🎨 **Cinematic presentation** with a glassmorphism UI, glowing particles, and real-time HUD metrics.
- 🖱️ **Interactive controls** — pause, regenerate, or inject new bodies with custom launch trajectories (hold <kbd>Shift</kbd> and drag).
- ⚙️ **Performance-first** render loop with adaptive time step, capped velocities, and diagnostic insight.

## Quick Start

The project is entirely static; any modern browser will run it locally.

```bash
# from gravity-sim/
python3 -m http.server 9000
```

Then open <http://localhost:9000> and navigate to `index.html`. Alternatively, double-click `index.html` to open it directly (local file access must allow module scripts).

## Controls

| Action | Description |
| --- | --- |
| **Pause / Resume** | Toggle the integrator. Useful for framing a shot or inspecting trajectories. |
| **Reset** | Clears the universe entirely. |
| **Regenerate** | Rebuilds the system using the current body count and mass spread. |
| **θ Slider** | Lower values increase accuracy (more node expansions); higher values favour speed. |
| **Body size** | Scales particle radius for emphasis or to declutter dense clusters. |
| **Glow strength** | Adjusts gradient bloom intensity to highlight motion or conserve contrast. |
| **Canvas Click** | Adds a stationary body at the cursor. |
| **Shift + Drag** | Creates a body and sets its initial velocity vector. |

Heads-up values (FPS, bodies, θ) refresh continuously so you can monitor performance as you tweak parameters.

## Implementation Notes

- Bodies live in a bespoke Barnes–Hut quadtree that recalculates centre-of-mass aggregates every frame.
- Forces include a small softening term to reduce numerical instability at short ranges.
- Velocities are clamped to discourage runaway values that would otherwise destabilise the visualization.
- Visuals rely on layered radial gradients and additive blending to keep the scene readable even with thousands of bodies.
- Real-time styling sliders feed straight into the renderer so you can dial in clarity without restarting the sim.

## Next Ideas

- Introduce presets (e.g., binary stars, spiral galaxies) for quick comparisons.
- Record and replay trajectories for post-analysis.
- Explore WebGPU compute shaders for even larger particle counts.



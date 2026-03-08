/* Self-Purifying Model of Life — frontend */

(() => {
    "use strict";

    // --- DOM refs ---
    const resCanvas = document.getElementById("resource-canvas");
    const decCanvas = document.getElementById("decomposer-canvas");
    const resCtx = resCanvas.getContext("2d");
    const decCtx = decCanvas.getContext("2d");
    const tickDisp = document.getElementById("tick-display");
    const popDisp = document.getElementById("pop-display");
    const fusionsDisp = document.getElementById("fusions-display");
    const tooltip = document.getElementById("tooltip");

    const btnPlay = document.getElementById("btn-play");
    const btnPause = document.getElementById("btn-pause");
    const btnStep = document.getElementById("btn-step");
    const btnReset = document.getElementById("btn-reset");
    const btnApply = document.getElementById("btn-apply-params");

    // --- State ---
    let state = null;
    let running = false;
    let timerId = null;
    let hoverCell = null; // {row, col} of currently hovered cell
    const CANVAS_PX = 520;

    // --- API helpers ---
    async function apiGet(url) {
        const res = await fetch(url);
        return res.json();
    }

    async function apiPost(url, body) {
        const res = await fetch(url, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: body != null ? JSON.stringify(body) : undefined,
        });
        return res.json();
    }

    // --- Read params from UI ---
    function readParams() {
        return {
            grid_size: parseInt(document.getElementById("p-grid-size").value, 10),
            resource_bound: parseInt(document.getElementById("p-resource-bound").value, 10),
            initial_decomposers: parseInt(document.getElementById("p-initial-decomposers").value, 10),
            resource_regen_amount: parseInt(document.getElementById("p-regen-amount").value, 10),
            resource_regen_sites_per_step: parseInt(document.getElementById("p-regen-sites").value, 10),
            resource_cap: parseInt(document.getElementById("p-resource-cap").value, 10),
            movement_cost: parseFloat(document.getElementById("p-movement-cost").value),
            initial_size: parseInt(document.getElementById("p-initial-size").value, 10),
            decomposer_display_size: parseFloat(document.getElementById("p-display-size").value),
            decomposer_brightness_scale: parseFloat(document.getElementById("p-brightness-scale").value),
        };
    }

    function writeParams(p) {
        document.getElementById("p-grid-size").value = p.grid_size;
        document.getElementById("p-resource-bound").value = p.resource_bound;
        document.getElementById("p-initial-decomposers").value = p.initial_decomposers;
        document.getElementById("p-regen-amount").value = p.resource_regen_amount;
        document.getElementById("p-regen-sites").value = p.resource_regen_sites_per_step;
        document.getElementById("p-resource-cap").value = p.resource_cap;
        document.getElementById("p-movement-cost").value = p.movement_cost;
        document.getElementById("p-initial-size").value = p.initial_size;
        document.getElementById("p-display-size").value = p.decomposer_display_size;
        document.getElementById("p-brightness-scale").value = p.decomposer_brightness_scale;
    }

    // --- Drawing ---
    function cellSize() {
        return state ? CANVAS_PX / state.grid_size : 1;
    }

    function drawResourceGrid() {
        if (!state) return;
        const cs = cellSize();
        const n = state.grid_size;
        const bound = state.resource_bound || 1;
        resCanvas.width = CANVAS_PX;
        resCanvas.height = CANVAS_PX;

        for (let r = 0; r < n; r++) {
            for (let c = 0; c < n; c++) {
                const val = state.resource_grid[r][c];
                const brightness = Math.round((val / bound) * 255);
                // white if 0, black if resource_bound → invert: high resource = dark
                const gray = 255 - brightness;
                resCtx.fillStyle = `rgb(${gray},${gray},${gray})`;
                resCtx.fillRect(c * cs, r * cs, cs, cs);
            }
        }
    }

    function drawPolygon(ctx, cx, cy, radius, sides, fillStyle) {
        const n = Math.max(3, sides);
        ctx.beginPath();
        for (let i = 0; i < n; i++) {
            const angle = (2 * Math.PI * i) / n - Math.PI / 2;
            const x = cx + radius * Math.cos(angle);
            const y = cy + radius * Math.sin(angle);
            if (i === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
        }
        ctx.closePath();
        ctx.fillStyle = fillStyle;
        ctx.fill();
    }

    function drawDecomposerGrid() {
        if (!state) return;
        const cs = cellSize();
        const n = state.grid_size;
        const params = state.params;
        const displaySize = params.decomposer_display_size;
        const brightnessScale = params.decomposer_brightness_scale;

        decCanvas.width = CANVAS_PX;
        decCanvas.height = CANVAS_PX;

        // Background
        decCtx.fillStyle = "#111";
        decCtx.fillRect(0, 0, CANVAS_PX, CANVAS_PX);

        // Faint grid lines
        decCtx.strokeStyle = "rgba(255,255,255,0.05)";
        decCtx.lineWidth = 0.5;
        for (let i = 0; i <= n; i++) {
            decCtx.beginPath();
            decCtx.moveTo(i * cs, 0);
            decCtx.lineTo(i * cs, CANVAS_PX);
            decCtx.stroke();
            decCtx.beginPath();
            decCtx.moveTo(0, i * cs);
            decCtx.lineTo(CANVAS_PX, i * cs);
            decCtx.stroke();
        }

        for (const d of state.decomposers) {
            const cx = d.col * cs + cs / 2;
            const cy = d.row * cs + cs / 2;
            const sides = d.traits.length + 1;
            const radius = (cs / 2) * displaySize;

            // Brightness: higher size => brighter (whiter)
            const rawBright = Math.min(d.size * brightnessScale, 255);
            const b = Math.round(rawBright);
            const isHovered = hoverCell && d.row === hoverCell.row && d.col === hoverCell.col;
            const color = isHovered
                ? `rgb(${Math.min(b + 100, 255)}, ${Math.min(b + 180, 255)}, ${Math.min(b + 255, 255)})`
                : `rgb(${b},${b},${b})`;

            drawPolygon(decCtx, cx, cy, radius, sides, color);

            if (isHovered) {
                // Draw highlight ring
                decCtx.strokeStyle = "rgba(100, 200, 255, 0.8)";
                decCtx.lineWidth = 2;
                decCtx.beginPath();
                const rn = Math.max(3, sides);
                for (let i = 0; i < rn; i++) {
                    const angle = (2 * Math.PI * i) / rn - Math.PI / 2;
                    const x = cx + radius * Math.cos(angle);
                    const y = cy + radius * Math.sin(angle);
                    if (i === 0) decCtx.moveTo(x, y);
                    else decCtx.lineTo(x, y);
                }
                decCtx.closePath();
                decCtx.stroke();
            }
        }
    }

    function render() {
        if (!state) return;
        tickDisp.textContent = `Tick: ${state.tick}`;
        popDisp.textContent = `Pop: ${state.decomposers.length}`;
        fusionsDisp.textContent = `Fusions: ${state.total_fusions}`;
        drawResourceGrid();
        drawDecomposerGrid();
    }

    // --- Simulation loop ---
    async function doStep() {
        state = await apiPost("/api/step");
        render();
    }

    function startLoop() {
        if (running) return;
        running = true;
        btnPlay.disabled = true;
        btnPause.disabled = false;
        (async function loop() {
            if (!running) return;
            await doStep();
            timerId = requestAnimationFrame(() => setTimeout(loop, 50));
        })();
    }

    function stopLoop() {
        running = false;
        btnPlay.disabled = false;
        btnPause.disabled = true;
        if (timerId != null) {
            cancelAnimationFrame(timerId);
            timerId = null;
        }
    }

    // --- Event handlers ---
    btnPlay.addEventListener("click", startLoop);
    btnPause.addEventListener("click", stopLoop);
    btnStep.addEventListener("click", async () => {
        stopLoop();
        await doStep();
    });
    btnReset.addEventListener("click", async () => {
        stopLoop();
        state = await apiPost("/api/reset");
        render();
    });
    btnApply.addEventListener("click", async () => {
        stopLoop();
        const params = readParams();
        state = await apiPost("/api/reset", params);
        if (state.params) writeParams(state.params);
        render();
    });
    document.getElementById("btn-apply-live").addEventListener("click", async () => {
        const params = readParams();
        const resp = await apiPost("/api/params", params);
        if (resp.params) writeParams(resp.params);
        // Refresh state to reflect updated params
        state = await apiGet("/api/state");
        render();
    });

    // --- Tooltip on decomposer canvas ---
    decCanvas.addEventListener("mousemove", (e) => {
        if (!state) return;
        const rect = decCanvas.getBoundingClientRect();
        const mx = e.clientX - rect.left;
        const my = e.clientY - rect.top;
        const cs = cellSize();
        const col = Math.floor(mx / cs);
        const row = Math.floor(my / cs);

        const matches = state.decomposers.filter(
            (d) => d.row === row && d.col === col
        );

        const prevHover = hoverCell;
        if (matches.length > 0) {
            hoverCell = { row, col };
            const lines = matches.map(
                (d) =>
                    `ID ${d.id}\nTraits: {${d.traits.join(", ")}}\nSize: ${d.size}\nLocation: (${d.row}, ${d.col})`
            );
            tooltip.textContent = lines.join("\n\n");
            tooltip.classList.remove("hidden");
            tooltip.style.left = e.clientX + 14 + "px";
            tooltip.style.top = e.clientY + 14 + "px";
        } else {
            hoverCell = null;
            tooltip.classList.add("hidden");
        }

        // Redraw decomposer grid if hovered cell changed
        const changed = !prevHover && hoverCell
            || prevHover && !hoverCell
            || (prevHover && hoverCell && (prevHover.row !== hoverCell.row || prevHover.col !== hoverCell.col));
        if (changed) drawDecomposerGrid();
    });

    decCanvas.addEventListener("mouseleave", () => {
        tooltip.classList.add("hidden");
        if (hoverCell) {
            hoverCell = null;
            drawDecomposerGrid();
        }
    });

    // --- Init ---
    (async () => {
        state = await apiGet("/api/state");
        if (state.params) writeParams(state.params);
        render();
    })();
})();

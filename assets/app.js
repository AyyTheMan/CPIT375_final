/* Course Study Site — Unified Dark-Only Interactive Runtime */
(function () {
  const PROGRESS_PREFIX = "course_site_progress::";
  const VISITED_PREFIX = "course_site_visited::";
  const courseSlug = document.body.dataset.courseSlug || "course";
  const chapterId = document.body.dataset.chapterId || "";

  function loadJson(key) {
    try {
      return JSON.parse(localStorage.getItem(key) || "{}");
    } catch {
      return {};
    }
  }

  function saveJson(key, val) {
    try {
      localStorage.setItem(key, JSON.stringify(val));
    } catch {
      /* ignore private-mode storage errors */
    }
  }

  function parseConfig(container, fallback) {
    const el = container.querySelector("script.sim-config");
    if (!el) return fallback;
    try {
      return Object.assign({}, fallback, JSON.parse(el.textContent));
    } catch {
      return fallback;
    }
  }

  /* 1. Topic Tabs + Dedicated Checkpoint Tab + Arrow Keys + Visited Marks */
  function initTopicTabs() {
    const tabbar = document.getElementById("topic-tabbar");
    const panes = Array.from(document.querySelectorAll(".topic-section, .checkpoint"));
    if (!tabbar || !panes.length) return;

    const visitedKey = VISITED_PREFIX + courseSlug + "::" + chapterId;
    const visited = loadJson(visitedKey);
    const prevBtn = document.getElementById("pane-prev");
    const nextBtn = document.getElementById("pane-next");
    const progressText = document.getElementById("tab-progress-text");

    const buttons = panes.map((pane, idx) => {
      const isCheckpoint = pane.classList.contains("checkpoint");
      const h2 = pane.querySelector("h2");
      const rawTitle = pane.dataset.tabLabel || (h2 ? h2.textContent.trim() : "Topic " + (idx + 1));
      const shortLabel = isCheckpoint
        ? "Checkpoint"
        : rawTitle.length > 34
        ? rawTitle.slice(0, 32) + "..."
        : rawTitle;

      const btn = document.createElement("button");
      btn.type = "button";
      btn.role = "tab";
      btn.className = "topic-tab" + (isCheckpoint ? " is-checkpoint" : "");
      btn.dataset.paneIndex = String(idx);

      const check = document.createElement("span");
      check.className = "tab-check";
      check.textContent = isCheckpoint ? "★" : String(idx + 1);

      const label = document.createElement("span");
      label.textContent = shortLabel;

      btn.appendChild(check);
      btn.appendChild(label);
      tabbar.appendChild(btn);
      return { btn, check, isCheckpoint, label: shortLabel, id: pane.id || "pane-" + idx };
    });

    let activeIdx = 0;
    const hashId = window.location.hash ? window.location.hash.slice(1) : "";
    if (hashId) {
      const found = panes.findIndex((p) => p.id === hashId);
      if (found >= 0) activeIdx = found;
    }

    function syncVisitedBadges() {
      buttons.forEach((item, idx) => {
        const isDone = Boolean(visited[item.id]);
        item.btn.classList.toggle("is-visited", isDone);
        item.check.textContent = isDone ? "✓" : item.isCheckpoint ? "★" : String(idx + 1);
      });
    }

    function showPane(idx, scrollTop) {
      activeIdx = Math.max(0, Math.min(panes.length - 1, idx));
      visited[buttons[activeIdx].id] = true;
      saveJson(visitedKey, visited);
      syncVisitedBadges();

      panes.forEach((pane, i) => {
        pane.hidden = i !== activeIdx;
      });
      buttons.forEach((item, i) => {
        const on = i === activeIdx;
        item.btn.classList.toggle("is-active", on);
        item.btn.setAttribute("aria-selected", String(on));
        if (on) item.btn.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "nearest" });
      });

      if (progressText) {
        const visitedCount = Object.keys(visited).length;
        progressText.textContent =
          buttons[activeIdx].label + " (" + (activeIdx + 1) + " of " + panes.length + " | " + visitedCount + " visited)";
      }

      if (prevBtn) {
        prevBtn.disabled = activeIdx === 0;
        prevBtn.textContent = activeIdx > 0 ? "← " + buttons[activeIdx - 1].label : "← Previous";
      }
      if (nextBtn) {
        nextBtn.disabled = activeIdx === panes.length - 1;
        nextBtn.textContent =
          activeIdx < panes.length - 1 ? "Next: " + buttons[activeIdx + 1].label + " →" : "End of Chapter";
      }

      window.dispatchEvent(new Event("resize"));
      if (scrollTop) window.scrollTo({ top: 0, behavior: "smooth" });
    }

    buttons.forEach((item, idx) => {
      item.btn.addEventListener("click", () => showPane(idx, true));
    });

    if (prevBtn) prevBtn.addEventListener("click", () => showPane(activeIdx - 1, true));
    if (nextBtn) nextBtn.addEventListener("click", () => showPane(activeIdx + 1, true));

    document.addEventListener("keydown", (e) => {
      if (e.altKey || e.ctrlKey || e.metaKey) return;
      const tag = (e.target && e.target.tagName ? e.target.tagName.toLowerCase() : "");
      if (tag === "textarea" || tag === "input" || tag === "select" || (e.target && e.target.isContentEditable)) {
        return;
      }
      if (e.key === "ArrowLeft" && activeIdx > 0) {
        e.preventDefault();
        showPane(activeIdx - 1, true);
      } else if (e.key === "ArrowRight" && activeIdx < panes.length - 1) {
        e.preventDefault();
        showPane(activeIdx + 1, true);
      }
    });

    showPane(activeIdx, false);
  }

  /* 2. Block B Step-State Tabs (Strictly for step states of ONE diagram) */
  function initFigureTabs() {
    document.querySelectorAll("[data-fig-tabs]").forEach((figure) => {
      const buttons = figure.querySelectorAll(".fig-pill[data-target]");
      const panels = figure.querySelectorAll("[data-fig-panel]");
      if (!buttons.length) return;

      const activate = (targetId) => {
        buttons.forEach((b) => {
          const on = b.dataset.target === targetId;
          b.classList.toggle("is-active", on);
          b.setAttribute("aria-pressed", String(on));
        });
        panels.forEach((panel) => {
          const match = panel.dataset.figPanel === targetId;
          if (panel.tagName.toLowerCase() === "g") {
            panel.style.display = match ? "" : "none";
          } else {
            panel.hidden = !match;
          }
        });
      };

      buttons.forEach((btn) => btn.addEventListener("click", () => activate(btn.dataset.target)));
      const initial = figure.querySelector(".fig-pill.is-active") || buttons[0];
      if (initial) activate(initial.dataset.target);
    });
  }

  /* 3. Pattern B: Real Editable Live HTML/CSS/JS Sandbox */
  function initLiveSandboxes() {
    document.querySelectorAll("[data-live-sandbox]").forEach((box) => {
      const tpl = box.querySelector("template.sandbox-src");
      const editor = box.querySelector("textarea.live-sandbox-editor");
      const frame = box.querySelector("iframe.live-sandbox-frame");
      const resetBtn = box.querySelector(".sandbox-reset-btn");
      if (!tpl || !editor || !frame) return;

      const initialCode = tpl.innerHTML.trim();
      frame.setAttribute("sandbox", "allow-scripts");
      const render = () => {
        frame.srcdoc = editor.value;
      };
      editor.value = initialCode;
      render();
      editor.addEventListener("input", render);
      if (resetBtn) {
        resetBtn.addEventListener("click", () => {
          editor.value = initialCode;
          render();
        });
      }
    });
  }

  /* 4. Pattern C: 5 Built-in Continuous Canvas Simulation Engines */
  function isVisible(el) {
    return el.offsetParent !== null;
  }

  function fitCanvas(canvas, height) {
    const rect = canvas.getBoundingClientRect();
    const w = Math.max(540, Math.floor(rect.width || 720));
    if (canvas.width !== w) canvas.width = w;
    if (canvas.height !== height) canvas.height = height;
    return { w, h: height };
  }

  function mountPacketQueueSim(box) {
    const cfg = parseConfig(box, {
      clientLabel: "Clients",
      middleLabel: "Router Buffer",
      serverLabel: "Server",
      bufferSize: 8,
      defaultIn: 3,
      defaultOut: 4,
      defaultLoss: 0
    });
    const body = box.querySelector(".sim-body");
    body.innerHTML =
      '<div class="sim-controls">' +
      '  <label class="sim-control"><div class="sim-control-row"><span>Incoming Rate</span><span class="v-in"></span></div><input class="sl-in" type="range" min="1" max="10" value="' + cfg.defaultIn + '"></label>' +
      '  <label class="sim-control"><div class="sim-control-row"><span>Processing Speed</span><span class="v-out"></span></div><input class="sl-out" type="range" min="1" max="10" value="' + cfg.defaultOut + '"></label>' +
      '  <label class="sim-control"><div class="sim-control-row"><span>Link Loss %</span><span class="v-loss"></span></div><input class="sl-loss" type="range" min="0" max="40" step="5" value="' + cfg.defaultLoss + '"></label>' +
      "</div>" +
      '<canvas class="sim-canvas" height="190"></canvas>' +
      '<div class="sim-stats">' +
      '  <div class="sim-stat"><div class="sim-stat-label">Buffer Occupancy</div><div class="sim-stat-val st-q">0 / ' + cfg.bufferSize + "</div></div>" +
      '  <div class="sim-stat"><div class="sim-stat-label">Delivered</div><div class="sim-stat-val st-ok" style="color:var(--sage)">0</div></div>' +
      '  <div class="sim-stat"><div class="sim-stat-label">Dropped</div><div class="sim-stat-val st-drop" style="color:var(--coral)">0</div></div>' +
      "</div>";

    const canvas = body.querySelector("canvas");
    const ctx = canvas.getContext("2d");
    const slIn = body.querySelector(".sl-in");
    const slOut = body.querySelector(".sl-out");
    const slLoss = body.querySelector(".sl-loss");
    const vIn = body.querySelector(".v-in");
    const vOut = body.querySelector(".v-out");
    const vLoss = body.querySelector(".v-loss");
    const stQ = body.querySelector(".st-q");
    const stOk = body.querySelector(".st-ok");
    const stDrop = body.querySelector(".st-drop");

    const maxQ = Math.max(4, Math.min(14, Number(cfg.bufferSize) || 8));
    let incoming = [], outgoing = [], dropped = [];
    let qCount = 0, okCount = 0, dropCount = 0, sAcc = 0, pAcc = 0;
    let last = performance.now();

    function frame(now) {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (isVisible(canvas)) {
        const { w, h } = fitCanvas(canvas, 190);
        const inR = Number(slIn.value), outR = Number(slOut.value), lossPct = Number(slLoss.value);
        vIn.textContent = inR + " pkt/s";
        vOut.textContent = outR + " pkt/s";
        vLoss.textContent = lossPct + "%";

        const cX = 72, mX = w * 0.5, sX = w - 76, midY = h * 0.52;
        sAcc += dt * inR;
        while (sAcc >= 1) {
          sAcc -= 1;
          incoming.push({ x: cX + 36, lostAt: Math.random() * 100 < lossPct ? cX + 80 + Math.random() * (mX - cX - 180) : null });
        }
        for (let i = incoming.length - 1; i >= 0; i--) {
          incoming[i].x += dt * 195;
          if (incoming[i].lostAt !== null && incoming[i].x >= incoming[i].lostAt) {
            dropCount += 1;
            dropped.push({ x: incoming[i].x, y: midY, vy: 50, a: 1, tag: "LOSS" });
            incoming.splice(i, 1);
          } else if (incoming[i].x >= mX - 74) {
            incoming.splice(i, 1);
            if (qCount < maxQ) qCount += 1;
            else {
              dropCount += 1;
              dropped.push({ x: mX - 66, y: midY, vy: 55, a: 1, tag: "FULL" });
            }
          }
        }
        if (qCount > 0) {
          pAcc += dt * outR;
          while (pAcc >= 1 && qCount > 0) {
            pAcc -= 1;
            qCount -= 1;
            outgoing.push({ x: mX + 74 });
          }
        } else pAcc = 0;

        for (let i = outgoing.length - 1; i >= 0; i--) {
          outgoing[i].x += dt * 210;
          if (outgoing[i].x >= sX - 38) {
            outgoing.splice(i, 1);
            okCount += 1;
          }
        }
        for (let i = dropped.length - 1; i >= 0; i--) {
          dropped[i].y += dt * dropped[i].vy;
          dropped[i].vy += dt * 140;
          dropped[i].a -= dt * 1.1;
          if (dropped[i].a <= 0) dropped.splice(i, 1);
        }

        ctx.clearRect(0, 0, w, h);
        ctx.strokeStyle = "#3c4043";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(cX + 36, midY); ctx.lineTo(mX - 72, midY);
        ctx.moveTo(mX + 72, midY); ctx.lineTo(sX - 36, midY);
        ctx.stroke();

        // Nodes
        ctx.fillStyle = "#202124"; ctx.strokeStyle = "#86a4c4";
        ctx.fillRect(cX - 36, midY - 26, 72, 52); ctx.strokeRect(cX - 36, midY - 26, 72, 52);
        ctx.fillStyle = "#e2e0d8"; ctx.font = "bold 12px sans-serif"; ctx.textAlign = "center";
        ctx.fillText(cfg.clientLabel, cX, midY + 4);

        ctx.fillStyle = "#202124"; ctx.strokeStyle = qCount >= maxQ ? "#e5836e" : "#dca54c";
        ctx.fillRect(mX - 72, midY - 34, 144, 68); ctx.strokeRect(mX - 72, midY - 34, 144, 68);
        ctx.fillStyle = "#b8b4ac"; ctx.font = "bold 11px sans-serif";
        ctx.fillText(cfg.middleLabel, mX, midY - 42);

        const slotW = Math.min(13, Math.floor(116 / maxQ) - 2), gap = 3;
        const startX = mX - ((maxQ * slotW + (maxQ - 1) * gap) / 2);
        for (let i = 0; i < maxQ; i++) {
          ctx.fillStyle = i < qCount ? (qCount >= maxQ ? "#e5836e" : "#dca54c") : "#141517";
          ctx.strokeStyle = "#3c4043"; ctx.lineWidth = 1;
          ctx.fillRect(startX + i * (slotW + gap), midY - 14, slotW, 28);
          ctx.strokeRect(startX + i * (slotW + gap), midY - 14, slotW, 28);
        }

        ctx.fillStyle = "#202124"; ctx.strokeStyle = "#86b392"; ctx.lineWidth = 2;
        ctx.fillRect(sX - 36, midY - 26, 72, 52); ctx.strokeRect(sX - 36, midY - 26, 72, 52);
        ctx.fillStyle = "#e2e0d8"; ctx.font = "bold 12px sans-serif";
        ctx.fillText(cfg.serverLabel, sX, midY + 4);

        incoming.forEach((p) => { ctx.fillStyle = "#dca54c"; ctx.beginPath(); ctx.arc(p.x, midY, 6, 0, Math.PI * 2); ctx.fill(); });
        outgoing.forEach((p) => { ctx.fillStyle = "#86b392"; ctx.beginPath(); ctx.arc(p.x, midY, 6, 0, Math.PI * 2); ctx.fill(); });
        dropped.forEach((p) => {
          ctx.save(); ctx.globalAlpha = Math.max(0, p.a); ctx.fillStyle = "#e5836e";
          ctx.beginPath(); ctx.arc(p.x, p.y, 6, 0, Math.PI * 2); ctx.fill();
          ctx.font = "bold 10px sans-serif"; ctx.fillText(p.tag, p.x, p.y + 17);
          ctx.restore();
        });

        stQ.textContent = qCount + " / " + maxQ;
        stOk.textContent = String(okCount);
        stDrop.textContent = String(dropCount);
      }
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }

  function mountCpuSchedulerSim(box) {
    const cfg = parseConfig(box, {
      defaultAlgo: "rr",
      defaultQuantum: 2,
      processes: [
        { name: "P1", burst: 6, color: "#dca54c" },
        { name: "P2", burst: 3, color: "#86a4c4" },
        { name: "P3", burst: 4, color: "#86b392" },
        { name: "P4", burst: 2, color: "#e5836e" }
      ]
    });
    const body = box.querySelector(".sim-body");
    body.innerHTML =
      '<div class="sim-controls">' +
      '  <div class="sim-control"><div class="sim-control-row"><span>Policy</span></div><div class="fig-controls"><button type="button" class="fig-pill is-active" data-algo="rr">Round Robin</button><button type="button" class="fig-pill" data-algo="fcfs">FCFS</button><button type="button" class="fig-pill" data-algo="sjf">SJF</button></div></div>' +
      '  <label class="sim-control"><div class="sim-control-row"><span>RR Time Quantum</span><span class="v-q"></span></div><input class="sl-q" type="range" min="1" max="6" value="' + cfg.defaultQuantum + '"></label>' +
      "</div>" +
      '<canvas class="sim-canvas" height="175"></canvas>' +
      '<div class="sim-stats">' +
      '  <div class="sim-stat"><div class="sim-stat-label">Avg Wait Time</div><div class="sim-stat-val st-wait" style="color:var(--amber)">0.0</div></div>' +
      '  <div class="sim-stat"><div class="sim-stat-label">Avg Turnaround</div><div class="sim-stat-val st-turn" style="color:var(--cobalt)">0.0</div></div>' +
      '  <div class="sim-stat"><div class="sim-stat-label">Context Switches</div><div class="sim-stat-val st-sw">0</div></div>' +
      "</div>";

    const canvas = body.querySelector("canvas");
    const ctx = canvas.getContext("2d");
    const slQ = body.querySelector(".sl-q");
    const vQ = body.querySelector(".v-q");
    const algoBtns = body.querySelectorAll("[data-algo]");
    let algo = cfg.defaultAlgo || "rr";
    let cursor = 0, last = performance.now();

    function buildSchedule() {
      const q = Number(slQ.value);
      vQ.textContent = q + " ticks";
      const procs = cfg.processes.map((p, i) => ({
        name: p.name, burst: Number(p.burst), rem: Number(p.burst),
        color: p.color || ["#dca54c", "#86a4c4", "#86b392", "#e5836e", "#74b0a8"][i % 5],
        finish: 0
      }));
      const slices = [];
      let t = 0;
      if (algo === "fcfs" || algo === "sjf") {
        const order = algo === "sjf" ? procs.slice().sort((a, b) => a.burst - b.burst) : procs;
        order.forEach((p) => { slices.push({ name: p.name, start: t, end: t + p.burst, color: p.color }); t += p.burst; p.finish = t; });
      } else {
        const queue = procs.slice();
        while (queue.length) {
          const p = queue.shift();
          const run = Math.min(q, p.rem);
          slices.push({ name: p.name, start: t, end: t + run, color: p.color });
          t += run; p.rem -= run;
          if (p.rem > 0) queue.push(p);
          else p.finish = t;
        }
      }
      const total = Math.max(1, t);
      const avgTurn = procs.reduce((s, p) => s + p.finish, 0) / procs.length;
      const avgWait = procs.reduce((s, p) => s + (p.finish - p.burst), 0) / procs.length;
      body.querySelector(".st-wait").textContent = avgWait.toFixed(1) + " ticks";
      body.querySelector(".st-turn").textContent = avgTurn.toFixed(1) + " ticks";
      body.querySelector(".st-sw").textContent = String(Math.max(0, slices.length - 1));
      return { slices, total };
    }

    let schedule = buildSchedule();
    algoBtns.forEach((b) => {
      b.addEventListener("click", () => {
        algo = b.dataset.algo;
        algoBtns.forEach((x) => x.classList.toggle("is-active", x === b));
        schedule = buildSchedule();
        cursor = 0;
      });
    });
    slQ.addEventListener("input", () => { schedule = buildSchedule(); cursor = 0; });

    function frame(now) {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (isVisible(canvas)) {
        const { w, h } = fitCanvas(canvas, 175);
        cursor = (cursor + dt * 2.2) % (schedule.total + 1.5);
        const playhead = Math.min(cursor, schedule.total);

        ctx.clearRect(0, 0, w, h);
        const padX = 28, barY = 58, barH = 52, barW = w - padX * 2;
        ctx.fillStyle = "#b8b4ac"; ctx.font = "bold 11px sans-serif"; ctx.textAlign = "left";
        ctx.fillText("Live CPU Gantt Timeline (" + algo.toUpperCase() + ")", padX, 34);

        schedule.slices.forEach((sl) => {
          const x = padX + (sl.start / schedule.total) * barW;
          const sw = ((sl.end - sl.start) / schedule.total) * barW;
          const active = playhead >= sl.start && playhead <= sl.end;
          const reached = playhead >= sl.start;
          ctx.fillStyle = reached ? sl.color : "#292a2d";
          ctx.globalAlpha = active ? 1 : reached ? 0.72 : 0.35;
          ctx.fillRect(x, barY, Math.max(2, sw - 2), barH);
          ctx.globalAlpha = 1;
          ctx.fillStyle = reached ? "#141517" : "#b8b4ac";
          ctx.font = "bold 12px monospace"; ctx.textAlign = "center";
          if (sw > 26) ctx.fillText(sl.name, x + sw / 2, barY + 31);
          ctx.fillStyle = "#8e8a82"; ctx.font = "11px monospace";
          ctx.fillText(String(sl.start), x, barY + barH + 18);
        });
        ctx.fillStyle = "#8e8a82"; ctx.textAlign = "center";
        ctx.fillText(String(schedule.total), padX + barW, barY + barH + 18);

        const px = padX + (playhead / schedule.total) * barW;
        ctx.strokeStyle = "#e2e0d8"; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(px, barY - 10); ctx.lineTo(px, barY + barH + 6); ctx.stroke();
      }
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }

  function mountClientServerSim(box) {
    const cfg = parseConfig(box, { defaultLatency: 120, defaultCached: false, resourceLabel: "GET /index.html" });
    const body = box.querySelector(".sim-body");
    body.innerHTML =
      '<div class="sim-controls">' +
      '  <label class="sim-control"><div class="sim-control-row"><span>Network Latency (RTT)</span><span class="v-lat"></span></div><input class="sl-lat" type="range" min="20" max="400" step="20" value="' + cfg.defaultLatency + '"></label>' +
      '  <div class="sim-control"><div class="sim-control-row"><span>Browser / Edge Cache</span></div><div class="fig-controls"><button type="button" class="fig-pill is-active" data-cache="miss">Cache Miss (Origin)</button><button type="button" class="fig-pill" data-cache="hit">Cache Hit (Local)</button></div></div>' +
      "</div>" +
      '<canvas class="sim-canvas" height="180"></canvas>' +
      '<div class="sim-stats">' +
      '  <div class="sim-stat"><div class="sim-stat-label">Request</div><div class="sim-stat-val" style="font-size:0.9rem">' + cfg.resourceLabel + "</div></div>" +
      '  <div class="sim-stat"><div class="sim-stat-label">Total Load Time</div><div class="sim-stat-val st-time" style="color:var(--amber)">0 ms</div></div>' +
      '  <div class="sim-stat"><div class="sim-stat-label">Origin Hits</div><div class="sim-stat-val st-orig" style="color:var(--sage)">1</div></div>' +
      "</div>";

    const canvas = body.querySelector("canvas");
    const ctx = canvas.getContext("2d");
    const slLat = body.querySelector(".sl-lat");
    const vLat = body.querySelector(".v-lat");
    const cacheBtns = body.querySelectorAll("[data-cache]");
    let cacheHit = Boolean(cfg.defaultCached);
    let phase = 0, last = performance.now();

    cacheBtns.forEach((b) => {
      b.addEventListener("click", () => {
        cacheHit = b.dataset.cache === "hit";
        cacheBtns.forEach((x) => x.classList.toggle("is-active", x === b));
        phase = 0;
      });
    });

    function frame(now) {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (isVisible(canvas)) {
        const { w, h } = fitCanvas(canvas, 180);
        const rtt = Number(slLat.value);
        vLat.textContent = rtt + " ms";
        const speed = cacheHit ? 1.8 : Math.max(0.35, 1.3 - rtt / 450);
        phase = (phase + dt * speed) % 2.4;

        body.querySelector(".st-time").textContent = (cacheHit ? 8 : rtt + 45) + " ms";
        body.querySelector(".st-orig").textContent = cacheHit ? "0 (Served from Cache)" : "1 (Origin Server)";

        const cX = 76, cacheX = w * 0.48, srvX = w - 82, topY = 58, botY = 122;
        ctx.clearRect(0, 0, w, h);

        // Lanes
        ctx.strokeStyle = "#3c4043"; ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(cX + 38, topY); ctx.lineTo(srvX - 42, topY);
        ctx.moveTo(cX + 38, botY); ctx.lineTo(srvX - 42, botY);
        ctx.stroke();

        // Boxes
        const drawNode = (x, label, stroke) => {
          ctx.fillStyle = "#202124"; ctx.strokeStyle = stroke; ctx.lineWidth = 2;
          ctx.fillRect(x - 42, 34, 84, 112); ctx.strokeRect(x - 42, 34, 84, 112);
          ctx.fillStyle = "#e2e0d8"; ctx.font = "bold 12px sans-serif"; ctx.textAlign = "center";
          ctx.fillText(label, x, 94);
        };
        drawNode(cX, "Browser", "#86a4c4");
        drawNode(cacheX, "Cache", cacheHit ? "#86b392" : "#dca54c");
        drawNode(srvX, "Origin", cacheHit ? "#3c4043" : "#e5836e");

        const targetX = cacheHit ? cacheX - 42 : srvX - 42;
        if (phase < 1) {
          const x = cX + 42 + phase * (targetX - (cX + 42));
          ctx.fillStyle = "#dca54c"; ctx.beginPath(); ctx.arc(x, topY, 7, 0, Math.PI * 2); ctx.fill();
          ctx.font = "bold 11px monospace"; ctx.fillText("REQ", x, topY - 12);
        } else if (phase < 2) {
          const p = phase - 1;
          const x = targetX - p * (targetX - (cX + 42));
          ctx.fillStyle = "#86b392"; ctx.beginPath(); ctx.arc(x, botY, 7, 0, Math.PI * 2); ctx.fill();
          ctx.font = "bold 11px monospace"; ctx.fillText(cacheHit ? "200 (CACHE)" : "200 OK", x, botY + 20);
        }
      }
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }

  function mountDbIndexRaceSim(box) {
    const cfg = parseConfig(box, { defaultRows: 2000, targetLabel: "WHERE id = 1742" });
    const body = box.querySelector(".sim-body");
    body.innerHTML =
      '<div class="sim-controls">' +
      '  <label class="sim-control"><div class="sim-control-row"><span>Table Size</span><span class="v-rows"></span></div><input class="sl-rows" type="range" min="100" max="10000" step="100" value="' + cfg.defaultRows + '"></label>' +
      '  <div class="sim-control"><div class="sim-control-row"><span>Query</span></div><code style="font-size:0.82rem">' + cfg.targetLabel + "</code></div>" +
      "</div>" +
      '<canvas class="sim-canvas" height="175"></canvas>' +
      '<div class="sim-stats">' +
      '  <div class="sim-stat"><div class="sim-stat-label">Full Table Scan Reads</div><div class="sim-stat-val st-scan" style="color:var(--coral)">0</div></div>' +
      '  <div class="sim-stat"><div class="sim-stat-label">Index Lookup Reads</div><div class="sim-stat-val st-idx" style="color:var(--sage)">0</div></div>' +
      '  <div class="sim-stat"><div class="sim-stat-label">Speedup</div><div class="sim-stat-val st-ratio" style="color:var(--amber)">1x</div></div>' +
      "</div>";

    const canvas = body.querySelector("canvas");
    const ctx = canvas.getContext("2d");
    const slRows = body.querySelector(".sl-rows");
    const vRows = body.querySelector(".v-rows");
    let prog = 0, last = performance.now();

    function frame(now) {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (isVisible(canvas)) {
        const { w, h } = fitCanvas(canvas, 175);
        const rows = Number(slRows.value);
        vRows.textContent = rows.toLocaleString() + " rows";
        const scanReads = Math.round(rows * 0.78);
        const idxReads = Math.max(2, Math.ceil(Math.log2(rows)));
        body.querySelector(".st-scan").textContent = scanReads.toLocaleString() + " rows";
        body.querySelector(".st-idx").textContent = idxReads + " steps";
        body.querySelector(".st-ratio").textContent = Math.max(1, Math.round(scanReads / idxReads)) + "x faster";

        const cycle = Math.max(2.2, Math.min(6.5, rows / 1400));
        prog = (prog + dt) % (cycle + 1.2);

        const padX = 28, trackW = w - padX * 2;
        const blocks = 36, bw = trackW / blocks;
        const targetBlock = 29;
        const scanPos = Math.min(targetBlock, Math.floor((prog / cycle) * targetBlock));
        const idxDone = prog > 0.35;

        ctx.clearRect(0, 0, w, h);
        ctx.font = "bold 11px sans-serif"; ctx.textAlign = "left";
        ctx.fillStyle = "#e5836e"; ctx.fillText("Full Table Scan (checks page by page)", padX, 26);
        for (let i = 0; i < blocks; i++) {
          ctx.fillStyle = i === targetBlock && scanPos >= targetBlock ? "#86b392" : i <= scanPos ? "#e5836e" : "#292a2d";
          ctx.fillRect(padX + i * bw, 36, bw - 3, 30);
        }

        ctx.fillStyle = "#86b392"; ctx.fillText("Index Lookup (jumps directly via tree levels)", padX, 102);
        const hops = [0, 14, 24, targetBlock];
        for (let i = 0; i < blocks; i++) {
          const isTarget = i === targetBlock && idxDone;
          const isHop = hops.includes(i) && prog > 0.12;
          ctx.fillStyle = isTarget ? "#86b392" : isHop ? "#dca54c" : "#292a2d";
          ctx.fillRect(padX + i * bw, 112, bw - 3, 30);
        }
      }
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }

  function mountAlgoBarsSim(box) {
    const cfg = parseConfig(box, { algorithm: "bubble", values: [42, 18, 75, 29, 64, 12, 53, 37, 84, 24] });
    const body = box.querySelector(".sim-body");
    body.innerHTML =
      '<div class="sim-controls">' +
      '  <label class="sim-control"><div class="sim-control-row"><span>Step Speed</span><span class="v-spd"></span></div><input class="sl-spd" type="range" min="1" max="10" value="5"></label>' +
      '  <div class="sim-control"><div class="sim-control-row"><span>Controls</span></div><div class="fig-controls"><button type="button" class="fig-pill is-active btn-play">Pause</button><button type="button" class="fig-pill btn-reset">Reset</button></div></div>' +
      "</div>" +
      '<canvas class="sim-canvas" height="175"></canvas>' +
      '<div class="sim-stats">' +
      '  <div class="sim-stat"><div class="sim-stat-label">Algorithm</div><div class="sim-stat-val" style="text-transform:uppercase">' + cfg.algorithm + "</div></div>" +
      '  <div class="sim-stat"><div class="sim-stat-label">Comparisons</div><div class="sim-stat-val st-cmp" style="color:var(--amber)">0</div></div>' +
      '  <div class="sim-stat"><div class="sim-stat-label">Swaps</div><div class="sim-stat-val st-swp" style="color:var(--cobalt)">0</div></div>' +
      "</div>";

    const canvas = body.querySelector("canvas");
    const ctx = canvas.getContext("2d");
    const slSpd = body.querySelector(".sl-spd");
    const vSpd = body.querySelector(".v-spd");
    const playBtn = body.querySelector(".btn-play");
    const resetBtn = body.querySelector(".btn-reset");

    function generateFrames(arr, algo) {
      const a = arr.slice();
      const frames = [{ arr: a.slice(), hi: [], cmp: 0, swp: 0 }];
      let cmp = 0, swp = 0;
      if (algo === "insertion") {
        for (let i = 1; i < a.length; i++) {
          let j = i;
          while (j > 0) {
            cmp += 1;
            frames.push({ arr: a.slice(), hi: [j - 1, j], cmp, swp });
            if (a[j - 1] > a[j]) {
              [a[j - 1], a[j]] = [a[j], a[j - 1]];
              swp += 1;
              frames.push({ arr: a.slice(), hi: [j - 1, j], cmp, swp });
              j -= 1;
            } else break;
          }
        }
      } else {
        for (let i = 0; i < a.length; i++) {
          for (let j = 0; j < a.length - 1 - i; j++) {
            cmp += 1;
            frames.push({ arr: a.slice(), hi: [j, j + 1], cmp, swp });
            if (a[j] > a[j + 1]) {
              [a[j], a[j + 1]] = [a[j + 1], a[j]];
              swp += 1;
              frames.push({ arr: a.slice(), hi: [j, j + 1], cmp, swp });
            }
          }
        }
      }
      frames.push({ arr: a.slice(), hi: [], cmp, swp, done: true });
      return frames;
    }

    const frames = generateFrames(cfg.values, cfg.algorithm);
    let idx = 0, acc = 0, playing = true, last = performance.now();

    playBtn.addEventListener("click", () => { playing = !playing; playBtn.textContent = playing ? "Pause" : "Play"; });
    resetBtn.addEventListener("click", () => { idx = 0; playing = true; playBtn.textContent = "Pause"; });

    function frame(now) {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (isVisible(canvas)) {
        const { w, h } = fitCanvas(canvas, 175);
        const spd = Number(slSpd.value);
        vSpd.textContent = spd + " steps/s";
        if (playing) {
          acc += dt * spd;
          while (acc >= 1) {
            acc -= 1;
            idx = (idx + 1) % frames.length;
          }
        }
        const f = frames[idx];
        body.querySelector(".st-cmp").textContent = String(f.cmp);
        body.querySelector(".st-swp").textContent = String(f.swp);

        ctx.clearRect(0, 0, w, h);
        const padX = 28, gap = 8, maxV = Math.max(...cfg.values, 1);
        const bw = (w - padX * 2 - gap * (f.arr.length - 1)) / f.arr.length;
        f.arr.forEach((val, i) => {
          const bh = Math.max(16, (val / maxV) * (h - 46));
          const x = padX + i * (bw + gap);
          const y = h - 22 - bh;
          ctx.fillStyle = f.done ? "#86b392" : f.hi.includes(i) ? "#dca54c" : "#86a4c4";
          ctx.fillRect(x, y, bw, bh);
          ctx.fillStyle = "#e2e0d8"; ctx.font = "bold 11px monospace"; ctx.textAlign = "center";
          ctx.fillText(String(val), x + bw / 2, h - 6);
        });
      }
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }

  function initSimulations() {
    document.querySelectorAll("[data-sim]").forEach((box) => {
      const kind = box.dataset.sim;
      if (kind === "packet-queue") mountPacketQueueSim(box);
      else if (kind === "cpu-scheduler") mountCpuSchedulerSim(box);
      else if (kind === "client-server") mountClientServerSim(box);
      else if (kind === "db-index-race") mountDbIndexRaceSim(box);
      else if (kind === "algo-bars") mountAlgoBarsSim(box);
    });
  }

  /* 5. Topic Knowledge Checks (Instant Feedback + Retry Button) */
  function initTopicChecks() {
    document.querySelectorAll(".topic-check").forEach((box) => {
      const correctIdx = Number(box.dataset.correct);
      const explanation = box.dataset.explanation || "";
      const buttons = box.querySelectorAll(".quiz-option");
      const feedback = box.querySelector(".quiz-feedback");
      if (!buttons.length || !feedback) return;

      // Ensure Retry button exists in top row
      let retryBtn = box.querySelector(".quiz-retry-btn");
      if (!retryBtn) {
        const eyebrow = box.querySelector(".quiz-eyebrow");
        const topRow = document.createElement("div");
        topRow.className = "quiz-top-row";
        retryBtn = document.createElement("button");
        retryBtn.type = "button";
        retryBtn.className = "btn btn-sm quiz-retry-btn";
        retryBtn.textContent = "Retry";
        retryBtn.hidden = true;
        if (eyebrow) {
          eyebrow.parentNode.insertBefore(topRow, eyebrow);
          topRow.appendChild(eyebrow);
          topRow.appendChild(retryBtn);
        } else {
          topRow.appendChild(retryBtn);
          box.prepend(topRow);
        }
      }

      const resetCheck = () => {
        buttons.forEach((b) => {
          b.disabled = false;
          b.classList.remove("is-selected", "is-correct", "is-wrong");
        });
        feedback.className = "quiz-feedback";
        feedback.innerHTML = "";
        retryBtn.hidden = true;
      };

      retryBtn.addEventListener("click", resetCheck);

      buttons.forEach((btn, idx) => {
        btn.addEventListener("click", () => {
          const isRight = idx === correctIdx;
          buttons.forEach((b, i) => {
            b.disabled = true;
            b.classList.remove("is-selected", "is-correct", "is-wrong");
            if (i === correctIdx) b.classList.add("is-correct");
            else if (i === idx && !isRight) b.classList.add("is-wrong");
          });
          feedback.className = "quiz-feedback is-visible " + (isRight ? "is-correct" : "is-wrong");
          feedback.innerHTML = "";
          const lead = document.createElement("strong");
          lead.textContent = isRight ? "Correct. " : "Not quite. ";
          feedback.appendChild(lead);
          feedback.appendChild(document.createTextNode(explanation));
          retryBtn.hidden = false;
        });
      });
    });
  }

  /* 6. Chapter Checkpoint (Practice Mode with Retry + Mock Exam Mode) */
  function initCheckpoint() {
    const section = document.querySelector(".checkpoint");
    if (!section) return;
    const dataEl = section.querySelector("script.checkpoint-data");
    const bodyEl = section.querySelector(".checkpoint-body");
    const modeBtns = section.querySelectorAll(".mode-btn");
    if (!dataEl || !bodyEl) return;

    let questions = [];
    try {
      const parsed = JSON.parse(dataEl.textContent);
      questions = Array.isArray(parsed) ? parsed : parsed.questions || [];
    } catch {
      return;
    }
    if (!questions.length) return;

    let timerHandle = null;
    let elapsedSeconds = 0;

    function stopTimer() {
      if (timerHandle) {
        clearInterval(timerHandle);
        timerHandle = null;
      }
    }

    function formatTime(secs) {
      return String(Math.floor(secs / 60)).padStart(2, "0") + ":" + String(secs % 60).padStart(2, "0");
    }

    function appendExplanation(container, q, isRight) {
      container.innerHTML = "";
      container.className = "quiz-feedback is-visible " + (isRight ? "is-correct" : "is-wrong");
      const lead = document.createElement("strong");
      lead.textContent = isRight ? "Correct. " : "Incorrect. ";
      container.appendChild(lead);
      container.appendChild(document.createTextNode(q.explanation || ""));
      if (q.sourceNote) {
        container.appendChild(document.createElement("br"));
        const note = document.createElement("span");
        note.className = "source-note";
        note.textContent = q.sourceNote;
        container.appendChild(note);
      }
    }

    function renderMode(mode) {
      stopTimer();
      modeBtns.forEach((b) => {
        const on = b.dataset.mode === mode;
        b.classList.toggle("is-active", on);
        b.setAttribute("aria-pressed", String(on));
      });
      bodyEl.innerHTML = "";

      const answers = new Array(questions.length).fill(null);
      let submitted = false;
      let statusText = null;

      if (mode === "practice") {
        const bar = document.createElement("div");
        bar.className = "mock-status-bar";
        const info = document.createElement("span");
        info.textContent = "Practice Mode: instant feedback after each question.";
        const resetAll = document.createElement("button");
        resetAll.type = "button";
        resetAll.className = "btn btn-sm";
        resetAll.textContent = "Retry All Practice";
        resetAll.addEventListener("click", () => renderMode("practice"));
        bar.appendChild(info);
        bar.appendChild(resetAll);
        bodyEl.appendChild(bar);
      } else {
        const bar = document.createElement("div");
        bar.className = "mock-status-bar";
        statusText = document.createElement("span");
        statusText.textContent = "Answered: 0 / " + questions.length;
        const timerText = document.createElement("span");
        elapsedSeconds = 0;
        timerText.textContent = "Time: 00:00";
        bar.appendChild(statusText);
        bar.appendChild(timerText);
        bodyEl.appendChild(bar);
        timerHandle = setInterval(() => {
          elapsedSeconds += 1;
          timerText.textContent = "Time: " + formatTime(elapsedSeconds);
        }, 1000);
      }

      const list = document.createElement("div");
      list.className = "checkpoint-q-list";
      const cardRefs = [];

      questions.forEach((q, qIdx) => {
        const card = document.createElement("div");
        card.className = "checkpoint-q-card";

        const head = document.createElement("div");
        head.className = "checkpoint-q-head";
        const num = document.createElement("div");
        num.className = "checkpoint-q-num";
        num.textContent = "Question " + (qIdx + 1) + " of " + questions.length;
        head.appendChild(num);

        let qRetry = null;
        if (mode === "practice") {
          qRetry = document.createElement("button");
          qRetry.type = "button";
          qRetry.className = "btn btn-sm";
          qRetry.textContent = "Retry";
          qRetry.hidden = true;
          head.appendChild(qRetry);
        }
        card.appendChild(head);

        if (q.scenario) {
          const scen = document.createElement("p");
          scen.className = "checkpoint-scenario";
          scen.textContent = q.scenario;
          card.appendChild(scen);
        }

        const qText = document.createElement("p");
        qText.className = "quiz-question";
        qText.textContent = q.question;
        card.appendChild(qText);

        const optsWrap = document.createElement("div");
        optsWrap.className = "quiz-options";
        const feedback = document.createElement("div");
        feedback.className = "quiz-feedback";

        const optButtons = [];
        const letters = ["A", "B", "C", "D", "E", "F"];
        (q.options || []).forEach((optText, oIdx) => {
          const btn = document.createElement("button");
          btn.type = "button";
          btn.className = "quiz-option";
          const letter = document.createElement("span");
          letter.className = "opt-letter";
          letter.textContent = letters[oIdx] || String(oIdx + 1);
          const span = document.createElement("span");
          span.textContent = optText;
          btn.appendChild(letter);
          btn.appendChild(span);

          btn.addEventListener("click", () => {
            if (mode === "practice") {
              const isRight = oIdx === q.correctAnswerIndex;
              optButtons.forEach((b, i) => {
                b.disabled = true;
                if (i === q.correctAnswerIndex) b.classList.add("is-correct");
                else if (i === oIdx && !isRight) b.classList.add("is-wrong");
              });
              appendExplanation(feedback, q, isRight);
              if (qRetry) qRetry.hidden = false;
            } else {
              if (submitted) return;
              answers[qIdx] = oIdx;
              optButtons.forEach((b, i) => b.classList.toggle("is-selected", i === oIdx));
              const doneCount = answers.filter((v) => v !== null).length;
              if (statusText) statusText.textContent = "Answered: " + doneCount + " / " + questions.length;
            }
          });

          optButtons.push(btn);
          optsWrap.appendChild(btn);
        });

        if (qRetry) {
          qRetry.addEventListener("click", () => {
            optButtons.forEach((b) => {
              b.disabled = false;
              b.classList.remove("is-selected", "is-correct", "is-wrong");
            });
            feedback.className = "quiz-feedback";
            feedback.innerHTML = "";
            qRetry.hidden = true;
          });
        }

        card.appendChild(optsWrap);
        card.appendChild(feedback);
        list.appendChild(card);
        cardRefs.push({ q, optButtons, feedback });
      });

      bodyEl.appendChild(list);

      if (mode === "mock") {
        const actions = document.createElement("div");
        actions.className = "mock-actions";

        const submitBtn = document.createElement("button");
        submitBtn.type = "button";
        submitBtn.className = "btn btn-primary";
        submitBtn.textContent = "Submit Mock Exam";

        const retakeBtn = document.createElement("button");
        retakeBtn.type = "button";
        retakeBtn.className = "btn";
        retakeBtn.textContent = "Retake Mock Exam";
        retakeBtn.hidden = true;

        const resultBox = document.createElement("div");
        resultBox.className = "mock-result";
        resultBox.hidden = true;

        submitBtn.addEventListener("click", () => {
          const unanswered = answers.filter((v) => v === null).length;
          if (unanswered > 0) {
            resultBox.hidden = false;
            resultBox.innerHTML =
              "<h3>Finish all questions first</h3><p>You still have " +
              unanswered +
              " unanswered question" +
              (unanswered === 1 ? "" : "s") +
              ".</p>";
            return;
          }
          submitted = true;
          stopTimer();
          let score = 0;
          cardRefs.forEach(({ q, optButtons, feedback }, idx) => {
            const chosen = answers[idx];
            const isRight = chosen === q.correctAnswerIndex;
            if (isRight) score += 1;
            optButtons.forEach((b, i) => {
              b.disabled = true;
              b.classList.remove("is-selected");
              if (i === q.correctAnswerIndex) b.classList.add("is-correct");
              else if (i === chosen && !isRight) b.classList.add("is-wrong");
            });
            appendExplanation(feedback, q, isRight);
          });

          const pct = Math.round((score / questions.length) * 100);
          resultBox.hidden = false;
          resultBox.innerHTML =
            "<h3>Score: " +
            score +
            " / " +
            questions.length +
            " (" +
            pct +
            "%)</h3><p>Completed in " +
            formatTime(elapsedSeconds) +
            ". Review each explanation above, especially any missed questions.</p>";

          submitBtn.hidden = true;
          retakeBtn.hidden = false;

          if (chapterId) {
            const prog = loadJson(PROGRESS_PREFIX + courseSlug);
            const prevBest = (prog[chapterId] && prog[chapterId].bestScore) || 0;
            prog[chapterId] = {
              completed: true,
              bestScore: Math.max(prevBest, pct),
              lastScore: pct,
              updatedAt: new Date().toISOString()
            };
            saveJson(PROGRESS_PREFIX + courseSlug, prog);
            syncCompleteButton();
          }
        });

        retakeBtn.addEventListener("click", () => renderMode("mock"));
        actions.appendChild(submitBtn);
        actions.appendChild(retakeBtn);
        bodyEl.appendChild(actions);
        bodyEl.appendChild(resultBox);
      }
    }

    modeBtns.forEach((btn) => btn.addEventListener("click", () => renderMode(btn.dataset.mode)));
    renderMode("practice");
  }

  /* 7. Mark Chapter Complete & Dashboard Progress Sync */
  function syncCompleteButton() {
    const btn = document.getElementById("mark-complete-btn");
    if (!btn || !chapterId) return;
    const prog = loadJson(PROGRESS_PREFIX + courseSlug);
    const done = Boolean(prog[chapterId] && prog[chapterId].completed);
    btn.classList.toggle("is-active", done);
    btn.textContent = done ? "Completed" : "Mark Chapter Complete";
  }

  function initCompletionAndDashboard() {
    const btn = document.getElementById("mark-complete-btn");
    if (btn && chapterId) {
      syncCompleteButton();
      btn.addEventListener("click", () => {
        const prog = loadJson(PROGRESS_PREFIX + courseSlug);
        const cur = prog[chapterId] || {};
        prog[chapterId] = Object.assign({}, cur, { completed: !cur.completed, updatedAt: new Date().toISOString() });
        saveJson(PROGRESS_PREFIX + courseSlug, prog);
        syncCompleteButton();
      });
    }

    const cards = document.querySelectorAll(".chapter-card[data-chapter-id]");
    if (!cards.length) return;
    const prog = loadJson(PROGRESS_PREFIX + courseSlug);
    let builtCount = 0;
    let doneCount = 0;

    cards.forEach((card) => {
      const id = card.dataset.chapterId;
      if (card.dataset.status === "built") builtCount += 1;
      const entry = prog[id];
      const badgeHost = card.querySelector(".chapter-progress-slot");
      if (entry && entry.completed) {
        doneCount += 1;
        if (badgeHost) {
          const scorePart = typeof entry.bestScore === "number" ? " (" + entry.bestScore + "%)" : "";
          badgeHost.innerHTML = '<span class="tag tag-done">Done' + scorePart + "</span>";
        }
      }
    });

    const pct = builtCount > 0 ? Math.round((doneCount / builtCount) * 100) : 0;
    const fill = document.getElementById("course-progress-fill");
    const label = document.getElementById("course-progress-label");
    if (fill) fill.style.width = pct + "%";
    if (label) label.textContent = doneCount + " of " + builtCount + " built chapters completed (" + pct + "%)";
  }

  document.addEventListener("DOMContentLoaded", () => {
    initTopicTabs();
    initFigureTabs();
    initLiveSandboxes();
    initSimulations();
    initTopicChecks();
    initCheckpoint();
    initCompletionAndDashboard();
  });
})();

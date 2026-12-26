(() => {
  const PROFILE_KEY = "nutriflex_profile_v3";
  const DIET_LOG_KEY = "nutriflex_diet_log_v3";
  const EX_LOG_KEY = "nutriflex_ex_log_v3";
  const CUSTOM_EX_KEY = "nutriflex_custom_ex_v3";
  const THEME_KEY = "nutriflex_theme_v3";

  const root = document.documentElement;
  const page = document.body?.getAttribute("data-page") || "home";
  const showToast = (msg) => {
    const t = document.getElementById("toast");
    if (!t) return;
    t.textContent = msg;
    t.hidden = false;
    clearTimeout(showToast._id);
    showToast._id = setTimeout(() => { t.hidden = true; }, 2200);
  };

  const loadJSON = (k, fallback) => {
    try { return JSON.parse(localStorage.getItem(k) || "null") ?? fallback; } catch { return fallback; }
  };
  const saveJSON = (k, v) => {
    try { localStorage.setItem(k, JSON.stringify(v)); } catch {}
  };

  let profile = loadJSON(PROFILE_KEY, null) || {
    age: 20, sex: "male", height: 175, weight: 68, activity: 1.55, goal: "recomp", pref: "all",
  };

  const computeMetrics = (p) => {
    const bmr = Math.round(10 * p.weight + 6.25 * p.height - 5 * p.age + (p.sex === "male" ? 5 : -161));
    const tdee = Math.round(bmr * Number(p.activity || 1.55));
    const delta = p.goal === "cut" ? -400 : p.goal === "bulk" ? 300 : 0;
    const targetKcal = Math.max(1300, tdee + delta);
    const proteinG = Math.round(p.weight * (p.goal === "cut" ? 2.0 : 1.8));
    const fatG = Math.round((targetKcal * 0.25) / 9);
    const carbsG = Math.max(80, Math.round((targetKcal - proteinG * 4 - fatG * 9) / 4));
    const hM = p.height / 100;
    const bmi = Number((p.weight / (hM * hM)).toFixed(1));
    const waterL = Number((p.weight * 0.042 + (Number(p.activity) >= 1.55 ? 0.5 : 0.2)).toFixed(1));
    const delta8w = Number(((delta * 56 * 0.85) / 7700).toFixed(1));
    return { bmr, tdee, targetKcal, proteinG, carbsG, fatG, bmi, waterL, delta8w };
  };

  const esc = (s) =>
    String(s || "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;" }[c]));

  // Theme
  const themeBtn = document.getElementById("theme-toggle");
  const themeIcon = document.getElementById("theme-icon");
  const applyTheme = (t) => {
    root.setAttribute("data-theme", t);
    if (themeIcon) themeIcon.textContent = t === "dark" ? "\u2600" : "\u263E";
    try { localStorage.setItem(THEME_KEY, t); } catch {}
    if (page === "home") drawProjectionChart();
  };
  applyTheme((() => { try { return localStorage.getItem(THEME_KEY); } catch { return null; } })() || "light");
  themeBtn?.addEventListener("click", () => {
    applyTheme(root.getAttribute("data-theme") === "dark" ? "light" : "dark");
  });

  // 7-Day Meal Data
  const DIET_PLAN = {
    1: [
      { id: "d1m1", slot: "Morning", item: "Lukewarm Water + Roasted Flaxseed", veg: true, p: 4, c: 5, f: 7, swap: { item: "Warm Lemon Water + 6 Soaked Almonds", p: 3, c: 3, f: 6 } },
      { id: "d1m2", slot: "Breakfast", item: "Chia Pudding with Nuts & Fruit", veg: true, p: 14, c: 48, f: 14, swap: { item: "2 Moong Dal Chillas + Chutney", p: 18, c: 42, f: 8 } },
      { id: "d1m3", slot: "Mid Meal", item: "Sprouted Moong & Chana Bowl", veg: true, p: 16, c: 34, f: 3 },
      { id: "d1m4", slot: "Lunch", item: "Rajma + Steamed Rice + Curd + Salad", veg: true, p: 24, c: 76, f: 10 },
      { id: "d1m5", slot: "Pre-Workout", item: "Black Coffee + 1 Ripe Banana", veg: true, p: 2, c: 28, f: 0 },
      { id: "d1m6", slot: "Post-Workout", item: "150g Sauteed Paneer & Bell Peppers", veg: true, p: 28, c: 12, f: 18, swap: { item: "Whey Scoop + Oats Smoothie", p: 27, c: 30, f: 4 } },
      { id: "d1m7", slot: "Dinner", item: "Soya Chunks Stir-Fry + 2 Rotis + Curd", veg: true, p: 34, c: 54, f: 8 },
    ],
    2: [
      { id: "d2m1", slot: "Breakfast", item: "Hung Curd / Yogurt Parfait with Seeds", veg: true, p: 20, c: 32, f: 8 },
      { id: "d2m2", slot: "Mid Meal", item: "Almonds + Walnuts (25g)", veg: true, p: 5, c: 4, f: 14 },
      { id: "d2m3", slot: "Lunch", item: "Grilled Chicken + Rice + Greens", veg: false, vegAlt: "150g Grilled Paneer + Brown Rice + Greens", p: 38, c: 52, f: 11 },
      { id: "d2m4", slot: "Snack", item: "Roasted Chana + Cucumber Salad", veg: true, p: 10, c: 26, f: 4 },
      { id: "d2m5", slot: "Dinner", item: "Besan Paneer Chilla + 2 Bread Slices", veg: true, p: 26, c: 48, f: 12 },
    ],
    3: [
      { id: "d3m1", slot: "Breakfast", item: "Rolled Oats with Milk, Seeds & Fruit", veg: true, p: 16, c: 56, f: 11 },
      { id: "d3m2", slot: "Mid Meal", item: "Banana & Roasted Sattu Shake", veg: true, p: 20, c: 42, f: 4 },
      { id: "d3m3", slot: "Lunch", item: "Thick Masoor Dal + Rice + Salad", veg: true, p: 22, c: 72, f: 6 },
      { id: "d3m4", slot: "Snack", item: "120g Roasted Paneer Cubes", veg: true, p: 22, c: 6, f: 15 },
      { id: "d3m5", slot: "Dinner", item: "Tofu / Paneer Rice Veggie Bowl", veg: true, p: 28, c: 48, f: 12 },
    ],
    4: [
      { id: "d4m1", slot: "Breakfast", item: "Rava Vegetable Upma + Curd", veg: true, p: 12, c: 58, f: 9 },
      { id: "d4m2", slot: "Lunch", item: "Grilled Fish + Brown Rice + Salad", veg: false, vegAlt: "160g Kadhai Tofu + Brown Rice + Salad", p: 34, c: 58, f: 10 },
      { id: "d4m3", slot: "Post-Workout", item: "4 Egg White Omelette + 2 Toast", veg: false, vegAlt: "Soya Bhurji (60g) + 2 Toast", p: 26, c: 34, f: 8 },
      { id: "d4m4", slot: "Dinner", item: "Mixed Veg Stir-Fry + 2 Chapatis", veg: true, p: 14, c: 54, f: 9 },
    ],
    5: [
      { id: "d5m1", slot: "Breakfast", item: "Oats with Banana & Peanut Butter", veg: true, p: 18, c: 62, f: 12 },
      { id: "d5m2", slot: "Lunch", item: "2 Chapatis + Mess Rajma + Salad", veg: true, p: 22, c: 68, f: 8 },
      { id: "d5m3", slot: "Snack", item: "Roasted Makhana (30g) + Peanuts", veg: true, p: 9, c: 24, f: 9 },
      { id: "d5m4", slot: "Post-Workout", item: "Chicken Salad + Rice", veg: false, vegAlt: "Paneer & Kala Chana Bowl", p: 34, c: 38, f: 10 },
      { id: "d5m5", slot: "Dinner", item: "Brown Rice + Double Toor Dal", veg: true, p: 22, c: 58, f: 6 },
    ],
    6: [
      { id: "d6m1", slot: "Breakfast", item: "Khaman Dhokla + Curd", veg: true, p: 14, c: 48, f: 8 },
      { id: "d6m2", slot: "Lunch", item: "2 Chapatis + Palak Paneer + Raita", veg: true, p: 28, c: 52, f: 16 },
      { id: "d6m3", slot: "Post-Workout", item: "Chickpea Salad + Rice", veg: true, p: 20, c: 54, f: 7 },
      { id: "d6m4", slot: "Dinner", item: "Veg Curry + Brown Rice + Milk", veg: true, p: 18, c: 62, f: 9 },
    ],
    7: [
      { id: "d7m1", slot: "Breakfast", item: "3 Moong Dal Chillas + Paneer Filling", veg: true, p: 26, c: 44, f: 11 },
      { id: "d7m2", slot: "Lunch", item: "Hostel Veg Pulao + Boondi Raita + Dal", veg: true, p: 18, c: 78, f: 12 },
      { id: "d7m3", slot: "Snack", item: "Roasted Kala Chana (40g)", veg: true, p: 9, c: 24, f: 3 },
      { id: "d7m4", slot: "Post-Workout", item: "4 Egg Bhurji + 2 Toast", veg: false, vegAlt: "150g Paneer Bhurji + 2 Toast", p: 28, c: 32, f: 15 },
      { id: "d7m5", slot: "Dinner", item: "Light Khichdi + Curd", veg: true, p: 16, c: 52, f: 7 },
    ],
  };

  function getDietSummary() {
    const ds = loadJSON(DIET_LOG_KEY, { activeDay: 1, eaten: {}, swapped: {}, vegOnly: profile.pref === "veg", customByDay: {} });
    const day = ds.activeDay || 1;
    let kcal = 0, pro = 0, carb = 0, fat = 0;
    (DIET_PLAN[day] || []).forEach((m) => {
      if (!ds.eaten?.[m.id]) return;
      const swapped = Boolean(ds.swapped?.[m.id]);
      const vegAdapted = ds.vegOnly && !m.veg && m.vegAlt;
      const p = swapped && m.swap ? m.swap.p : (vegAdapted ? Math.max(18, m.p - 4) : m.p);
      const c = swapped && m.swap ? m.swap.c : m.c;
      const f = swapped && m.swap ? m.swap.f : m.f;
      kcal += p * 4 + c * 4 + f * 9;
      pro += p; carb += c; fat += f;
    });
    ((ds.customByDay && ds.customByDay[day]) || []).forEach((cf) => {
      kcal += cf.p * 4 + cf.c * 4 + cf.f * 9;
      pro += cf.p; carb += cf.c; fat += cf.f;
    });
    return { day, kcal, pro, carb, fat };
  }

  function getExerciseSummary() {
    const logs = loadJSON(EX_LOG_KEY, {});
    const doneCount = Object.values(logs).filter((x) => x && x.done).length;
    return { doneCount, logs };
  }

  // ---------------- PAGE 1: CALCULATOR ----------------
  function drawProjectionChart() {
    const canvas = document.getElementById("traj-chart");
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    const m = computeMetrics(profile);
    const w = canvas.width, h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    const styles = getComputedStyle(root);
    const lineColor = styles.getPropertyValue("--line").trim() || "#dfe3dd";
    const accent = styles.getPropertyValue("--accent").trim() || "#d9381e";
    const muted = styles.getPropertyValue("--muted").trim() || "#555e65";

    const pts = [];
    for (let wk = 0; wk <= 8; wk++) pts.push(Number((profile.weight + (m.delta8w * wk) / 8).toFixed(2)));
    const minW = Math.min(...pts) - 1.5;
    const maxW = Math.max(...pts) + 1.5;
    const padL = 42, padR = 18, padT = 18, padB = 26;
    const pw = w - padL - padR, ph = h - padT - padB;

    ctx.strokeStyle = lineColor;
    ctx.lineWidth = 1;
    for (let i = 0; i <= 3; i++) {
      const y = padT + (ph * i) / 3;
      ctx.beginPath(); ctx.moveTo(padL, y); ctx.lineTo(w - padR, y); ctx.stroke();
      ctx.fillStyle = muted;
      ctx.font = "11px JetBrains Mono, monospace";
      ctx.fillText(`${(maxW - ((maxW - minW) * i) / 3).toFixed(1)}`, 4, y + 4);
    }

    ctx.beginPath();
    pts.forEach((v, i) => {
      const x = padL + (i / 8) * pw;
      const y = padT + ((maxW - v) / Math.max(0.5, maxW - minW)) * ph;
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    });
    ctx.strokeStyle = accent;
    ctx.lineWidth = 2.8;
    ctx.stroke();

    pts.forEach((v, i) => {
      const x = padL + (i / 8) * pw;
      const y = padT + ((maxW - v) / Math.max(0.5, maxW - minW)) * ph;
      ctx.fillStyle = accent;
      ctx.beginPath(); ctx.arc(x, y, 4, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = muted;
      ctx.font = "10px JetBrains Mono, monospace";
      ctx.fillText(`W${i}`, x - 7, h - 7);
    });
  }

  function initHomePage() {
    const map = { "bio-age": "age", "bio-sex": "sex", "bio-height": "height", "bio-weight": "weight", "bio-activity": "activity", "bio-goal": "goal", "bio-pref": "pref" };
    Object.entries(map).forEach(([id, key]) => {
      const el = document.getElementById(id);
      if (!el) return;
      el.value = String(profile[key]);
      el.addEventListener("input", () => {
        profile[key] = el.type === "number" || key === "activity" ? Number(el.value) : el.value;
        saveJSON(PROFILE_KEY, profile);
        updateHomeOutputs();
      });
    });

    const updateHomeOutputs = () => {
      const m = computeMetrics(profile);
      const dietNow = getDietSummary();
      const exNow = getExerciseSummary();
      document.getElementById("out-bmr").textContent = `${m.bmr} kcal`;
      document.getElementById("out-tdee").textContent = `${m.tdee} kcal`;
      document.getElementById("out-water").textContent = `${m.waterL} L`;
      document.getElementById("out-logged").textContent = `${dietNow.kcal} kcal`;
      document.getElementById("out-logged-sub").textContent = `${dietNow.pro}g protein · ${exNow.doneCount} exercises logged`;

      document.getElementById("hero-kcal").textContent = String(m.targetKcal);
      document.getElementById("hero-pro").textContent = `${m.proteinG}g`;
      document.getElementById("hero-carb").textContent = `${m.carbsG}g`;
      document.getElementById("hero-fat").textContent = `${m.fatG}g`;

      const bmiCat = m.bmi < 18.5 ? "Underweight" : m.bmi < 25 ? "Healthy" : m.bmi < 30 ? "Overweight" : "High";
      document.getElementById("bmi-pill").textContent = `BMI ${m.bmi} \u00B7 ${bmiCat}`;
      document.getElementById("pace-tag").textContent = profile.goal === "cut" ? `${m.delta8w} kg / 8w` : profile.goal === "bulk" ? `+${m.delta8w} kg / 8w` : "Maintenance";

      const C = 289;
      const tot = m.proteinG * 4 + m.carbsG * 4 + m.fatG * 9;
      const pF = (m.proteinG * 4) / tot, cF = (m.carbsG * 4) / tot, fF = (m.fatG * 9) / tot;
      document.getElementById("ring-p")?.setAttribute("stroke-dasharray", `${(C * pF).toFixed(1)} ${C}`);
      document.getElementById("ring-c")?.setAttribute("stroke-dasharray", `${(C * cF).toFixed(1)} ${C}`);
      document.getElementById("ring-c")?.setAttribute("stroke-dashoffset", `-${(C * pF).toFixed(1)}`);
      document.getElementById("ring-f")?.setAttribute("stroke-dasharray", `${(C * fF).toFixed(1)} ${C}`);
      document.getElementById("ring-f")?.setAttribute("stroke-dashoffset", `-${(C * (pF + cF)).toFixed(1)}`);
      drawProjectionChart();
    };
    updateHomeOutputs();
  }

  // ---------------- PAGE 2: DIET & FOOD LOG ----------------
  function initDietPage() {
    const metrics = computeMetrics(profile);
    let ds = loadJSON(DIET_LOG_KEY, null) || { activeDay: 1, eaten: {}, swapped: {}, vegOnly: profile.pref === "veg", customByDay: {} };
    if (!ds.customByDay) ds.customByDay = {};
    let activeDay = ds.activeDay || 1;
    const saveDiet = () => { ds.activeDay = activeDay; saveJSON(DIET_LOG_KEY, ds); };

    const banner = document.getElementById("diet-target-banner");
    const vegBtn = document.getElementById("diet-veg-toggle");
    if (banner) banner.textContent = `Target: ${metrics.targetKcal} kcal \u00B7 ${metrics.proteinG}g P \u00B7 ${metrics.carbsG}g C \u00B7 ${metrics.fatG}g F`;
    if (vegBtn) vegBtn.textContent = ds.vegOnly ? "Mode: Vegetarian Only" : "Mode: All Meals";

    vegBtn?.addEventListener("click", () => {
      ds.vegOnly = !ds.vegOnly;
      vegBtn.textContent = ds.vegOnly ? "Mode: Vegetarian Only" : "Mode: All Meals";
      saveDiet();
      renderDayMeals();
    });

    document.getElementById("diet-reset-btn")?.addEventListener("click", () => {
      ds.eaten = {};
      ds.customByDay[activeDay] = [];
      saveDiet();
      renderDayMeals();
      showToast("Reset logged meals for today");
    });

    document.getElementById("quick-foods")?.addEventListener("click", (e) => {
      const btn = e.target.closest(".qfood-btn");
      if (!btn) return;
      ds.customByDay[activeDay] = ds.customByDay[activeDay] || [];
      ds.customByDay[activeDay].push({
        id: `cf_${Date.now().toString(36)}`,
        name: btn.dataset.name,
        p: Number(btn.dataset.p),
        c: Number(btn.dataset.c),
        f: Number(btn.dataset.f),
      });
      saveDiet();
      renderDayMeals();
      showToast(`Logged ${btn.dataset.name}`);
    });

    document.getElementById("custom-food-form")?.addEventListener("submit", (e) => {
      e.preventDefault();
      const name = document.getElementById("cf-name").value.trim();
      const p = Number(document.getElementById("cf-p").value) || 0;
      const c = Number(document.getElementById("cf-c").value) || 0;
      const f = Number(document.getElementById("cf-f").value) || 0;
      if (!name) return;
      ds.customByDay[activeDay] = ds.customByDay[activeDay] || [];
      ds.customByDay[activeDay].push({ id: `cf_${Date.now().toString(36)}`, name, p, c, f });
      saveDiet();
      e.target.reset();
      renderDayMeals();
      showToast(`Logged ${name}`);
    });

    // Grocery aggregation
    const gPanel = document.getElementById("grocery-panel");
    const gItems = document.getElementById("grocery-items");
    document.getElementById("diet-grocery-btn")?.addEventListener("click", () => {
      const counts = new Map();
      Object.values(DIET_PLAN).flat().forEach((m) => {
        const text = ds.vegOnly && !m.veg && m.vegAlt ? m.vegAlt : m.item;
        text.split("+").map((x) => x.trim().replace(/\([^)]*\)/g, "").trim()).forEach((ing) => {
          if (ing) counts.set(ing, (counts.get(ing) || 0) + 1);
        });
      });
      gItems.innerHTML = [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 18).map(([k, n]) => `<span class="chip">${esc(k)} &times;${n}</span>`).join("");
      gPanel.hidden = false;
    });
    document.getElementById("close-grocery")?.addEventListener("click", () => { gPanel.hidden = true; });

    const tabsEl = document.getElementById("day-tabs");
    const renderTabs = () => {
      tabsEl.innerHTML = "";
      for (let d = 1; d <= 7; d++) {
        const b = document.createElement("button");
        b.type = "button";
        b.className = `pill${d === activeDay ? " active" : ""}`;
        b.textContent = `Day ${d}`;
        b.addEventListener("click", () => { activeDay = d; saveDiet(); renderTabs(); renderDayMeals(); });
        tabsEl.appendChild(b);
      }
    };

    const customListEl = document.getElementById("custom-food-list");
    const mealListEl = document.getElementById("meal-list");

    const renderDayMeals = () => {
      let logK = 0, logP = 0, logC = 0, logF = 0;

      // Render custom logged foods
      const customs = ds.customByDay[activeDay] || [];
      customListEl.innerHTML = "";
      customs.forEach((cf) => {
        const kcal = cf.p * 4 + cf.c * 4 + cf.f * 9;
        logK += kcal; logP += cf.p; logC += cf.c; logF += cf.f;
        const row = document.createElement("article");
        row.className = "meal-card eaten";
        row.innerHTML = `
          <div>
            <div style="display:flex;align-items:center;gap:0.45rem;">
              <span class="status-badge">Custom Food</span>
              <strong>${esc(cf.name)}</strong>
            </div>
            <div class="chips">
              <span class="chip">${kcal} kcal</span>
              <span class="chip">P: ${cf.p}g</span>
              <span class="chip">C: ${cf.c}g</span>
              <span class="chip">F: ${cf.f}g</span>
            </div>
          </div>
          <button type="button" class="btn btn-xs btn-secondary" data-rm-cf="${esc(cf.id)}">Remove</button>
        `;
        row.querySelector("[data-rm-cf]").addEventListener("click", () => {
          ds.customByDay[activeDay] = customs.filter((x) => x.id !== cf.id);
          saveDiet();
          renderDayMeals();
        });
        customListEl.appendChild(row);
      });

      mealListEl.innerHTML = "";
      (DIET_PLAN[activeDay] || []).forEach((raw) => {
        const isSwapped = Boolean(ds.swapped[raw.id]);
        const vegAdapted = ds.vegOnly && !raw.veg && raw.vegAlt;
        const name = vegAdapted ? raw.vegAlt : (isSwapped && raw.swap ? raw.swap.item : raw.item);
        const p = isSwapped && raw.swap ? raw.swap.p : (vegAdapted ? Math.max(18, raw.p - 4) : raw.p);
        const c = isSwapped && raw.swap ? raw.swap.c : raw.c;
        const f = isSwapped && raw.swap ? raw.swap.f : raw.f;
        const kcal = p * 4 + c * 4 + f * 9;
        const eaten = Boolean(ds.eaten[raw.id]);
        if (eaten) { logK += kcal; logP += p; logC += c; logF += f; }

        const card = document.createElement("article");
        card.className = `meal-card${eaten ? " eaten" : ""}`;
        card.innerHTML = `
          <div>
            <div style="display:flex;align-items:center;gap:0.45rem;flex-wrap:wrap;">
              <span class="status-badge">${esc(raw.slot)}</span>
              <strong>${esc(name)}</strong>
            </div>
            <div class="chips">
              <span class="chip">${kcal} kcal</span>
              <span class="chip">P: ${p}g</span>
              <span class="chip">C: ${c}g</span>
              <span class="chip">F: ${f}g</span>
            </div>
          </div>
          <div class="btn-row"></div>
        `;
        const btns = card.querySelector(".btn-row");
        if (raw.swap) {
          const sw = document.createElement("button");
          sw.type = "button";
          sw.className = "btn btn-xs btn-secondary";
          sw.textContent = isSwapped ? "Original" : "Swap Alt";
          sw.addEventListener("click", () => { ds.swapped[raw.id] = !ds.swapped[raw.id]; saveDiet(); renderDayMeals(); });
          btns.appendChild(sw);
        }
        const eat = document.createElement("button");
        eat.type = "button";
        eat.className = eaten ? "btn btn-xs btn-primary" : "btn btn-xs btn-secondary";
        eat.textContent = eaten ? "Logged \u2713" : "Log Meal";
        eat.addEventListener("click", () => { ds.eaten[raw.id] = !ds.eaten[raw.id]; saveDiet(); renderDayMeals(); });
        btns.appendChild(eat);
        mealListEl.appendChild(card);
      });

      const setBar = (tId, bId, val, max, unit) => {
        document.getElementById(tId).textContent = `${val} / ${max}${unit}`;
        document.getElementById(bId).style.width = `${Math.min(100, Math.round((val / Math.max(1, max)) * 100))}%`;
      };
      setBar("p-kcal", "bar-kcal", logK, metrics.targetKcal, "");
      setBar("p-pro", "bar-pro", logP, metrics.proteinG, "g");
      setBar("p-carb", "bar-carb", logC, metrics.carbsG, "g");
      setBar("p-fat", "bar-fat", logF, metrics.fatG, "g");
    };

    renderTabs();
    renderDayMeals();
  }

  // ---------------- PAGE 3: EXERCISE & 1RM ----------------
  const SPLITS = {
    "3day": {
      1: [
        { id: "x3d1e1", name: "Dumbbell Squats", muscle: "Quads", sets: 3, defKg: 35, defReps: 8 },
        { id: "x3d1e2", name: "Standing Shoulder Press", muscle: "Shoulders", sets: 3, defKg: 24, defReps: 8 },
        { id: "x3d1e3", name: "Dumbbell Lunges", muscle: "Quads", sets: 2, defKg: 20, defReps: 10 },
        { id: "x3d1e4", name: "Romanian Deadlift", muscle: "Hamstrings", sets: 3, defKg: 40, defReps: 8 },
      ],
      2: [
        { id: "x3d2e1", name: "Dumbbell Bench Press", muscle: "Chest", sets: 3, defKg: 40, defReps: 8 },
        { id: "x3d2e2", name: "Bent-Over Rows", muscle: "Back", sets: 3, defKg: 42, defReps: 8 },
        { id: "x3d2e3", name: "Dumbbell Chest Fly", muscle: "Chest", sets: 3, defKg: 18, defReps: 10 },
        { id: "x3d2e4", name: "One-Arm Dumbbell Row", muscle: "Back", sets: 3, defKg: 22, defReps: 8 },
      ],
      3: [
        { id: "x3d3e1", name: "Alternating Biceps Curls", muscle: "Arms", sets: 3, defKg: 18, defReps: 10 },
        { id: "x3d3e2", name: "Overhead Triceps Extension", muscle: "Arms", sets: 3, defKg: 20, defReps: 10 },
        { id: "x3d3e3", name: "Bench Dips", muscle: "Arms", sets: 2, defKg: 35, defReps: 12 },
        { id: "x3d3e4", name: "Plank Hold / Core", muscle: "Core", sets: 3, defKg: 0, defReps: 45 },
      ],
    },
    "4day": {
      1: [
        { id: "x4d1e1", name: "Barbell Bench Press", muscle: "Chest", sets: 4, defKg: 60, defReps: 8 },
        { id: "x4d1e2", name: "Barbell Bent Rows", muscle: "Back", sets: 3, defKg: 55, defReps: 8 },
        { id: "x4d1e3", name: "Seated Dumbbell Press", muscle: "Shoulders", sets: 3, defKg: 32, defReps: 10 },
        { id: "x4d1e4", name: "Pullups / Lat Pulldown", muscle: "Back", sets: 3, defKg: 55, defReps: 10 },
      ],
      2: [
        { id: "x4d2e1", name: "Barbell Back Squats", muscle: "Quads", sets: 4, defKg: 80, defReps: 8 },
        { id: "x4d2e2", name: "Leg Press", muscle: "Quads", sets: 3, defKg: 110, defReps: 10 },
        { id: "x4d2e3", name: "Walking Lunges", muscle: "Quads", sets: 3, defKg: 24, defReps: 12 },
      ],
      3: [
        { id: "x4d3e1", name: "Overhead Barbell Press", muscle: "Shoulders", sets: 4, defKg: 42, defReps: 8 },
        { id: "x4d3e2", name: "Incline Dumbbell Press", muscle: "Chest", sets: 3, defKg: 44, defReps: 10 },
        { id: "x4d3e3", name: "Seated Cable Rows", muscle: "Back", sets: 3, defKg: 52, defReps: 12 },
        { id: "x4d3e4", name: "Barbell Curls", muscle: "Arms", sets: 3, defKg: 25, defReps: 12 },
      ],
      4: [
        { id: "x4d4e1", name: "Conventional Deadlift", muscle: "Hamstrings", sets: 4, defKg: 100, defReps: 6 },
        { id: "x4d4e2", name: "Hip Thrusts", muscle: "Hamstrings", sets: 3, defKg: 85, defReps: 10 },
        { id: "x4d4e3", name: "Lying Leg Curls", muscle: "Hamstrings", sets: 3, defKg: 40, defReps: 12 },
        { id: "x4d4e4", name: "Hanging Leg Raises", muscle: "Core", sets: 4, defKg: 0, defReps: 15 },
      ],
    },
  };

  function initExercisePage() {
    let split = "3day";
    let day = 1;
    let exLogs = loadJSON(EX_LOG_KEY, {});
    let customEx = loadJSON(CUSTOM_EX_KEY, {});
    const saveEx = () => saveJSON(EX_LOG_KEY, exLogs);
    const saveCustom = () => saveJSON(CUSTOM_EX_KEY, customEx);

    const wtIn = document.getElementById("calc-wt");
    const repsIn = document.getElementById("calc-reps");
    const rmOut = document.getElementById("ex-1rm-val");
    const rmSub = document.getElementById("ex-1rm-sub");
    const zonesEl = document.getElementById("rm-zones");

    const update1RM = () => {
      const w = Number(wtIn?.value) || 0;
      const r = Math.max(1, Number(repsIn?.value) || 1);
      const oneRm = r === 1 ? w : w * (1 + r / 30);
      if (rmOut) rmOut.textContent = `${oneRm.toFixed(1)} kg`;
      if (rmSub) rmSub.textContent = `85% working load: ${(oneRm * 0.85).toFixed(1)} kg`;
      if (zonesEl) {
        zonesEl.innerHTML = [
          { label: "Max Strength (90%)", kg: oneRm * 0.9, reps: "3–4 reps" },
          { label: "Heavy Working (85%)", kg: oneRm * 0.85, reps: "5–6 reps" },
          { label: "Hypertrophy (75%)", kg: oneRm * 0.75, reps: "8–12 reps" },
          { label: "Endurance (65%)", kg: oneRm * 0.65, reps: "15+ reps" },
        ].map((z) => `<div class="m-item"><span>${z.label}</span><strong class="mono">${z.kg.toFixed(1)} kg (${z.reps})</strong></div>`).join("");
      }
    };
    wtIn?.addEventListener("input", update1RM);
    repsIn?.addEventListener("input", update1RM);
    update1RM();

    // Rest timer
    let baseRest = 90, remRest = 90, restTick = null;
    const restVal = document.getElementById("rest-timer-val");
    const restStart = document.getElementById("rest-start");
    const restToggle = document.getElementById("rest-toggle-dur");
    const drawRest = () => {
      restVal.textContent = `${String(Math.floor(remRest / 60)).padStart(2, "0")}:${String(remRest % 60).padStart(2, "0")}`;
    };
    restToggle?.addEventListener("click", () => {
      baseRest = baseRest === 90 ? 60 : baseRest === 60 ? 120 : 90;
      remRest = baseRest;
      restToggle.textContent = `${baseRest === 90 ? 60 : baseRest === 60 ? 120 : 90}s`;
      restStart.textContent = restTick ? "Pause" : `Start ${baseRest}s`;
      drawRest();
    });
    restStart?.addEventListener("click", () => {
      if (restTick) { clearInterval(restTick); restTick = null; restStart.textContent = `Resume ${remRest}s`; return; }
      restStart.textContent = "Pause";
      restTick = setInterval(() => {
        remRest--;
        if (remRest <= 0) {
          clearInterval(restTick); restTick = null; remRest = baseRest;
          restStart.textContent = `Start ${baseRest}s`;
          showToast("Rest done — start next set");
        }
        drawRest();
      }, 1000);
    });
    document.getElementById("rest-reset")?.addEventListener("click", () => {
      clearInterval(restTick); restTick = null; remRest = baseRest;
      restStart.textContent = `Start ${baseRest}s`;
      drawRest();
    });

    const getDayList = (sp, d) => [...(SPLITS[sp][d] || []), ...(customEx[`${sp}_${d}`] || [])];

    const renderMuscleAndVolume = () => {
      let totalVol = 0;
      const groups = new Map();
      Object.keys(SPLITS[split]).forEach((dKey) => {
        getDayList(split, Number(dKey)).forEach((ex) => {
          groups.set(ex.muscle, (groups.get(ex.muscle) || 0) + ex.sets);
          const lg = exLogs[ex.id] || { kg: ex.defKg, reps: ex.defReps, done: false };
          if (lg.done) totalVol += ex.sets * (Number(lg.kg) || 0) * (Number(lg.reps) || 0);
        });
      });
      document.getElementById("ex-total-vol").textContent = `${totalVol.toLocaleString()} kg`;
      const maxS = Math.max(...groups.values(), 1);
      document.getElementById("muscle-bars").innerHTML = [...groups.entries()].map(([m, s]) => `
        <div class="mb-row">
          <span>${esc(m)}</span>
          <div class="track"><div class="fill" style="width:${Math.round((s / maxS) * 100)}%;background:var(--accent);"></div></div>
          <span class="mono muted">${s}s</span>
        </div>
      `).join("");
    };

    const renderDayTabs = () => {
      const container = document.getElementById("workout-day-tabs");
      container.innerHTML = "";
      Object.keys(SPLITS[split]).forEach((d) => {
        const b = document.createElement("button");
        b.type = "button";
        b.className = `pill${Number(d) === day ? " active" : ""}`;
        b.textContent = `Day ${d}`;
        b.addEventListener("click", () => { day = Number(d); renderDayTabs(); renderList(); });
        container.appendChild(b);
      });
    };

    const renderList = () => {
      const list = document.getElementById("ex-list");
      list.innerHTML = "";
      getDayList(split, day).forEach((ex) => {
        const lg = exLogs[ex.id] || { kg: ex.defKg, reps: ex.defReps, done: false };
        const card = document.createElement("article");
        card.className = `ex-card${lg.done ? " done" : ""}`;
        card.innerHTML = `
          <div>
            <strong>${esc(ex.name)}</strong>
            <div class="chips">
              <span class="chip">${esc(ex.muscle)}</span>
              <span class="chip">${ex.sets} sets</span>
            </div>
          </div>
          <div class="ex-controls">
            <label class="muted">kg <input type="number" min="0" max="400" value="${lg.kg}" data-f="kg" /></label>
            <label class="muted">reps <input type="number" min="1" max="50" value="${lg.reps}" data-f="reps" /></label>
            <button type="button" class="btn btn-xs ${lg.done ? "btn-primary" : "btn-secondary"}" data-act="done">${lg.done ? "Done \u2713" : "Mark"}</button>
            ${ex.custom ? '<button type="button" class="btn btn-xs btn-secondary" data-act="rm">&times;</button>' : ""}
          </div>
        `;
        const persistRow = (upd) => { exLogs[ex.id] = { ...lg, ...upd }; saveEx(); renderMuscleAndVolume(); };
        card.querySelector('[data-f="kg"]').addEventListener("input", (e) => persistRow({ kg: Number(e.target.value) || 0 }));
        card.querySelector('[data-f="reps"]').addEventListener("input", (e) => persistRow({ reps: Number(e.target.value) || 1 }));
        card.querySelector('[data-act="done"]').addEventListener("click", () => {
          persistRow({ done: !lg.done, kg: Number(card.querySelector('[data-f="kg"]').value) || 0, reps: Number(card.querySelector('[data-f="reps"]').value) || 1 });
          renderList();
        });
        card.querySelector('[data-act="rm"]')?.addEventListener("click", () => {
          const key = `${split}_${day}`;
          customEx[key] = (customEx[key] || []).filter((x) => x.id !== ex.id);
          saveCustom();
          renderList();
          renderMuscleAndVolume();
        });
        list.appendChild(card);
      });
    };

    document.getElementById("split-tabs")?.addEventListener("click", (e) => {
      const b = e.target.closest(".pill");
      if (!b) return;
      split = b.dataset.split;
      day = 1;
      document.querySelectorAll("#split-tabs .pill").forEach((x) => x.classList.toggle("active", x === b));
      renderDayTabs();
      renderList();
      renderMuscleAndVolume();
    });

    document.getElementById("add-ex-form")?.addEventListener("submit", (e) => {
      e.preventDefault();
      const name = document.getElementById("ax-name").value.trim();
      const muscle = document.getElementById("ax-muscle").value;
      const sets = Math.max(1, Number(document.getElementById("ax-sets").value) || 3);
      const defKg = Number(document.getElementById("ax-kg").value) || 0;
      if (!name) return;
      const key = `${split}_${day}`;
      customEx[key] = customEx[key] || [];
      customEx[key].push({ id: `cx_${Date.now().toString(36)}`, name, muscle, sets, defKg, defReps: 10, custom: true });
      saveCustom();
      document.getElementById("ax-name").value = "";
      renderList();
      renderMuscleAndVolume();
      showToast(`Added ${name}`);
    });

    renderDayTabs();
    renderList();
    renderMuscleAndVolume();
  }

  // ---------------- PAGE 4: SUMMARY & SHARE ----------------
  function initContactPage() {
    const m = computeMetrics(profile);
    const diet = getDietSummary();
    const ex = getExerciseSummary();

    const snap = document.getElementById("c-snapshot");
    if (snap) {
      snap.innerHTML = [
        ["Bodyweight & Height", `${profile.weight} kg · ${profile.height} cm (BMI ${m.bmi})`],
        ["Daily Target", `${m.targetKcal} kcal (${m.proteinG}g P / ${m.carbsG}g C / ${m.fatG}g F)`],
        ["Logged Today", `${diet.kcal} kcal · ${diet.pro}g protein (Day ${diet.day})`],
        ["Workouts Logged", `${ex.doneCount} exercises completed`],
      ].map(([k, v]) => `<div class="m-item"><span>${k}</span><strong class="mono">${v}</strong></div>`).join("");
    }

    const buildSummaryText = () => {
      const name = document.getElementById("c-name")?.value.trim() || "Abhay Yadav";
      const sleep = document.getElementById("c-sleep")?.value || "7.5";
      const focus = document.getElementById("c-focus")?.value || "Recomp";
      const notes = document.getElementById("c-notes")?.value.trim() || "None";
      return [
        `NutriFlex Check-In — ${name}`,
        `Focus: ${focus}`,
        `Stats: ${profile.weight} kg, ${profile.height} cm, BMI ${m.bmi}, Sleep ${sleep}h/night`,
        `Targets: ${m.targetKcal} kcal (P ${m.proteinG}g / C ${m.carbsG}g / F ${m.fatG}g)`,
        `Logged Today: ${diet.kcal} kcal (${diet.pro}g protein)`,
        `Exercises Done: ${ex.doneCount}`,
        `Notes: ${notes}`,
      ].join("\n");
    };

    const refreshPreview = () => {
      const pre = document.getElementById("c-preview");
      if (pre) pre.textContent = buildSummaryText();
    };
    ["c-name", "c-sleep", "c-focus", "c-notes"].forEach((id) => {
      document.getElementById(id)?.addEventListener("input", refreshPreview);
    });
    refreshPreview();

    document.getElementById("c-copy")?.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(buildSummaryText());
        showToast("Summary copied");
      } catch {
        showToast("Select and copy from preview");
      }
    });

    document.getElementById("c-email")?.addEventListener("click", () => {
      const sub = encodeURIComponent("NutriFlex Check-In Summary");
      const body = encodeURIComponent(buildSummaryText());
      window.location.href = `mailto:abhayyadav19955@gmail.com?subject=${sub}&body=${body}`;
    });

    document.getElementById("c-export")?.addEventListener("click", () => {
      const payload = { exportedAt: new Date().toISOString(), profile, metrics: m, dietLog: loadJSON(DIET_LOG_KEY, {}), exerciseLog: ex.logs };
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = "nutriflex-backup.json";
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1500);
    });
  }

  if (page === "home") initHomePage();
  else if (page === "diet") initDietPage();
  else if (page === "exercise") initExercisePage();
  else if (page === "contact") initContactPage();
})();

(() => {
  const PROFILE_KEY = "nutriflex_profile_v2";
  const DIET_LOG_KEY = "nutriflex_diet_log_v2";
  const EX_LOG_KEY = "nutriflex_ex_log_v2";
  const TICKETS_KEY = "nutriflex_tickets_v2";
  const THEME_KEY = "nutriflex_theme_v2";

  const root = document.documentElement;
  const page = document.body?.getAttribute("data-page") || "home";
  const toastEl = document.getElementById("toast");

  const showToast = (msg) => {
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.hidden = false;
    clearTimeout(showToast._t);
    showToast._t = setTimeout(() => { toastEl.hidden = true; }, 2200);
  };

  const loadProfile = () => {
    try {
      const p = JSON.parse(localStorage.getItem(PROFILE_KEY) || "null");
      if (p && p.weight) return p;
    } catch {}
    return { age: 21, sex: "male", height: 175, weight: 68, activity: 1.55, goal: "recomp", pref: "all" };
  };

  let profile = loadProfile();
  const saveProfile = () => {
    try { localStorage.setItem(PROFILE_KEY, JSON.stringify(profile)); } catch {}
  };

  const computeMetrics = (p) => {
    const base = 10 * p.weight + 6.25 * p.height - 5 * p.age + (p.sex === "male" ? 5 : -161);
    const bmr = Math.round(base);
    const tdee = Math.round(bmr * Number(p.activity || 1.55));
    const delta = p.goal === "cut" ? -450 : p.goal === "bulk" ? 320 : 0;
    const targetKcal = Math.max(1300, tdee + delta);
    const proteinG = Math.round(p.weight * (p.goal === "cut" ? 2.0 : 1.8));
    const fatG = Math.round((targetKcal * 0.25) / 9);
    const carbsG = Math.max(80, Math.round((targetKcal - proteinG * 4 - fatG * 9) / 4));
    const hM = p.height / 100;
    const bmi = Number((p.weight / (hM * hM)).toFixed(1));
    const waterL = Number((p.weight * 0.042 + (Number(p.activity) >= 1.55 ? 0.5 : 0.2)).toFixed(1));
    const delta8w = Number((((delta * 56 * 0.85) / 7700)).toFixed(1));
    return { bmr, tdee, targetKcal, proteinG, carbsG, fatG, bmi, waterL, delta8w, deltaDaily: delta };
  };

  // Theme Toggle
  const themeBtn = document.getElementById("theme-toggle");
  const themeIcon = document.getElementById("theme-icon");
  const applyTheme = (t) => {
    root.setAttribute("data-theme", t);
    if (themeIcon) themeIcon.textContent = t === "dark" ? "\u263E" : "\u2600";
    try { localStorage.setItem(THEME_KEY, t); } catch {}
    if (page === "home") drawProjectionChart();
  };
  applyTheme((() => { try { return localStorage.getItem(THEME_KEY); } catch { return null; } })() || "dark");
  themeBtn?.addEventListener("click", () => {
    applyTheme(root.getAttribute("data-theme") === "dark" ? "light" : "dark");
  });

  // ---------------- PAGE 1: HOME (Metabolic Lab) ----------------
  function drawProjectionChart() {
    const canvas = document.getElementById("traj-chart");
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    const m = computeMetrics(profile);
    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    const styles = getComputedStyle(root);
    const lineColor = styles.getPropertyValue("--line").trim() || "rgba(148,179,167,0.2)";
    const accent = styles.getPropertyValue("--accent").trim() || "#10b981";
    const accent2 = styles.getPropertyValue("--accent-2").trim() || "#a3e635";
    const muted = styles.getPropertyValue("--muted").trim() || "#8fa69d";

    const pts = [];
    for (let wk = 0; wk <= 8; wk++) {
      pts.push(Number((profile.weight + (m.delta8w * wk) / 8).toFixed(2)));
    }
    const minW = Math.min(...pts) - 1.5;
    const maxW = Math.max(...pts) + 1.5;

    const padL = 42, padR = 20, padT = 20, padB = 28;
    const pw = w - padL - padR;
    const ph = h - padT - padB;

    ctx.strokeStyle = lineColor;
    ctx.lineWidth = 1;
    for (let i = 0; i <= 3; i++) {
      const y = padT + (ph * i) / 3;
      ctx.beginPath();
      ctx.moveTo(padL, y);
      ctx.lineTo(w - padR, y);
      ctx.stroke();
      const label = (maxW - ((maxW - minW) * i) / 3).toFixed(1);
      ctx.fillStyle = muted;
      ctx.font = "11px JetBrains Mono, monospace";
      ctx.fillText(label, 4, y + 4);
    }

    ctx.beginPath();
    pts.forEach((val, i) => {
      const x = padL + (i / 8) * pw;
      const y = padT + ((maxW - val) / Math.max(0.5, maxW - minW)) * ph;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    const grad = ctx.createLinearGradient(padL, 0, w - padR, 0);
    grad.addColorStop(0, accent);
    grad.addColorStop(1, accent2);
    ctx.strokeStyle = grad;
    ctx.lineWidth = 3;
    ctx.stroke();

    pts.forEach((val, i) => {
      const x = padL + (i / 8) * pw;
      const y = padT + ((maxW - val) / Math.max(0.5, maxW - minW)) * ph;
      ctx.fillStyle = accent2;
      ctx.beginPath();
      ctx.arc(x, y, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = muted;
      ctx.font = "10px JetBrains Mono, monospace";
      ctx.fillText(`W${i}`, x - 7, h - 8);
    });
  }

  function initHomePage() {
    const map = {
      "bio-age": "age",
      "bio-sex": "sex",
      "bio-height": "height",
      "bio-weight": "weight",
      "bio-activity": "activity",
      "bio-goal": "goal",
      "bio-pref": "pref",
    };

    Object.entries(map).forEach(([id, key]) => {
      const el = document.getElementById(id);
      if (!el) return;
      el.value = String(profile[key]);
      el.addEventListener("input", () => {
        profile[key] = el.type === "number" || key === "activity" ? Number(el.value) : el.value;
        saveProfile();
        updateHomeOutputs();
      });
    });

    const updateHomeOutputs = () => {
      const m = computeMetrics(profile);
      document.getElementById("out-bmr").textContent = `${m.bmr} kcal`;
      document.getElementById("out-tdee").textContent = `${m.tdee} kcal`;
      document.getElementById("out-water").textContent = `${m.waterL} L`;
      document.getElementById("out-delta").textContent = `${m.delta8w > 0 ? "+" : ""}${m.delta8w} kg`;
      document.getElementById("out-goal-note").textContent =
        profile.goal === "cut" ? "Steady fat-loss deficit (-450 kcal)" : profile.goal === "bulk" ? "Controlled lean hypertrophy (+320 kcal)" : "Body recomposition equilibrium";

      document.getElementById("hero-kcal").textContent = String(m.targetKcal);
      document.getElementById("hero-pro").textContent = `${m.proteinG}g`;
      document.getElementById("hero-carb").textContent = `${m.carbsG}g`;
      document.getElementById("hero-fat").textContent = `${m.fatG}g`;

      const bmiCat = m.bmi < 18.5 ? "Underweight" : m.bmi < 25 ? "Optimal" : m.bmi < 30 ? "Elevated" : "High";
      document.getElementById("bmi-pill").textContent = `BMI ${m.bmi} \u2022 ${bmiCat}`;

      // Update SVG Donut Segments (circumference ~ 289)
      const C = 289;
      const totCal = m.proteinG * 4 + m.carbsG * 4 + m.fatG * 9;
      const pFrac = (m.proteinG * 4) / totCal;
      const cFrac = (m.carbsG * 4) / totCal;
      const fFrac = (m.fatG * 9) / totCal;

      const rP = document.getElementById("ring-p");
      const rC = document.getElementById("ring-c");
      const rF = document.getElementById("ring-f");
      if (rP && rC && rF) {
        rP.setAttribute("stroke-dasharray", `${(C * pFrac).toFixed(1)} ${C}`);
        rP.setAttribute("stroke-dashoffset", "0");
        rC.setAttribute("stroke-dasharray", `${(C * cFrac).toFixed(1)} ${C}`);
        rC.setAttribute("stroke-dashoffset", `-${(C * pFrac).toFixed(1)}`);
        rF.setAttribute("stroke-dasharray", `${(C * fFrac).toFixed(1)} ${C}`);
        rF.setAttribute("stroke-dashoffset", `-${(C * (pFrac + cFrac)).toFixed(1)}`);
      }
      drawProjectionChart();
    };

    updateHomeOutputs();
  }

  // ---------------- PAGE 2: 7-DAY DIET PLANNER ----------------
  const DIET_PLAN = {
    1: [
      { id: "d1m1", slot: "Early Morning", item: "Lukewarm Water + Roasted Flaxseed", veg: true, p: 4, c: 5, f: 7, swap: { item: "Warm Lemon Water + 5 Soaked Almonds", p: 3, c: 3, f: 6 } },
      { id: "d1m2", slot: "Breakfast", item: "Chia Seed Pudding with Nuts & Seasonal Fruit", veg: true, p: 14, c: 48, f: 14, swap: { item: "2 Moong Dal Chillas + Mint Chutney", p: 18, c: 42, f: 8 } },
      { id: "d1m3", slot: "Mid Meal", item: "Sprouted Moong & Chana Salad Bowl", veg: true, p: 16, c: 34, f: 3 },
      { id: "d1m4", slot: "Lunch", item: "Rajmah + Steamed Rice + Curd + Fresh Salad", veg: true, p: 24, c: 76, f: 10 },
      { id: "d1m5", slot: "Pre-Workout", item: "Black Coffee + 1 Large Ripe Banana", veg: true, p: 2, c: 28, f: 0 },
      { id: "d1m6", slot: "Post-Workout", item: "150g Sauteed Paneer with Bell Peppers", veg: true, p: 28, c: 12, f: 18, swap: { item: "Whey Scoop (24g) + Oats Smoothie", p: 27, c: 30, f: 4 } },
      { id: "d1m7", slot: "Dinner", item: "Soy Chunks Stir-Fry + 2 Multigrain Chapatis + Curd", veg: true, p: 34, c: 54, f: 8 },
      { id: "d1m8", slot: "Bed Time", item: "250ml Warm Toned Milk", veg: true, p: 8, c: 12, f: 6 },
    ],
    2: [
      { id: "d2m1", slot: "Early Morning", item: "Lukewarm Water + Flaxseed", veg: true, p: 4, c: 5, f: 7 },
      { id: "d2m2", slot: "Breakfast", item: "Greek Yogurt / Hung Curd Parfait with Seeds", veg: true, p: 20, c: 32, f: 8 },
      { id: "d2m3", slot: "Mid Morning", item: "Handful of Almonds + Walnuts (25g)", veg: true, p: 5, c: 4, f: 14 },
      { id: "d2m4", slot: "Lunch", item: "Grilled Chicken Breast + Quinoa + Greens", veg: false, vegAlt: "150g Grilled Paneer + Brown Rice + Greens", p: 38, c: 52, f: 11 },
      { id: "d2m5", slot: "Evening Snack", item: "Chickpea Hummus with Carrot & Cucumber Sticks", veg: true, p: 10, c: 26, f: 8 },
      { id: "d2m6", slot: "Dinner", item: "High-Protein Besan Paneer Chilla + Toast", veg: true, p: 26, c: 48, f: 12 },
      { id: "d2m7", slot: "Bed Time", item: "Spiced Roasted Jeera Buttermilk", veg: true, p: 6, c: 8, f: 2 },
    ],
    3: [
      { id: "d3m1", slot: "Early Morning", item: "Lukewarm Water + Flaxseed", veg: true, p: 4, c: 5, f: 7 },
      { id: "d3m2", slot: "Breakfast", item: "Rolled Oats with Skim Milk, Berries & Nuts", veg: true, p: 16, c: 56, f: 11 },
      { id: "d3m3", slot: "Mid Morning", item: "Banana & Roasted Sattu Protein Shake", veg: true, p: 20, c: 42, f: 4 },
      { id: "d3m4", slot: "Lunch", item: "Thick Masoor Lentil Soup + Brown Rice + Salad", veg: true, p: 22, c: 72, f: 6 },
      { id: "d3m5", slot: "Pre-Workout", item: "Green Tea + Crisp Red Apple", veg: true, p: 1, c: 22, f: 0 },
      { id: "d3m6", slot: "Evening Snack", item: "120g Roasted Paneer Cubes + Cherry Tomatoes", veg: true, p: 22, c: 8, f: 15 },
      { id: "d3m7", slot: "Dinner", item: "Stir-Fried Tofu / Paneer + Quinoa Veggie Bowl", veg: true, p: 28, c: 48, f: 12 },
      { id: "d3m8", slot: "Bed Time", item: "Haldi (Turmeric) Warm Milk", veg: true, p: 8, c: 12, f: 6 },
    ],
    4: [
      { id: "d4m1", slot: "Early Morning", item: "Lukewarm Water + Flaxseed", veg: true, p: 4, c: 5, f: 7 },
      { id: "d4m2", slot: "Breakfast", item: "Rava Vegetable Upma + Fresh Curd", veg: true, p: 12, c: 58, f: 9 },
      { id: "d4m3", slot: "Mid Morning", item: "4 Walnut Halves + Green Tea", veg: true, p: 3, c: 3, f: 12 },
      { id: "d4m4", slot: "Lunch", item: "Grilled Fish Fillet + Brown Rice + Salad", veg: false, vegAlt: "160g Kadhai Tofu + Brown Rice + Salad", p: 34, c: 58, f: 10 },
      { id: "d4m5", slot: "Pre-Workout", item: "Fresh Coconut Water + 1 Sweet Orange", veg: true, p: 2, c: 24, f: 0 },
      { id: "d4m6", slot: "Post-Workout", item: "4 Egg White Omelette + 2 Whole Wheat Toast", veg: false, vegAlt: "Soya Bhurji (60g) + 2 Whole Wheat Toast", p: 26, c: 34, f: 8 },
      { id: "d4m7", slot: "Dinner", item: "Mixed Vegetable Stir-Fry + 2 Chapatis", veg: true, p: 14, c: 54, f: 9 },
      { id: "d4m8", slot: "Bed Time", item: "Cinnamon Infused Warm Milk", veg: true, p: 8, c: 12, f: 6 },
    ],
    5: [
      { id: "d5m1", slot: "Early Morning", item: "Lukewarm Water + Flaxseed", veg: true, p: 4, c: 5, f: 7 },
      { id: "d5m2", slot: "Breakfast", item: "High-Fiber Oats with Nuts & Banana", veg: true, p: 15, c: 58, f: 10 },
      { id: "d5m3", slot: "Mid Morning", item: "Apple Slices + 1 Tbsp Unsweetened Peanut Butter", veg: true, p: 6, c: 26, f: 9 },
      { id: "d5m4", slot: "Lunch", item: "2 Chapatis + Mess Rajmah + Kachumber Salad", veg: true, p: 22, c: 68, f: 8 },
      { id: "d5m5", slot: "Evening Snack", item: "Dry Roasted Fox Nuts (Makhana, 30g)", veg: true, p: 4, c: 22, f: 2 },
      { id: "d5m6", slot: "Post-Workout", item: "Grilled Chicken Salad + Quinoa", veg: false, vegAlt: "Roasted Paneer & Kala Chana Quinoa Bowl", p: 36, c: 38, f: 10 },
      { id: "d5m7", slot: "Dinner", item: "Brown Rice + Light Fish / Dal Curry + Greens", veg: false, vegAlt: "Brown Rice + Double Toor Dal + Greens", p: 26, c: 58, f: 8 },
      { id: "d5m8", slot: "Bed Time", item: "Turmeric Warm Milk", veg: true, p: 8, c: 12, f: 6 },
    ],
    6: [
      { id: "d6m1", slot: "Early Morning", item: "Lukewarm Water + Flaxseed", veg: true, p: 4, c: 5, f: 7 },
      { id: "d6m2", slot: "Breakfast", item: "Steamed Khaman Dhokla + Curd Dip", veg: true, p: 14, c: 48, f: 8 },
      { id: "d6m3", slot: "Mid Morning", item: "Mixed Almonds & Pumpkin Seeds (25g)", veg: true, p: 6, c: 5, f: 13 },
      { id: "d6m4", slot: "Lunch", item: "2 Chapatis + Palak Paneer + Cucumber Raita", veg: true, p: 28, c: 52, f: 16 },
      { id: "d6m5", slot: "Evening Snack", item: "Unsweetened Masala Chai + Roasted Peanuts", veg: true, p: 8, c: 14, f: 10 },
      { id: "d6m6", slot: "Post-Workout", item: "Boiled Chickpea Salad + Quinoa", veg: true, p: 20, c: 54, f: 7 },
      { id: "d6m7", slot: "Dinner", item: "Light Vegetable Curry + Brown Rice", veg: true, p: 14, c: 58, f: 8 },
      { id: "d6m8", slot: "Bed Time", item: "Turmeric Warm Milk", veg: true, p: 8, c: 12, f: 6 },
    ],
    7: [
      { id: "d7m1", slot: "Early Morning", item: "Lukewarm Water + Flaxseed", veg: true, p: 4, c: 5, f: 7 },
      { id: "d7m2", slot: "Breakfast", item: "3 Crispy Moong Dal Cheelas + Paneer Stuffing", veg: true, p: 26, c: 44, f: 11 },
      { id: "d7m3", slot: "Mid Morning", item: "Seasonal Fruit Bowl (Papaya, Pomegranate)", veg: true, p: 2, c: 30, f: 1 },
      { id: "d7m4", slot: "Lunch", item: "Hostel Veg Pulao / Biryani + Boondi Raita + Dal", veg: true, p: 18, c: 78, f: 12 },
      { id: "d7m5", slot: "Evening Snack", item: "Roasted Kala Chana (40g)", veg: true, p: 9, c: 24, f: 3 },
      { id: "d7m6", slot: "Post-Workout", item: "4 Egg Bhurji + 2 Multigrain Toast", veg: false, vegAlt: "150g Paneer Bhurji + 2 Multigrain Toast", p: 28, c: 32, f: 15 },
      { id: "d7m7", slot: "Dinner", item: "Quinoa & Grilled Broccoli/Mushroom Medley", veg: true, p: 16, c: 44, f: 8 },
    ],
  };

  function initDietPage() {
    const metrics = computeMetrics(profile);
    let activeDay = 1;
    let dietState = (() => {
      try {
        return JSON.parse(localStorage.getItem(DIET_LOG_KEY) || "null") || { eaten: {}, swapped: {}, vegOnly: profile.pref === "veg" };
      } catch {
        return { eaten: {}, swapped: {}, vegOnly: profile.pref === "veg" };
      }
    })();

    const saveDiet = () => { try { localStorage.setItem(DIET_LOG_KEY, JSON.stringify(dietState)); } catch {} };

    const banner = document.getElementById("diet-target-banner");
    const vegBtn = document.getElementById("diet-veg-toggle");
    if (banner) banner.textContent = `Calibrated Target: ${metrics.targetKcal} kcal/day \u2022 ${metrics.proteinG}g Protein \u2022 ${metrics.carbsG}g Carbs \u2022 ${metrics.fatG}g Fats`;
    if (vegBtn) vegBtn.textContent = dietState.vegOnly ? "Mode: Strictly Veg" : "Mode: All Meals";

    vegBtn?.addEventListener("click", () => {
      dietState.vegOnly = !dietState.vegOnly;
      vegBtn.textContent = dietState.vegOnly ? "Mode: Strictly Veg" : "Mode: All Meals";
      saveDiet();
      renderDayMeals();
    });

    document.getElementById("diet-reset-btn")?.addEventListener("click", () => {
      dietState.eaten = {};
      saveDiet();
      renderDayMeals();
      showToast("Cleared meal checkmarks");
    });

    // Grocery aggregation
    const gPanel = document.getElementById("grocery-panel");
    const gItems = document.getElementById("grocery-items");
    document.getElementById("diet-grocery-btn")?.addEventListener("click", () => {
      const counts = new Map();
      Object.values(DIET_PLAN).flat().forEach((m) => {
        const text = dietState.vegOnly && !m.veg && m.vegAlt ? m.vegAlt : m.item;
        text.split("+").map((x) => x.trim().replace(/\([^)]*\)/g, "").trim()).forEach((ing) => {
          if (ing) counts.set(ing, (counts.get(ing) || 0) + 1);
        });
      });
      gItems.innerHTML = [...counts.entries()]
        .sort((a, b) => b[1] - a[1])
        .slice(0, 20)
        .map(([k, n]) => `<span class="mchip">${k} <strong>&times;${n}</strong></span>`)
        .join("");
      gPanel.hidden = false;
    });
    document.getElementById("close-grocery")?.addEventListener("click", () => { gPanel.hidden = true; });

    // Day Tabs
    const tabsEl = document.getElementById("day-tabs");
    const renderDayTabs = () => {
      tabsEl.innerHTML = "";
      for (let d = 1; d <= 7; d++) {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = `pill${d === activeDay ? " active" : ""}`;
        btn.textContent = `Day ${d}`;
        btn.addEventListener("click", () => {
          activeDay = d;
          renderDayTabs();
          renderDayMeals();
        });
        tabsEl.appendChild(btn);
      }
    };

    const listEl = document.getElementById("meal-list");
    const renderDayMeals = () => {
      const meals = DIET_PLAN[activeDay] || [];
      let logK = 0, logP = 0, logC = 0, logF = 0;

      listEl.innerHTML = "";
      meals.forEach((raw) => {
        const isSwapped = Boolean(dietState.swapped[raw.id]);
        const vegAdapted = dietState.vegOnly && !raw.veg && raw.vegAlt;
        const name = vegAdapted ? raw.vegAlt : (isSwapped && raw.swap ? raw.swap.item : raw.item);
        const p = isSwapped && raw.swap ? raw.swap.p : (vegAdapted ? Math.max(18, raw.p - 4) : raw.p);
        const c = isSwapped && raw.swap ? raw.swap.c : raw.c;
        const f = isSwapped && raw.swap ? raw.swap.f : raw.f;
        const kcal = p * 4 + c * 4 + f * 9;
        const eaten = Boolean(dietState.eaten[raw.id]);

        if (eaten) {
          logK += kcal;
          logP += p;
          logC += c;
          logF += f;
        }

        const card = document.createElement("article");
        card.className = `meal-card${eaten ? " eaten" : ""}`;

        const infoDiv = document.createElement("div");
        infoDiv.innerHTML = `
          <div style="display:flex;align-items:center;gap:0.5rem;flex-wrap:wrap;margin-bottom:0.25rem;">
            <span class="badge-slot">${raw.slot}</span>
            <strong>${name}</strong>
          </div>
          <div class="macro-chips">
            <span class="mchip">${kcal} kcal</span>
            <span class="mchip">P: ${p}g</span>
            <span class="mchip">C: ${c}g</span>
            <span class="mchip">F: ${f}g</span>
          </div>
        `;

        const actDiv = document.createElement("div");
        actDiv.style.display = "flex";
        actDiv.style.gap = "0.45rem";

        if (raw.swap) {
          const swBtn = document.createElement("button");
          swBtn.type = "button";
          swBtn.className = "btn btn-xs";
          swBtn.textContent = isSwapped ? "Original" : "Swap Alt";
          swBtn.addEventListener("click", () => {
            dietState.swapped[raw.id] = !dietState.swapped[raw.id];
            saveDiet();
            renderDayMeals();
          });
          actDiv.appendChild(swBtn);
        }

        const eatBtn = document.createElement("button");
        eatBtn.type = "button";
        eatBtn.className = eaten ? "btn btn-xs btn-primary" : "btn btn-xs";
        eatBtn.textContent = eaten ? "Logged \u2713" : "Log Meal";
        eatBtn.addEventListener("click", () => {
          dietState.eaten[raw.id] = !dietState.eaten[raw.id];
          saveDiet();
          renderDayMeals();
        });
        actDiv.appendChild(eatBtn);

        card.append(infoDiv, actDiv);
        listEl.appendChild(card);
      });

      const updateBar = (idText, idBar, val, max, unit) => {
        document.getElementById(idText).textContent = `${val} / ${max}${unit}`;
        document.getElementById(idBar).style.width = `${Math.min(100, Math.round((val / Math.max(1, max)) * 100))}%`;
      };
      updateBar("p-kcal", "bar-kcal", logK, metrics.targetKcal, "");
      updateBar("p-pro", "bar-pro", logP, metrics.proteinG, "g");
      updateBar("p-carb", "bar-carb", logC, metrics.carbsG, "g");
      updateBar("p-fat", "bar-fat", logF, metrics.fatG, "g");
    };

    renderDayTabs();
    renderDayMeals();
  }

  // ---------------- PAGE 3: EXERCISE & PROGRESSIVE OVERLOAD ----------------
  const SPLITS = {
    "3day": {
      1: [
        { id: "x3d1e1", name: "Dumbbell Squats", muscle: "Quads", sets: 3, reps: "6–8", defKg: 35, defReps: 8 },
        { id: "x3d1e2", name: "Standing Shoulder Press", muscle: "Shoulders", sets: 3, reps: "6–8", defKg: 24, defReps: 8 },
        { id: "x3d1e3", name: "Dumbbell Lunges", muscle: "Quads", sets: 2, reps: "8–10/leg", defKg: 20, defReps: 10 },
        { id: "x3d1e4", name: "Upright Rows", muscle: "Shoulders", sets: 2, reps: "8–10", defKg: 22, defReps: 10 },
        { id: "x3d1e5", name: "Romanian Deadlift", muscle: "Hamstrings", sets: 2, reps: "6–8", defKg: 40, defReps: 8 },
      ],
      2: [
        { id: "x3d2e1", name: "Dumbbell Bench Press", muscle: "Chest", sets: 3, reps: "6–8", defKg: 40, defReps: 8 },
        { id: "x3d2e2", name: "Bent-Over Rows", muscle: "Back", sets: 3, reps: "6–8", defKg: 42, defReps: 8 },
        { id: "x3d2e3", name: "Dumbbell Chest Fly", muscle: "Chest", sets: 3, reps: "8–10", defKg: 18, defReps: 10 },
        { id: "x3d2e4", name: "One-Arm Dumbbell Row", muscle: "Back", sets: 3, reps: "6–8", defKg: 22, defReps: 8 },
        { id: "x3d2e5", name: "Weighted Pushups", muscle: "Chest", sets: 3, reps: "10–12", defKg: 25, defReps: 12 },
      ],
      3: [
        { id: "x3d3e1", name: "Alternating Biceps Curls", muscle: "Arms", sets: 3, reps: "8–10", defKg: 18, defReps: 10 },
        { id: "x3d3e2", name: "Overhead Triceps Extension", muscle: "Arms", sets: 3, reps: "8–10", defKg: 20, defReps: 10 },
        { id: "x3d3e3", name: "Seated Incline Curls", muscle: "Arms", sets: 2, reps: "10–12", defKg: 14, defReps: 12 },
        { id: "x3d3e4", name: "Bench Dips", muscle: "Arms", sets: 2, reps: "10–12", defKg: 35, defReps: 12 },
        { id: "x3d3e5", name: "Concentration Curls", muscle: "Arms", sets: 3, reps: "10–12", defKg: 12, defReps: 12 },
      ],
    },
    "4day": {
      1: [
        { id: "x4d1e1", name: "Barbell Bench Press", muscle: "Chest", sets: 4, reps: "6–8", defKg: 60, defReps: 8 },
        { id: "x4d1e2", name: "Barbell Bent Rows", muscle: "Back", sets: 3, reps: "6–8", defKg: 55, defReps: 8 },
        { id: "x4d1e3", name: "Seated Dumbbell Press", muscle: "Shoulders", sets: 3, reps: "8–10", defKg: 32, defReps: 10 },
        { id: "x4d1e4", name: "Weighted Pullups", muscle: "Back", sets: 3, reps: "8–10", defKg: 68, defReps: 9 },
      ],
      2: [
        { id: "x4d2e1", name: "Barbell Back Squats", muscle: "Quads", sets: 4, reps: "6–8", defKg: 80, defReps: 8 },
        { id: "x4d2e2", name: "Leg Press", muscle: "Quads", sets: 3, reps: "8–10", defKg: 120, defReps: 10 },
        { id: "x4d2e3", name: "Walking Dumbbell Lunges", muscle: "Quads", sets: 3, reps: "10–12", defKg: 24, defReps: 12 },
        { id: "x4d2e4", name: "Standing Calf Press", muscle: "Calves", sets: 4, reps: "12–15", defKg: 60, defReps: 15 },
      ],
      3: [
        { id: "x4d3e1", name: "Overhead Barbell Press", muscle: "Shoulders", sets: 4, reps: "6–8", defKg: 42, defReps: 8 },
        { id: "x4d3e2", name: "Incline Dumbbell Press", muscle: "Chest", sets: 3, reps: "8–10", defKg: 44, defReps: 10 },
        { id: "x4d3e3", name: "Seated Cable Rows", muscle: "Back", sets: 3, reps: "10–12", defKg: 52, defReps: 12 },
        { id: "x4d3e4", name: "Preacher Barbell Curls", muscle: "Arms", sets: 3, reps: "12–15", defKg: 25, defReps: 12 },
      ],
      4: [
        { id: "x4d4e1", name: "Conventional Deadlift", muscle: "Hamstrings", sets: 4, reps: "6", defKg: 100, defReps: 6 },
        { id: "x4d4e2", name: "Barbell Hip Thrusts", muscle: "Hamstrings", sets: 3, reps: "8–10", defKg: 85, defReps: 10 },
        { id: "x4d4e3", name: "Lying Leg Curls", muscle: "Hamstrings", sets: 3, reps: "10–12", defKg: 40, defReps: 12 },
        { id: "x4d4e4", name: "Hanging Leg Raises", muscle: "Core", sets: 4, reps: "12–15", defKg: 68, defReps: 15 },
      ],
    },
  };

  function initExercisePage() {
    let split = "3day";
    let day = 1;
    let exLogs = (() => { try { return JSON.parse(localStorage.getItem(EX_LOG_KEY) || "{}"); } catch { return {}; } })();
    const saveEx = () => { try { localStorage.setItem(EX_LOG_KEY, JSON.stringify(exLogs)); } catch {} };

    // 1RM Estimator (Epley)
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
          { label: "Max Strength (90% 1RM)", kg: oneRm * 0.9, reps: "3–4 reps" },
          { label: "Myofibrillar (85% 1RM)", kg: oneRm * 0.85, reps: "5–6 reps" },
          { label: "Hypertrophy (75% 1RM)", kg: oneRm * 0.75, reps: "8–12 reps" },
          { label: "Metabolic (65% 1RM)", kg: oneRm * 0.65, reps: "15+ reps" },
        ]
          .map((z) => `<div class="macro-row"><span>${z.label}</span><strong class="mono">${z.kg.toFixed(1)} kg (${z.reps})</strong></div>`)
          .join("");
      }
    };
    wtIn?.addEventListener("input", update1RM);
    repsIn?.addEventListener("input", update1RM);
    update1RM();

    // Rest Timer
    let baseRest = 90;
    let remRest = 90;
    let restTick = null;
    const restVal = document.getElementById("rest-timer-val");
    const restStart = document.getElementById("rest-start");
    const restToggle = document.getElementById("rest-toggle-dur");

    const drawRest = () => {
      const m = Math.floor(remRest / 60);
      const s = remRest % 60;
      if (restVal) restVal.textContent = `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
    };

    restToggle?.addEventListener("click", () => {
      baseRest = baseRest === 90 ? 60 : baseRest === 60 ? 120 : 90;
      remRest = baseRest;
      restToggle.textContent = `${baseRest === 90 ? 60 : baseRest === 60 ? 120 : 90}s`;
      restStart.textContent = restTick ? "Pause" : `Start ${baseRest}s`;
      drawRest();
    });

    restStart?.addEventListener("click", () => {
      if (restTick) {
        clearInterval(restTick);
        restTick = null;
        restStart.textContent = `Resume ${remRest}s`;
        return;
      }
      restStart.textContent = "Pause";
      restTick = setInterval(() => {
        remRest--;
        if (remRest <= 0) {
          clearInterval(restTick);
          restTick = null;
          remRest = baseRest;
          restStart.textContent = `Start ${baseRest}s`;
          showToast("Rest interval complete \u2014 next set!");
        }
        drawRest();
      }, 1000);
    });

    document.getElementById("rest-reset")?.addEventListener("click", () => {
      clearInterval(restTick);
      restTick = null;
      remRest = baseRest;
      restStart.textContent = `Start ${baseRest}s`;
      drawRest();
    });

    // Split + Day Renderers
    document.querySelectorAll("#split-tabs .pill").forEach((btn) => {
      btn.addEventListener("click", () => {
        document.querySelectorAll("#split-tabs .pill").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        split = btn.getAttribute("data-split") || "3day";
        day = 1;
        renderWorkoutDays();
        renderExercises();
      });
    });

    const dayTabsEl = document.getElementById("workout-day-tabs");
    const renderWorkoutDays = () => {
      const days = Object.keys(SPLITS[split]);
      dayTabsEl.innerHTML = "";
      days.forEach((dStr) => {
        const dNum = Number(dStr);
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = `pill${dNum === day ? " active" : ""}`;
        btn.textContent = `Day ${dNum}`;
        btn.addEventListener("click", () => {
          day = dNum;
          renderWorkoutDays();
          renderExercises();
        });
        dayTabsEl.appendChild(btn);
      });
    };

    const exListEl = document.getElementById("ex-list");
    const muscleEl = document.getElementById("muscle-bars");
    const volEl = document.getElementById("ex-total-vol");

    const renderExercises = () => {
      const currentExercises = SPLITS[split][day] || [];
      exListEl.innerHTML = "";

      currentExercises.forEach((ex) => {
        const saved = exLogs[ex.id] || { kg: ex.defKg, reps: ex.defReps };
        const tonnage = ex.sets * saved.kg * saved.reps;
        const est1RM = saved.kg * (1 + saved.reps / 30);

        const row = document.createElement("article");
        row.className = "ex-card";

        const left = document.createElement("div");
        left.innerHTML = `
          <div style="display:flex;align-items:center;gap:0.45rem;margin-bottom:0.2rem;">
            <span class="badge-slot">${ex.muscle}</span>
            <strong>${ex.name}</strong>
          </div>
          <div class="macro-chips">
            <span class="mchip">${ex.sets} sets &times; ${ex.reps}</span>
            <span class="mchip">Tonnage: <strong class="mono">${tonnage} kg</strong></span>
            <span class="mchip">Est 1RM: ${est1RM.toFixed(1)} kg</span>
          </div>
        `;

        const inputs = document.createElement("div");
        inputs.className = "ex-inputs";

        const kgIn = document.createElement("input");
        kgIn.type = "number";
        kgIn.min = "0";
        kgIn.step = "2.5";
        kgIn.value = String(saved.kg);
        kgIn.title = "Working weight (kg)";

        const repsNum = document.createElement("input");
        repsNum.type = "number";
        repsNum.min = "1";
        repsNum.value = String(saved.reps);
        repsNum.title = "Reps completed";

        [kgIn, repsNum].forEach((inp) => {
          inp.addEventListener("change", () => {
            exLogs[ex.id] = { kg: Number(kgIn.value) || 0, reps: Math.max(1, Number(repsNum.value) || 1) };
            saveEx();
            renderExercises();
          });
        });

        inputs.append(kgIn, document.createTextNode("\u00d7"), repsNum);
        row.append(left, inputs);
        exListEl.appendChild(row);
      });

      // Compute split tonnage & muscle set distribution
      let totalVol = 0;
      const muscleSets = {};
      Object.values(SPLITS[split]).flat().forEach((ex) => {
        const s = exLogs[ex.id] || { kg: ex.defKg, reps: ex.defReps };
        totalVol += ex.sets * s.kg * s.reps;
        muscleSets[ex.muscle] = (muscleSets[ex.muscle] || 0) + ex.sets;
      });
      if (volEl) volEl.textContent = `${totalVol.toLocaleString()} kg`;

      const maxSets = Math.max(1, ...Object.values(muscleSets));
      if (muscleEl) {
        muscleEl.innerHTML = Object.entries(muscleSets)
          .sort((a, b) => b[1] - a[1])
          .map(([m, sets]) => {
            const pct = Math.round((sets / maxSets) * 100);
            return `<div class="mbar-row"><span>${m}</span><div class="prog-track"><div class="prog-fill" style="width:${pct}%"></div></div><span class="mono">${sets} sets</span></div>`;
          })
          .join("");
      }
    };

    renderWorkoutDays();
    renderExercises();
  }

  // ---------------- PAGE 4: ASSESSMENT PORTAL ----------------
  function initContactPage() {
    const m = computeMetrics(profile);
    const snapEl = document.getElementById("c-snapshot");
    const ticketsEl = document.getElementById("c-tickets");
    const readinessEl = document.getElementById("c-readiness");
    const sleepIn = document.getElementById("c-sleep");

    let tickets = (() => { try { return JSON.parse(localStorage.getItem(TICKETS_KEY) || "[]"); } catch { return []; } })();

    const updateReadiness = () => {
      const sleep = Number(sleepIn?.value || 7);
      const score = Math.min(98, Math.max(52, Math.round(70 + (sleep - 6) * 8)));
      if (readinessEl) readinessEl.textContent = `Readiness: ${score}/100`;
    };
    sleepIn?.addEventListener("input", updateReadiness);
    updateReadiness();

    if (snapEl) {
      snapEl.innerHTML = [
        { k: "Calibrated Target", v: `${m.targetKcal} kcal/day` },
        { k: "Maintenance TDEE", v: `${m.tdee} kcal/day` },
        { k: "Macro Split", v: `${m.proteinG}P / ${m.carbsG}C / ${m.fatG}F` },
        { k: "Current BMI & Weight", v: `${m.bmi} (${profile.weight} kg)` },
      ]
        .map((row) => `<div class="macro-row"><span>${row.k}</span><strong class="mono">${row.v}</strong></div>`)
        .join("");
    }

    const renderTickets = () => {
      if (!ticketsEl) return;
      if (!tickets.length) {
        ticketsEl.innerHTML = `<p class="muted">No consultation tickets generated yet.</p>`;
        return;
      }
      ticketsEl.innerHTML = tickets
        .slice(0, 4)
        .map(
          (t) => `<div class="meal-card"><div><strong>${t.name}</strong> <span class="badge-slot">${t.focus}</span><p class="muted" style="margin-top:0.2rem;">${t.notes}</p></div><span class="mono" style="font-size:0.74rem;">${t.date}</span></div>`
        )
        .join("");
    };
    renderTickets();

    document.getElementById("contact-form")?.addEventListener("submit", (e) => {
      e.preventDefault();
      const ticket = {
        name: document.getElementById("c-name").value.trim(),
        email: document.getElementById("c-email").value.trim(),
        focus: document.getElementById("c-focus").value,
        sleep: Number(sleepIn.value),
        notes: document.getElementById("c-notes").value.trim(),
        biometrics: { ...profile, ...m },
        date: new Date().toLocaleDateString(),
      };
      tickets.unshift(ticket);
      try { localStorage.setItem(TICKETS_KEY, JSON.stringify(tickets)); } catch {}
      renderTickets();
      e.target.reset();
      showToast("Assessment ticket saved locally!");
    });

    document.getElementById("c-export")?.addEventListener("click", () => {
      const payload = { profile, computed: m, tickets };
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = "nutriflex-assessment.json";
      a.click();
      URL.revokeObjectURL(a.href);
      showToast("Downloaded intake JSON");
    });
  }

  if (page === "home") initHomePage();
  else if (page === "diet") initDietPage();
  else if (page === "exercise") initExercisePage();
  else if (page === "contact") initContactPage();
})();

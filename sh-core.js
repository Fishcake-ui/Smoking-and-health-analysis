window.PP = (function () {
  const C = { navy: '#2B4C7E', terra: '#D1495B', sage: '#3E8E7E', ochre: '#C49A2C', slate: '#7A8794', ink: '#1D1D1F', mut: '#7A7568', rule: '#D9D2C1', grid: '#E7E0CF' };
  const inr = (v) => {
    if (v == null || isNaN(v)) return '—';
    const a = Math.abs(v), s = v < 0 ? '−' : '';
    if (a >= 1e7) return s + '₹' + (a / 1e7).toFixed(2) + ' Cr';
    if (a >= 1e5) return s + '₹' + (a / 1e5).toFixed(2) + ' L';
    return s + '₹' + Math.round(a).toLocaleString('en-IN');
  };
  const int = (v) => (v == null || isNaN(v) ? '—' : Math.round(v).toLocaleString('en-IN'));
  const pct = (v) => (v == null || isNaN(v) ? '—' : (+v).toFixed(1) + '%');
  const chg = (v) => (v == null || isNaN(v) ? '—' : (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v).toFixed(1) + '%');
  const dec3 = (v) => (v == null || isNaN(v) ? '—' : (+v).toFixed(3));
  const dec2 = (v) => (v == null || isNaN(v) ? '—' : (+v).toFixed(2));
  const pval = (v) => (v == null || isNaN(v) ? '—' : v < 0.001 ? '< 0.001' : (+v).toFixed(3));
  const r1 = (v) => Math.round(v * 10) / 10, r2 = (v) => Math.round(v * 100) / 100;
  const inr2 = (v) => (v == null || isNaN(v) ? '\u2014' : '\u20B9' + (+v).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }));
  const dec4 = (v) => (v == null || isNaN(v) ? '\u2014' : (+v).toFixed(4));
  const fmts = { inr, inr2, int, pct, chg, dec3, dec2, dec4, pval, raw: (v) => (v == null ? '—' : String(v)) };
  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const monthLab = (m) => MON[+m.slice(5, 7) - 1] + ' ' + m.slice(2, 4);
  const scope = (o, p, skip) => (skip === 'year' || !p.year || o.year === String(p.year)) && (skip === 'cat' || !p.category || o.cat === p.category) && (skip === 'region' || !p.region || o.region === p.region);
  function group(rows, keyFn) {
    const m = new Map();
    rows.forEach((o) => { const k = keyFn(o); let g = m.get(k); if (!g) { g = { name: k, sales: 0, profit: 0, orders: 0, disc: 0 }; m.set(k, g); } g.sales += o.sales; g.profit += o.profit; g.orders += 1; g.disc += o.disc; });
    const tot = [...m.values()].reduce((s, g) => s + g.sales, 0);
    return [...m.values()].map((g) => ({ name: g.name, sales: g.sales, profit: r2(g.profit), orders: g.orders, margin_pct: g.sales ? r2((g.profit / g.sales) * 100) : 0, share_pct: tot ? r1((g.sales / tot) * 100) : 0 })).sort((a, b) => b.sales - a.sales);
  }
  function quadrants(rows) {
    if (!rows.length) return rows;
    const ms = d3.median(rows, (r) => r.sales), mm = d3.median(rows, (r) => r.margin_pct);
    return rows.map((r) => ({ ...r, quadrant: r.sales >= ms ? (r.margin_pct >= mm ? 'Stars' : 'Volume traps') : (r.margin_pct >= mm ? 'Margin gems' : 'Watch list'), median_sales: ms, median_margin: mm }));
  }
  function tip(el) {
    let t = el.querySelector(':scope > .pp-tip');
    if (!t) { t = document.createElement('div'); t.className = 'pp-tip'; el.appendChild(t); }
    return {
      show(lines, ev) {
        t.replaceChildren(...lines.map(([a, b]) => { const d = document.createElement('div'); const s1 = document.createElement('span'); s1.textContent = a; const s2 = document.createElement('span'); s2.textContent = b == null ? '' : b; d.append(s1, s2); return d; }));
        t.style.display = 'block';
        const r = el.getBoundingClientRect();
        let x = ev.clientX - r.left + 14, y = ev.clientY - r.top + 14;
        if (x + t.offsetWidth > r.width) x = Math.max(0, ev.clientX - r.left - t.offsetWidth - 14);
        if (y + t.offsetHeight > r.height + 40) y = Math.max(0, ev.clientY - r.top - t.offsetHeight - 10);
        t.style.left = x + 'px'; t.style.top = y + 'px';
      },
      hide() { t.style.display = 'none'; },
    };
  }
  function measure(svg, texts, cls) { const g = svg.append('g'); let w = 0; texts.forEach((s) => { const t = g.append('text').attr('class', cls || '').text(s); w = Math.max(w, t.node().getComputedTextLength() || String(s).length * 6.5); }); g.remove(); return w; }
  function notReady(el, d) {
    if (d.status === 'ok') return false;
    if (d.status === 'loading') { el.classList.add('dash-skeleton'); return true; }
    el.classList.remove('dash-skeleton');
    if (d.status === 'error' || d.status === 'missing') { const p = document.createElement('p'); p.className = 'pp-fail'; p.textContent = 'This chart failed to load.'; el.replaceChildren(p); }
    else el.replaceChildren(document.createTextNode('—'));
    return true;
  }
  function legend(el, series) { const lg = document.createElement('div'); lg.className = 'pp-legend'; series.forEach((s) => { const sp = document.createElement('span'); const i = document.createElement('i'); i.style.background = s.color; if (s.line) i.className = 'ln'; sp.append(i, document.createTextNode(s.name)); lg.append(sp); }); el.append(lg); }
  return { C, inr, inr2, dec4, int, pct, chg, dec3, pval, r1, r2, fmts, MON, monthLab, scope, group, quadrants, tip, measure, notReady, legend };
})();



/* ---------- Calculations ---------- */
window.SH = {
  pick: (ps, p, skip) => ps.filter((o) => (skip === 'gender' || !p.gender || o.gender === p.gender) && (skip === 'region' || !p.region || o.region === p.region) && (skip === 'age' || !p.age || o.age_group === p.age)),
  wilson(k, n) { if (!n) return [0, 0]; const z = 1.96, ph = k / n, den = 1 + z * z / n, c = (ph + z * z / (2 * n)) / den, h = (z * Math.sqrt(ph * (1 - ph) / n + z * z / (4 * n * n))) / den; return [c - h, c + h]; },
  meanCI(v) { const n = v.length, m = d3.mean(v), sd = d3.deviation(v) || 0, h = n > 1 ? 1.96 * sd / Math.sqrt(n) : 0; return { avg: PP.r2(m), ci_low: PP.r2(m - h), ci_high: PP.r2(m + h), records: n }; },
  STATUS: ['Current Smoker', 'Former Smoker', 'Never Smoked'],
};

dash.calc('pats', { inputs: ['raw'], title: 'Patients, typed',
  fn: (raw) => raw.map((r) => ({ id: r.Patient_ID, age: +r.Age, age_group: r.Age_Group, gender: r.Gender, region: r.Region, status: r.Smoking_Status, cigs: +r.Cigarettes_Per_Day, years: +r.Years_Smoking, pack_years: +r.Pack_Years, exposure: r.Exposure_Level, organ: r.Diagnosed_Organ, condition: r.Health_Condition, has_cond: +r.Has_Condition, has_organ: +r.Has_Organ, chol: +r.Total_Cholesterol_mg_dL, sbp: +r.Systolic_BP_mmHg, dbp: +r.Diastolic_BP_mmHg, bmi: +r.BMI, hr: +r.Resting_Heart_Rate_bpm, bp_risk: r.BP_Risk })) });

dash.calc('kpi', { inputs: ['pats'], title: 'Patient KPIs',
  fn: (pats) => { const r = SH.pick(pats, dash.params()); const n = r.length, cur = r.filter((o) => o.status === 'Current Smoker').length, org = d3.sum(r, (o) => o.has_organ), cond = d3.sum(r, (o) => o.has_cond);
    return [{ patients: n, current: cur, current_pct: n ? PP.r1((cur / n) * 100) : 0, with_organ: org, organ_pct: n ? PP.r1((org / n) * 100) : 0, with_condition: cond, cond_pct: n ? PP.r1((cond / n) * 100) : 0, avg_age: PP.r1(d3.mean(r, (o) => o.age)), avg_chol: PP.r1(d3.mean(r, (o) => o.chol)), avg_sbp: PP.r1(d3.mean(r, (o) => o.sbp)), avg_dbp: PP.r1(d3.mean(r, (o) => o.dbp)), high_bp_pct: n ? PP.r1((r.filter((o) => o.bp_risk === 'High').length / n) * 100) : 0 }]; } });

dash.calc('age_status', { inputs: ['pats'], title: 'Patients by age group and smoking status',
  fn: (pats) => { const r = SH.pick(pats, dash.params(), 'age'); return ['18-29', '30-44', '45-59', '60+'].map((g) => { const v = r.filter((o) => o.age_group === g); const c = v.filter((o) => o.status === 'Current Smoker').length; const [lo, hi] = SH.wilson(c, v.length); return { age_group: g, patients: v.length, current: c, former: v.filter((o) => o.status === 'Former Smoker').length, never: v.filter((o) => o.status === 'Never Smoked').length, current_pct: v.length ? PP.r1((c / v.length) * 100) : 0, ci_low: PP.r1(lo * 100), ci_high: PP.r1(hi * 100) }; }); } });

dash.calc('bp_dist', { inputs: ['pats'], title: 'BP risk category distribution',
  fn: (pats) => { const r = SH.pick(pats, dash.params()); return ['Lower Range', 'Elevated', 'High'].map((b) => { const v = r.filter((o) => o.bp_risk === b); return { bp_risk: b, patients: v.length, share_pct: r.length ? PP.r1((v.length / r.length) * 100) : 0, ...SH.meanCI(v.map((o) => o.chol)) }; }); } });

dash.calc('status_dist', { inputs: ['pats'], title: 'Smoking status',
  fn: (pats) => { const r = SH.pick(pats, dash.params()); return SH.STATUS.map((s) => { const v = r.filter((o) => o.status === s); const sm = v.filter((o) => o.cigs > 0); return { status: s, patients: v.length, share_pct: r.length ? PP.r1((v.length / r.length) * 100) : 0, avg_cigs: PP.r1(d3.mean(v, (o) => o.cigs) || 0), avg_cigs_smokers: sm.length ? PP.r1(d3.mean(sm, (o) => o.cigs)) : null, avg_years: PP.r1(d3.mean(v, (o) => o.years) || 0), avg_pack_years: PP.r1(d3.mean(v, (o) => o.pack_years) || 0) }; }); } });

dash.calc('organ_cond', { inputs: ['pats'], title: 'Conditions by organ',
  fn: (pats) => { const r = SH.pick(pats, dash.params()); const m = d3.rollup(r, (v) => v.length, (o) => o.organ, (o) => o.condition); const out = []; m.forEach((byC, organ) => byC.forEach((n, cond) => out.push({ organ, condition: cond, patients: n }))); return out; } });

dash.calc('organ_tot', { inputs: ['organ_cond'], title: 'Organ totals',
  fn: (organ_cond) => { const m = d3.rollup(organ_cond, (v) => ({ all: d3.sum(v, (x) => x.patients), cond: d3.sum(v.filter((x) => x.condition !== 'No Diagnosed Condition'), (x) => x.patients) }), (x) => x.organ); return [...m].map(([organ, v]) => ({ organ, patients: v.all, with_condition: v.cond, no_condition: v.all - v.cond })).sort((a, b) => b.patients - a.patients); } });

dash.calc('exposure', { inputs: ['pats'], title: 'Recorded conditions by smoking exposure',
  fn: (pats) => { const r = SH.pick(pats, dash.params()); const lv = [...new Set(r.map((o) => o.exposure))].sort(); return lv.map((l) => { const v = r.filter((o) => o.exposure === l); const k = d3.sum(v, (o) => o.has_cond); const [lo, hi] = SH.wilson(k, v.length); const sh = (org) => (v.length ? PP.r1((v.filter((o) => o.organ === org).length / v.length) * 100) : 0); return { exposure: l.slice(2), order: +l[0], patients: v.length, with_condition: k, cond_pct: v.length ? PP.r1((k / v.length) * 100) : 0, ci_low: PP.r1(lo * 100), ci_high: PP.r1(hi * 100), lungs_pct: sh('Lungs'), heart_pct: sh('Heart'), liver_pct: sh('Liver'), kidneys_pct: sh('Kidneys'), none_pct: sh('No Recorded Organ Condition') }; }); } });

dash.calc('biomarkers', { inputs: ['pats'], title: 'Health indicators by smoking status',
  fn: (pats) => { const r = SH.pick(pats, dash.params()); return SH.STATUS.map((s) => { const v = r.filter((o) => o.status === s); return { status: s, chol: PP.r1(d3.mean(v, (o) => o.chol)), sbp: PP.r1(d3.mean(v, (o) => o.sbp)), dbp: PP.r1(d3.mean(v, (o) => o.dbp)), bmi: PP.r1(d3.mean(v, (o) => o.bmi)), hr: PP.r1(d3.mean(v, (o) => o.hr)), patients: v.length }; }); } });

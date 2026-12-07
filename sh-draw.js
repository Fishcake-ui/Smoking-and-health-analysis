(function () {
  const { C, inr, int, pct, fmts, monthLab, tip, measure, notReady, legend } = PP;
  

  function pickRow(el, rows) {
    if (el.dataset.row != null) return rows[+el.dataset.row];
    if (el.dataset.where) { const conds = el.dataset.where.split('&').map((c) => c.split('=').map((x) => { try { return decodeURIComponent(x); } catch (e) { return x; } })); return rows.find((r) => conds.every(([k, v]) => String(r[k]) === v)); }
    return rows[0];
  }
  dash.draw('kv', (el) => {
    const d = dash.data(el.dataset.source);
    if (d.status === 'loading') { el.classList.add('dash-skeleton'); return; }
    el.classList.remove('dash-skeleton');
    if (d.status !== 'ok' || d.data == null) { el.textContent = '—'; return; }
    let v = d.data;
    if (el.dataset.field) { const row = Array.isArray(v) ? pickRow(el, v) : v; v = row ? row[el.dataset.field] : null; }
    el.textContent = (fmts[el.dataset.fmt] || fmts.raw)(v);
  });
  dash.draw('scope', (el) => { const p = dash.params(); el.textContent = 'Patients in view: ' + (p.gender || 'all genders') + ' \u00B7 ' + (p.region ? p.region + ' region' : 'all regions') + ' \u00B7 ' + (p.age ? 'age ' + p.age : 'all ages'); });

  function svgFor(el, H, aria) { const W = Math.max(260, el.clientWidth); return { W, svg: d3.select(el).append('svg').attr('width', W).attr('height', H).attr('role', 'img').attr('aria-label', aria) }; }
  function yAxis(svg, y, ticks, x0, x1, fmt) { ticks.forEach((t) => { svg.append('line').attr('x1', x0).attr('x2', x1).attr('y1', y(t)).attr('y2', y(t)).style('stroke', C.grid); svg.append('text').attr('x', x0 - 8).attr('y', y(t)).attr('text-anchor', 'end').attr('dominant-baseline', 'middle').text(fmt(t)); }); }

  function vbar(el, rows, o) {
    el.replaceChildren(); el.classList.remove('dash-skeleton');
    const T = tip(el); const H = o.height || 240;
    const { W, svg } = svgFor(el, H, o.aria);
    const y0 = d3.scaleLinear().domain([0, (d3.max(rows, (r) => r[o.key]) || 1) * 1.12]).nice(4);
    const m = { l: measure(svg, y0.ticks(4).map(o.fmt || inr)) + 12, r: 8, t: o.ref != null ? 30 : 16, b: 24 };
    const x = d3.scaleBand().domain(rows.map((r) => r[o.label])).range([m.l, W - m.r]).padding(0.28);
    const y = y0.range([H - m.b, m.t]);
    yAxis(svg, y, y0.ticks(4), m.l, W - m.r, o.fmt || inr);
    if (o.ref != null) { svg.append('line').attr('x1', m.l).attr('x2', W - m.r).attr('y1', y(o.ref)).attr('y2', y(o.ref)).style('stroke', C.ink).style('stroke-dasharray', '4 3'); svg.append('text').attr('class', 'note').attr('x', W - m.r).attr('y', 10).attr('text-anchor', 'end').text('Dashed line: ' + o.refLabel); }
    rows.forEach((r) => {
      svg.append('rect').attr('x', x(r[o.label])).attr('y', y(r[o.key])).attr('width', x.bandwidth()).attr('height', Math.max(1, y(0) - y(r[o.key]))).style('fill', o.color ? o.color(r) : C.navy)
        .on('mousemove', (ev) => T.show(o.tip(r), ev)).on('mouseleave', T.hide);
      const lab = o.top ? o.top(r) : null;
      if (lab && x.bandwidth() > 22) svg.append('text').attr('class', 'v').attr('x', x(r[o.label]) + x.bandwidth() / 2).attr('y', y(r[o.key]) - 5).attr('text-anchor', 'middle').text(lab);
      svg.append('text').attr('x', x(r[o.label]) + x.bandwidth() / 2).attr('y', H - 6).attr('text-anchor', 'middle').text(r[o.label]);
    });
  }

  function hbar(el, rows, o) {
    el.replaceChildren(); el.classList.remove('dash-skeleton');
    const T = tip(el); const W = Math.max(260, el.clientWidth); const rowH = 22;
    const svg = d3.select(el).append('svg').attr('width', W).attr('height', rows.length * rowH + 4).attr('role', 'img').attr('aria-label', o.aria);
    const lw = Math.min(measure(svg, rows.map((r) => String(r[o.label]))) + 12, W * 0.4);
    const vw = measure(svg, rows.map((r) => o.valText(r)), 'v') + 10;
    const x = d3.scaleLinear().domain([0, d3.max(rows, (r) => r[o.key]) || 1]).range([0, Math.max(40, W - lw - vw)]);
    rows.forEach((r, i) => {
      const g = svg.append('g').attr('transform', 'translate(0,' + (i * rowH + 2) + ')');
      const dim = o.dim && o.dim(r);
      g.append('text').attr('class', o.hl && o.hl(r) ? 'hl' : '').attr('x', lw - 8).attr('y', 8).attr('text-anchor', 'end').attr('dominant-baseline', 'middle').text(r[o.label]);
      const w = Math.max(1, x(r[o.key]));
      g.append('rect').attr('x', lw).attr('y', 1).attr('width', w).attr('height', 14).style('fill', o.color ? o.color(r) : C.navy).style('opacity', dim ? 0.3 : 1).on('mousemove', (ev) => T.show(o.tip(r), ev)).on('mouseleave', T.hide);
      g.append('text').attr('class', 'v').attr('x', lw + w + 5).attr('y', 8).attr('dominant-baseline', 'middle').text(o.valText(r));
    });
  }

  const { inr2, dec4 } = PP;
  /* generic heat map */
  function heat(el, rows, o) {
    el.replaceChildren(); el.classList.remove('dash-skeleton');
    const T = tip(el);
    const H = o.height || 300; const { W, svg } = svgFor(el, H, o.aria);
    const xs = o.xDomain, ys = o.yDomain;
    const lw = o.yLab ? measure(svg, ys.map(o.yLab)) + 12 : 40;
    const m = { l: lw, r: 10, t: o.top || 8, b: 38 };
    const x = d3.scaleBand().domain(xs).range([m.l, W - m.r]).padding(0.05);
    const y = d3.scaleBand().domain(ys).range([H - m.b, m.t]).padding(0.05);
    const col = d3.scaleSequential(d3.interpolateRgb('#EEF4F3', C.navy)).domain([0, d3.max(rows, o.val) || 1]);
    rows.forEach((r) => {
      svg.append('rect').attr('x', x(o.xOf(r))).attr('y', y(o.yOf(r))).attr('width', x.bandwidth()).attr('height', y.bandwidth()).style('fill', col(o.val(r))).on('mousemove', (ev) => T.show(o.tip(r), ev)).on('mouseleave', T.hide);
      if (o.cellText && x.bandwidth() > 34 && y.bandwidth() > 13) svg.append('text').attr('x', x(o.xOf(r)) + x.bandwidth() / 2).attr('y', y(o.yOf(r)) + y.bandwidth() / 2).attr('text-anchor', 'middle').attr('dominant-baseline', 'middle').style('fill', o.val(r) > (d3.max(rows, o.val) * 0.55) ? '#fff' : C.ink).style('font-size', '10px').text(o.cellText(r));
    });
    xs.forEach((v, i) => { if (!o.xEvery || i % o.xEvery === 0) svg.append('text').attr('x', x(v) + x.bandwidth() / 2).attr('y', H - 22).attr('text-anchor', 'middle').text(o.xLab ? o.xLab(v) : v); });
    ys.forEach((v, i) => { if (!o.yEvery || i % o.yEvery === 0) svg.append('text').attr('x', m.l - 6).attr('y', y(v) + y.bandwidth() / 2).attr('text-anchor', 'end').attr('dominant-baseline', 'middle').text(o.yLab ? o.yLab(v) : v); });
    if (o.xTitle) svg.append('text').attr('class', 'note').attr('x', (m.l + W) / 2).attr('y', H - 4).attr('text-anchor', 'middle').text(o.xTitle);
  }
  /* forest plot of means with 95% CI */
  function forest(el, rows, labelKey, aria, overall, fmtF) {
    const F = fmtF || PP.inr2;
    el.replaceChildren(); el.classList.remove('dash-skeleton');
    const T = tip(el); const rowH = 24;
    const W = Math.max(260, el.clientWidth);
    const svg = d3.select(el).append('svg').attr('width', W).attr('height', rows.length * rowH + 34).attr('role', 'img').attr('aria-label', aria);
    const lw = Math.min(measure(svg, rows.map((r) => r[labelKey])) + 12, W * 0.42);
    const vw = measure(svg, [F(999.99)]) + 12;
    const lo = d3.min(rows, (r) => r.ci_low), hi = d3.max(rows, (r) => r.ci_high);
    const x = d3.scaleLinear().domain([Math.floor(lo - 3), Math.ceil(hi + 3)]).range([lw, W - vw]).nice();
    const H = rows.length * rowH + 34;
    x.ticks(5).forEach((t) => { svg.append('line').attr('x1', x(t)).attr('x2', x(t)).attr('y1', 4).attr('y2', H - 22).style('stroke', C.grid); svg.append('text').attr('x', x(t)).attr('y', H - 6).attr('text-anchor', 'middle').text(F(t)); });
    if (overall != null) { svg.append('line').attr('x1', x(overall)).attr('x2', x(overall)).attr('y1', 4).attr('y2', H - 22).style('stroke', C.terra).style('stroke-dasharray', '4 3').style('stroke-width', 1.5); }
    rows.forEach((r, i) => {
      const cy = 10 + i * rowH + rowH / 2;
      const off = overall != null && (r.ci_high < overall || r.ci_low > overall);
      const g = svg.append('g').on('mousemove', (ev) => T.show([[r[labelKey], ''], ['Average', F(r.avg)], ['95% CI', F(r.ci_low) + ' to ' + F(r.ci_high)], ['Records', int(r.records)], ['Vs overall mean', off ? (r.avg > overall ? 'Above' : 'Below') : 'Not different']], ev)).on('mouseleave', T.hide);
      g.append('rect').attr('x', 0).attr('y', cy - rowH / 2).attr('width', W).attr('height', rowH).style('fill', 'transparent');
      g.append('text').attr('x', lw - 8).attr('y', cy).attr('text-anchor', 'end').attr('dominant-baseline', 'middle').text(r[labelKey]);
      g.append('line').attr('x1', x(r.ci_low)).attr('x2', x(r.ci_high)).attr('y1', cy).attr('y2', cy).style('stroke', off ? C.terra : C.navy).style('stroke-width', 3).style('stroke-linecap', 'round').style('opacity', 0.7);
      g.append('circle').attr('cx', x(r.avg)).attr('cy', cy).attr('r', 5).style('fill', off ? C.terra : C.navy);
      g.append('text').attr('class', 'v').attr('x', W - 4).attr('y', cy).attr('text-anchor', 'end').attr('dominant-baseline', 'middle').text(F(r.avg));
    });
  }
  /* tables */
  function td(text, cls) { const c = document.createElement('td'); if (cls) c.className = cls; c.textContent = text; return c; }
  function emptyBody(tb, d, cols) { if (d.status === 'ok') return false; const tr = document.createElement('tr'); const c = td(d.status === 'loading' ? 'Loading…' : 'This table failed to load.'); c.colSpan = cols; tr.append(c); tb.replaceChildren(tr); return true; }

  const ST = { 'Current Smoker': C.terra, 'Former Smoker': C.ochre, 'Never Smoked': C.sage };
  const ORG = { Lungs: '#2B4C7E', Heart: '#D1495B', Liver: '#8E6C8A', Kidneys: '#3E8E7E', 'No Recorded Organ Condition': '#AEB6C4' };
  const one = (v) => (v == null || isNaN(v) ? '—' : (+v).toFixed(1));

  /* generic stacked horizontal bar (counts or %) */
  function stack(el, rows, o) {
    el.replaceChildren(); el.classList.remove('dash-skeleton');
    const T = tip(el);
    legend(el, o.keys.map((k) => ({ name: k.name, color: k.color })));
    const W = Math.max(260, el.clientWidth), rowH = o.rowH || 26;
    const svg = d3.select(el).append('svg').attr('width', W).attr('height', rows.length * rowH + 4).attr('role', 'img').attr('aria-label', o.aria);
    const lw = Math.min(measure(svg, rows.map((r) => String(r[o.label]))) + 12, W * 0.4);
    const vw = o.total ? measure(svg, rows.map((r) => o.total(r)), 'v') + 10 : 6;
    const max = o.pct ? 100 : d3.max(rows, (r) => d3.sum(o.keys, (k) => r[k.key])) || 1;
    const x = d3.scaleLinear().domain([0, max]).range([0, Math.max(40, W - lw - vw)]);
    rows.forEach((r, i) => {
      const g = svg.append('g').attr('transform', 'translate(0,' + (i * rowH + 2) + ')');
      g.append('text').attr('x', lw - 8).attr('y', (rowH - 6) / 2).attr('text-anchor', 'end').attr('dominant-baseline', 'middle').text(r[o.label]);
      let x0 = 0; const tot = d3.sum(o.keys, (k) => r[k.key]);
      o.keys.forEach((k) => {
        const v = o.pct ? (tot ? (r[k.key] / tot) * 100 : 0) : r[k.key]; const w = x(v);
        g.append('rect').attr('x', lw + x0).attr('y', 1).attr('width', Math.max(0, w)).attr('height', rowH - 8).style('fill', k.color)
          .on('mousemove', (ev) => T.show([[r[o.label], ''], ...o.keys.map((kk) => [kk.name, int(r[kk.key]) + (tot ? '  (' + PP.pct((r[kk.key] / tot) * 100) + ')' : '')])], ev)).on('mouseleave', T.hide);
        if (w > 34) g.append('text').attr('x', lw + x0 + w / 2).attr('y', (rowH - 6) / 2).attr('text-anchor', 'middle').attr('dominant-baseline', 'middle').style('fill', '#fff').style('font-size', '10.5px').text(o.pct ? Math.round(v) + '%' : int(v));
        x0 += w;
      });
      if (o.total) g.append('text').attr('class', 'v').attr('x', lw + x0 + 5).attr('y', (rowH - 6) / 2).attr('dominant-baseline', 'middle').text(o.total(r));
    });
  }

  /* 1. KPI support: status split bar */
  dash.draw('ch_status', (el) => {
    const d = dash.data('status_dist'); if (notReady(el, d)) return;
    hbar(el, d.data, { label: 'status', key: 'patients', aria: 'Patients by smoking status', color: (r) => ST[r.status], valText: (r) => int(r.patients) + '  ·  ' + PP.pct(r.share_pct), tip: (r) => [[r.status, ''], ['Patients', int(r.patients)], ['Share', PP.pct(r.share_pct)]] });
  });

  /* 2. calculated columns */
  dash.draw('ch_age', (el) => {
    const d = dash.data('age_status'); if (notReady(el, d)) return;
    stack(el, d.data, { label: 'age_group', aria: 'Patients by age group and smoking status', keys: [{ key: 'current', name: 'Current', color: ST['Current Smoker'] }, { key: 'former', name: 'Former', color: ST['Former Smoker'] }, { key: 'never', name: 'Never', color: ST['Never Smoked'] }], total: (r) => int(r.patients) });
  });
  dash.draw('ch_bp', (el) => {
    const d = dash.data('bp_dist'); if (notReady(el, d)) return;
    hbar(el, d.data, { label: 'bp_risk', key: 'patients', aria: 'Patients by blood pressure risk category', color: (r) => (r.bp_risk === 'High' ? C.terra : r.bp_risk === 'Elevated' ? C.ochre : C.sage), valText: (r) => int(r.patients) + '  ·  ' + PP.pct(r.share_pct), tip: (r) => [[r.bp_risk, ''], ['Patients', int(r.patients)], ['Share', PP.pct(r.share_pct)]] });
  });

  /* 3. smoking patterns */
  dash.draw('ch_cigs', (el) => {
    const d = dash.data('status_dist'); if (notReady(el, d)) return;
    vbar(el, d.data, { label: 'status', key: 'avg_cigs', fmt: (v) => String(Math.round(v)), aria: 'Average cigarettes per day by smoking status', color: (r) => ST[r.status], top: (r) => one(r.avg_cigs), tip: (r) => [[r.status, ''], ['Avg cigarettes / day', one(r.avg_cigs)], ['Avg years smoking', one(r.avg_years)], ['Avg pack-years', one(r.avg_pack_years)], ['Patients', int(r.patients)]] });
  });
  dash.draw('ch_organ', (el) => {
    const d = dash.data('organ_tot'); if (notReady(el, d)) return;
    stack(el, d.data, { label: 'organ', aria: 'Patients by recorded organ, with and without a diagnosed condition', keys: [{ key: 'with_condition', name: 'With a diagnosed condition', color: C.navy }, { key: 'no_condition', name: 'No diagnosed condition', color: '#AEB6C4' }], total: (r) => int(r.patients) });
  });
  dash.draw('ch_conditions', (el) => {
    const d = dash.data('organ_cond'); if (notReady(el, d)) return;
    const rows = d.data.filter((r) => r.condition !== 'No Diagnosed Condition').sort((a, b) => b.patients - a.patients);
    hbar(el, rows, { label: 'condition', key: 'patients', aria: 'Patients by diagnosed condition, coloured by organ', color: (r) => ORG[r.organ], valText: (r) => int(r.patients), tip: (r) => [[r.condition, ''], ['Organ', r.organ], ['Patients', int(r.patients)]] });
  });
  dash.draw('ch_chol_bp', (el) => {
    const d = dash.data('bp_dist'), k = dash.data('kpi'); if (notReady(el, d)) return;
    forest(el, d.data, 'bp_risk', 'Average cholesterol by blood pressure risk category with 95% confidence intervals', k.status === 'ok' ? k.data[0].avg_chol : null, (v) => (+v).toFixed(1));
  });

  /* 4. demographics and exposure */
  dash.draw('ch_smokers_age', (el) => {
    const d = dash.data('age_status'); if (notReady(el, d)) return;
    vbar(el, d.data, { label: 'age_group', key: 'current', fmt: int, aria: 'Current smokers by age group', color: () => C.terra, top: (r) => int(r.current) + ' (' + PP.pct(r.current_pct) + ')', tip: (r) => [['Age ' + r.age_group, ''], ['Current smokers', int(r.current)], ['Share of age group', PP.pct(r.current_pct)], ['95% CI', PP.pct(r.ci_low) + ' to ' + PP.pct(r.ci_high)], ['Patients', int(r.patients)]] });
  });
  dash.draw('ch_exposure', (el) => {
    const d = dash.data('exposure'); if (notReady(el, d)) return;
    const rows = d.data.map((r) => ({ ...r, avg: r.cond_pct, records: r.patients }));
    forest(el, rows, 'exposure', 'Share of patients with a recorded condition by smoking exposure, with 95% confidence intervals', null, (v) => (+v).toFixed(1) + '%');
  });
  dash.draw('ch_exp_organ', (el) => {
    const d = dash.data('exposure'); if (notReady(el, d)) return;
    stack(el, d.data, { label: 'exposure', pct: true, aria: 'Recorded organ mix by smoking exposure', keys: [['lungs_pct', 'Lungs'], ['heart_pct', 'Heart'], ['liver_pct', 'Liver'], ['kidneys_pct', 'Kidneys'], ['none_pct', 'No recorded organ']].map(([k, n]) => ({ key: k, name: n, color: ORG[n === 'No recorded organ' ? 'No Recorded Organ Condition' : n] })) });
  });
  dash.draw('tb_bio', (tb) => {
    const d = dash.data('biomarkers'); if (emptyBody(tb, d, 7)) return;
    tb.replaceChildren(...d.data.map((r) => { const tr = document.createElement('tr'); tr.append(td(r.status), td(int(r.patients), 'n'), td(one(r.chol), 'n'), td(one(r.sbp), 'n'), td(one(r.dbp), 'n'), td(one(r.bmi), 'n'), td(one(r.hr), 'n')); return tr; }));
  });
  dash.draw('tb_diff', (tb) => {
    const d = dash.data('stats'); if (emptyBody(tb, d, 5)) return;
    tb.replaceChildren(...d.data.filter((r) => r.group === 'Current vs never smokers').map((r) => { const tr = document.createElement('tr'); const v = td(r.verdict); tr.append(td(r.statistic.replace(': difference in means', '')), td((r.value > 0 ? '+' : '') + r.value.toFixed(2), 'n'), td(r.ci_low.toFixed(2) + ' to ' + r.ci_high.toFixed(2), 'n'), td(PP.pval(r.p_value), 'n'), v); return tr; }));
  });
  dash.draw('tb_tests', (tb) => {
    const d = dash.data('stats'); if (emptyBody(tb, d, 5)) return;
    tb.replaceChildren(...d.data.map((r) => { const tr = document.createElement('tr'); const v = td(r.verdict); v.className = 'pp-verdict'; tr.append(td(r.group), td(r.statistic), td(r.value == null ? '—' : Math.abs(r.value) >= 100 ? int(r.value) : PP.dec3(r.value), 'n'), td(PP.pval(r.p_value), 'n'), v); return tr; }));
  });

  document.querySelectorAll('[data-param]').forEach((sel) => sel.addEventListener('change', () => dash.setParams({ [sel.dataset.param]: sel.value || null })));
  document.querySelectorAll('[data-reset]').forEach((b) => b.addEventListener('click', () => dash.resetParams()));
  document.querySelectorAll('[data-goto]').forEach((b) => b.addEventListener('click', () => { const t = document.getElementById(b.dataset.goto); if (t) t.scrollIntoView({ behavior: 'smooth', block: 'start' }); }));
  dash.onData(() => { const p = dash.params(); document.querySelectorAll('[data-param]').forEach((sel) => { if (document.activeElement !== sel) sel.value = p[sel.dataset.param] || ''; }); });
})();

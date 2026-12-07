/* Minimal stand-in for the Claude Data runtime so the dashboard runs as a plain web page
   (GitHub Pages or any static host). Provides dash.data / calc / draw / onData / params. */
(function () {
  const SOURCES = {
    raw: { url: 'data/smoking_health_clean.csv', format: 'csv' },
    stats: { url: 'outputs/stats.json', format: 'json' },
  };
  const DEFAULTS = { gender: '', region: '', age: '' };
  let params = Object.assign({}, DEFAULTS);
  const loaded = {}, status = {}, calcs = {}, draws = [], listeners = [];
  let cache = {};
  Object.keys(SOURCES).forEach((k) => (status[k] = 'loading'));

  function data(id) {
    if (SOURCES[id]) return { status: status[id], data: status[id] === 'ok' ? loaded[id] : [] };
    const c = calcs[id];
    if (!c) return { status: 'missing', data: null };
    if (cache[id]) return cache[id];
    const ins = c.inputs.map(data);
    const bad = ins.find((d) => d.status !== 'ok');
    if (bad) return { status: bad.status, data: null };
    let out;
    try { out = { status: 'ok', data: c.fn(...ins.map((d) => d.data)) }; }
    catch (e) { console.error(id, e); out = { status: 'error', data: null }; }
    return (cache[id] = out);
  }

  function render() {
    cache = {};
    listeners.forEach((fn) => { try { fn(); } catch (e) { console.error(e); } });
    draws.forEach(([name, fn]) => document.querySelectorAll('[data-draw="' + name + '"]').forEach((el) => { try { fn(el); } catch (e) { console.error(name, e); } }));
  }

  window.dash = {
    data,
    calc(id, spec) { calcs[id] = spec; },
    draw(name, fn) { draws.push([name, fn]); },
    onData(fn) { listeners.push(fn); },
    params() { return Object.assign({}, params); },
    setParams(p) { Object.entries(p).forEach(([k, v]) => { params[k] = v == null ? '' : v; }); render(); },
    resetParams() { params = Object.assign({}, DEFAULTS); render(); },
    setLink(id) { history.replaceState(null, '', '#' + id); },
    colors: ['#F2A93B', '#4FB3A9', '#6FA8DC', '#E07A5F', '#C9C2B4'],
  };

  window.addEventListener('DOMContentLoaded', () => {
    render();
    Object.entries(SOURCES).forEach(([id, s]) => {
      fetch(s.url).then((r) => (s.format === 'csv' ? r.text() : r.json())).then((body) => {
        loaded[id] = s.format === 'csv' ? d3.csvParse(body) : body.rows;
        status[id] = 'ok';
        render();
      }).catch((e) => { console.error(id, e); status[id] = 'error'; render(); });
    });
    let t;
    window.addEventListener('resize', () => { clearTimeout(t); t = setTimeout(render, 150); });
  });
})();

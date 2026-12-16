// Stairs in variant A: keyboard + touch pad + click/tap routing, both directions, desktop + 390.
// Run: node .scratch/personal/stairs-test.js <outdir>
const { chromium } = require('/tmp/personal-check/node_modules/playwright');
const F = 'file:///Users/msv/codeforfun/prehog/.scratch/personal/mockup.html';
const out = process.argv[2] || '.';
const results = []; const ok = (n, c, i = '') => results.push([c ? 'PASS' : 'FAIL', n, i]);
(async () => {
  const b = await chromium.launch({ channel: 'chrome' });
  for (const W of [['desktop', 1440, 900], ['390', 390, 844]]) {
    const p = await b.newPage({ viewport: { width: W[1], height: W[2] }, hasTouch: W[0] === '390' });
    const errs = []; p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
    await p.goto(`${F}?v=A&w=${W[0]}`); await p.waitForFunction(() => window.__personal);
    const tag = `A/${W[0]}`;
    // trace: record every platform visited, any air/climb frames
    await p.evaluate(() => { const g = window.__personal; window.__tr = { plats: [], air: 0, climb: 0 }; const tick = () => { const P = g.P, t = window.__tr; const id = P.plat && P.plat.id; if (t.plats.at(-1) !== id) t.plats.push(id); if (P.st === 'air') t.air++; if (P.st === 'climb') t.climb++; requestAnimationFrame(tick); }; tick(); });
    const reset = () => p.evaluate(() => { window.__tr.plats = []; window.__tr.air = 0; window.__tr.climb = 0; });
    const tr = () => p.evaluate(() => ({ ...window.__tr, at: { x: Math.round(window.__personal.P.x), y: Math.round(window.__personal.P.y), plat: window.__personal.P.plat.id, st: window.__personal.P.st } }));
    const put = (x, plat) => p.evaluate(([x, plat]) => { const g = window.__personal; const q = g.L.platforms.find((q) => q.id === plat); g.P.x = x; g.P.y = q.y; g.P.plat = q; g.P.st = 'ground'; g.P.vy = 0; }, [x, plat]);
    const hold = async (keys, ms) => { for (const k of keys) await p.keyboard.down(k); await p.waitForTimeout(ms); for (const k of keys.reverse()) await p.keyboard.up(k); await p.waitForTimeout(150); };
    const idle = () => p.waitForFunction(() => !window.__personal.auto, null, { timeout: 30000 }).catch(() => {});
    const go = async (id) => { await p.evaluate((id) => { const g = window.__personal; const t = g.L.things.find((t) => t.id === id); g.goTo(t.x, g.platAt(t.x, t.y, 4)); }, id); await idle(); await p.waitForTimeout(200); };
    const st = await p.evaluate(() => { const s = window.__personal.L.stairs[0]; return { x: s.x, foot: s.foot, treads: s.treads.map((t) => t.id) }; });

    // 1. keyboard UP: from floor right of the foot, just hold ←
    await put(st.foot + 200, 'ground'); await reset();
    await hold(['ArrowLeft'], 1500);
    let t = await tr();
    ok(`${tag} kbd ← walks up stairs to loft`, t.plats.includes('loft') && st.treads.every((id) => t.plats.includes(id)), JSON.stringify(t));
    ok(`${tag} kbd up: no fall/hop, no climb`, t.air === 0 && t.climb === 0, `air=${t.air} climb=${t.climb}`);

    // 2. keyboard DOWN: from loft, hold →
    await put(st.x - 150, 'loft'); await reset();
    await hold(['ArrowRight'], 1300);
    t = await tr();
    ok(`${tag} kbd → walks down stairs to floor`, t.at.plat === 'ground' && st.treads.every((id) => t.plats.includes(id)), JSON.stringify(t));
    ok(`${tag} kbd down: no fall/hop, no climb`, t.air === 0 && t.climb === 0, `air=${t.air} climb=${t.climb}`);
    await p.screenshot({ path: `${out}/stairs-${W[0]}-kbd-down.png` });

    // 3. floor passes under, left→right (car → hoops) without touching stairs
    await go('car'); await reset();
    await hold(['ArrowRight'], 2000);
    t = await tr();
    ok(`${tag} kbd → on floor passes under stairs`, t.plats.every((id) => id === 'ground') && t.at.x > st.foot, JSON.stringify(t));

    // 4. ↓ + ← on floor: duck under stairs (right→left)
    await reset();
    await hold(['ArrowDown', 'ArrowLeft'], 1600);
    t = await tr();
    ok(`${tag} kbd ↓+← stays on floor under stairs`, t.plats.every((id) => id === 'ground') && t.at.x < st.x, JSON.stringify(t));

    // 5. ↓ on a tread hops off
    await put(st.x + 300, st.treads[2]); await reset();
    await hold(['ArrowDown'], 500);
    t = await tr(); ok(`${tag} kbd ↓ on tread hops off to floor`, t.at.plat === 'ground', JSON.stringify(t));

    // 6. click-routing: floor (hoops) → TV on loft uses stairs, not ladder/wall
    await go('hoops'); await reset(); await go('tv');
    t = await tr(); let near = await p.evaluate(() => window.__personal.near && window.__personal.near.id);
    ok(`${tag} route hoops→tv via stairs`, near === 'tv' && t.climb === 0 && st.treads.every((id) => t.plats.includes(id)), JSON.stringify(t));
    // and back down
    await reset(); await go('rocket');
    t = await tr(); near = await p.evaluate(() => window.__personal.near && window.__personal.near.id);
    ok(`${tag} route tv→rocket via stairs`, near === 'rocket' && t.climb === 0 && st.treads.every((id) => t.plats.includes(id)), JSON.stringify(t));
    // floor → floor across the foot never climbs the stairs
    await reset(); await go('car');
    t = await tr(); near = await p.evaluate(() => window.__personal.near && window.__personal.near.id);
    ok(`${tag} route rocket→car stays on floor`, near === 'car' && t.plats.every((id) => id === 'ground'), JSON.stringify(t));
    // far-left floor → loft still prefers the wall (closer)
    await go('hobbies'); await reset(); await go('swing');
    t = await tr(); near = await p.evaluate(() => window.__personal.near && window.__personal.near.id);
    ok(`${tag} route hobbies→swing via wall (closer)`, near === 'swing' && t.climb > 0, JSON.stringify(t));

    // 7. tap a tread on screen → walks onto stairs
    await put(st.foot + 60, 'ground'); await p.waitForTimeout(900); // camera settles with the stairs in view
    const tread = await p.evaluate((id) => { const g = window.__personal, q = g.L.platforms.find((q) => q.id === id), r = document.getElementById('vp').getBoundingClientRect(), S = parseFloat(getComputedStyle(document.getElementById('vp')).getPropertyValue('--s')); return { x: r.left + (q.x + q.w / 2 - g.cam.x) * S, y: r.top + (q.y - 20 - g.cam.y) * S }; }, st.treads[3]);
    await reset(); await p.mouse.click(tread.x, tread.y); await idle(); await p.waitForTimeout(200);
    t = await tr(); ok(`${tag} tap on tread walks up onto it`, t.at.plat === st.treads[3] && t.climb === 0, JSON.stringify(t));
    await p.screenshot({ path: `${out}/stairs-${W[0]}-on-tread.png` });

    // 8. touch pad (mobile): hold ◀ climbs stairs, ▶ comes down
    if (W[0] === '390') {
      await put(st.foot + 150, 'ground'); await reset();
      const pb = async (k, ms) => { const bb = await p.locator(`[data-k="${k}"]`).boundingBox(); await p.mouse.move(bb.x + bb.width / 2, bb.y + bb.height / 2); await p.mouse.down(); await p.waitForTimeout(ms); await p.mouse.up(); await p.waitForTimeout(150); };
      await pb('left', 1500); t = await tr();
      ok(`${tag} pad ◀ up stairs to loft`, t.plats.includes('loft') && t.air === 0, JSON.stringify(t));
      await reset(); await pb('right', 1800); t = await tr();
      ok(`${tag} pad ▶ down stairs to floor`, t.at.plat === 'ground' && t.air === 0, JSON.stringify(t));
    }
    // hero shot: mid-stairs
    await put(st.x + 260, st.treads[2]); await p.waitForTimeout(700);
    await p.screenshot({ path: `${out}/A-stairs-${W[0]}.png` });
    ok(`${tag} no console errors`, errs.length === 0, errs.join(' | '));
    await p.close();
  }
  for (const r of results) console.log(r.join('  '));
  console.log(results.filter((r) => r[0] === 'FAIL').length, 'failures of', results.length);
  await b.close();
})();

/* Crawler HUD GM — a picture for each kind of Mob (hud-v65).
 * One picture per Mob name, so four Gnawtria share it and it comes back the next time you use them. It's shrunk here,
 * kept on this device, and saved to the campaign (table mob_pics) so your other devices and the players' attack
 * alerts can show it. Players only fetch the picture of a Mob that attacks them.
 */
(function (root) {
  'use strict';
  const HUD = root.HUD; const { esc } = HUD;
  const GMx = () => root.GM || {}; const api = () => GMx().api || {};
  const OK = /^data:image\/(webp|jpeg|png);base64,[A-Za-z0-9+/=]+$/;
  const read = () => { try { return JSON.parse(localStorage.getItem('gm.pics') || '{}') || {}; } catch (e) { return {}; } };
  const S = { map: read(), remote: {}, old: false };
  const save = () => { try { localStorage.setItem('gm.pics', JSON.stringify(S.map)); return true; } catch (e) { return false; } };
  const on = () => !!(GMx().sb && GMx().cloud && GMx().campaign && !S.old);
  const key = (name) => 'm-' + String(name || '').toLowerCase().replace(/ ×\d+$/, '').normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 80);
  // Pictures that ship with the app (hud-v66: Krampus!, First Floor). One you add yourself later wins, and Remove hides it.
  const T0 = 1798084000000; const BASE = {};
  const SHIP = ['crow', 'fox', 'the-witch', 'teddy-bear', 'snowman-guard', 'gremlin', 'undead-elf', 'reindead', 'krampus', 'ice-goblin', 'aaron-lee', 'betrice-lee', 'toy-soldier', 'sour-gummy'];
  const cur = (k) => { const a = S.map[k]; const b = BASE[k]; return a && (!b || num(a.t) > b.t) ? a : b || a; };
  const num = (v) => (Number.isFinite(+v) ? +v : 0);
  const ship = () => Promise.all(SHIP.map(async (n) => { try {
    const r = await fetch(`gm/pics/${n}.webp`); if (!r.ok) return; const b = await r.blob();
    const d = await new Promise((ok, no) => { const f = new FileReader(); f.onload = () => ok(String(f.result).replace(/^data:[^;]*;/, 'data:image/webp;')); f.onerror = no; f.readAsDataURL(b); });
    BASE['m-' + n] = { d, t: T0 };
  } catch (e) { /* offline: they show once the app is back online */ } })).then(() => { if (!HUD.modal.isOpen()) redraw(); });
  const get = (name) => { const p = cur(key(name)); return p && OK.test(p.d || '') ? p.d : ''; };
  const missing = (e) => /mob_pics|schema cache|does not exist/i.test((e && e.message) || '');

  // Longest side 520 px, whole picture kept (nobody's head gets cropped)
  const shrink = (file) => new Promise((ok, no) => {
    const url = URL.createObjectURL(file); const img = new Image();
    img.onerror = () => { URL.revokeObjectURL(url); no(new Error('That file isn’t a picture this browser can open. Try a JPG or PNG.')); };
    img.onload = () => {
      const k = Math.min(1, 520 / Math.max(img.naturalWidth, img.naturalHeight)); const c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(img.naturalWidth * k)); c.height = Math.max(1, Math.round(img.naturalHeight * k));
      const x = c.getContext('2d'); x.fillStyle = '#0A1016'; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url);
      let d = c.toDataURL('image/webp', 0.8); if (!d.startsWith('data:image/webp')) d = c.toDataURL('image/jpeg', 0.8);
      ok(d);
    };
    img.src = url;
  });
  const redraw = () => { if (GMx().atkRedraw && GMx().atkRedraw()) return; if (api().render) api().render(); };

  async function push(k) {
    const p = cur(k); if (!p || !p.d || !on() || S.remote[k] === p.t) return true;
    const { error } = await GMx().sb.from('mob_pics').upsert({ campaign_id: GMx().campaign.id, key: k, data: p.d, v: p.t }, { onConflict: 'campaign_id,key' });
    if (error) { if (missing(error)) S.old = true; else throw error; return false; }
    S.remote[k] = p.t; return true;
  }
  async function set(name, file) {
    try {
      const d = await shrink(file); if (!OK.test(d)) throw new Error('That picture couldn’t be read.');
      const k = key(name); S.map[k] = { d, t: Date.now() }; const kept = save(); redraw();
      const up = await push(k);
      HUD.toast(up && on() ? `Every ${esc(name)} uses it now, and players see it when one attacks.` : S.old ? 'Saved on this device. To show it to players, run supabase/schema.sql again.' : kept ? 'Saved on this device.' : 'This device is out of storage, so the picture lasts until you close the console.', { title: 'Picture added', ms: 5000 });
    } catch (e) { HUD.toast(esc(e.message || String(e)), { title: 'No picture added', kind: 'bad', ms: 7000 }); }
  }
  function choose(name) {
    const i = document.createElement('input'); i.type = 'file'; i.accept = 'image/*'; i.id = 'mob-pic-file'; i.hidden = true;
    const old = document.getElementById(i.id); if (old) old.remove();
    i.addEventListener('change', () => { const f = i.files && i.files[0]; i.remove(); if (f) set(name, f); });
    document.body.appendChild(i); i.click();
  }
  async function drop(name) {
    const k = key(name); if (BASE[k]) S.map[k] = { d: '', t: Date.now() }; else delete S.map[k]; delete S.remote[k]; save(); redraw();
    if (on()) { const { error } = await GMx().sb.from('mob_pics').delete().eq('campaign_id', GMx().campaign.id).eq('key', k); if (error && !missing(error)) HUD.toast(esc(error.message), { title: 'Still in the campaign', kind: 'bad' }); }
  }
  // Pictures added on another device: fetch only what this one doesn't have
  async function load() {
    S.remote = {}; S.old = false; if (!on()) return;
    const id = GMx().campaign.id;
    const { data, error } = await GMx().sb.from('mob_pics').select('key, v').eq('campaign_id', id); if (error) { if (missing(error)) S.old = true; return; }
    (data || []).forEach((r) => { S.remote[r.key] = Number(r.v); });
    const want = (data || []).filter((r) => { const p = cur(r.key) || (SHIP.includes(r.key.slice(2)) ? { t: T0 } : null); return !p || num(p.t) < Number(r.v); }).map((r) => r.key);
    for (let i = 0; i < want.length; i += 10) {
      const r = await GMx().sb.from('mob_pics').select('key, data, v').eq('campaign_id', id).in('key', want.slice(i, i + 10)); if (r.error) return;
      (r.data || []).forEach((x) => { if (OK.test(x.data || '')) S.map[x.key] = { d: x.data, t: Number(x.v) }; });
    }
    if (want.length) { save(); if (!HUD.modal.isOpen()) redraw(); }
  }
  // The picture, or a place to add one. A tap picks a file.
  const thumb = (name, cls) => { const d = get(name);
    return `<button class="mob-pic ${cls || ''} ${d ? 'has' : ''}" data-g="pic-add" data-name="${esc(name)}" aria-label="${d ? 'Change' : 'Add'} the picture of ${esc(name)}">${d ? `<img src="${d}" alt="">` : `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h4l2-3h4l2 3h4v13H4z" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="13" r="4" fill="none" stroke="currentColor" stroke-width="2"/></svg><span>Add picture</span>`}</button>`; };
  const img = (name, cls) => { const d = get(name); return d ? `<img class="${cls || ''}" src="${d}" alt="">` : ''; };
  root.GMPic = { key, get, thumb, img, load, push, stamp: (name) => (cur(key(name)) || {}).t, act: { 'pic-add': (el) => choose(el.dataset.name), 'pic-del': (el) => drop(el.dataset.name) }, set, state: S };
  setTimeout(ship, 0);
})(window);

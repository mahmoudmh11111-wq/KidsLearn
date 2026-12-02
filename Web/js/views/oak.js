// Parent Zone › Download from Oak: lesson videos and captions straight from Oak National
// Academy's official API into the app. The parent's own API key is typed in once and kept only
// in this iPad's Keychain (never in the app's code).
import { h, formatBytes, plural } from '../util.js';
import { stages } from '../content.js';
import { toast, busy, confirmBox, progressBar } from '../ui.js';
import { call, on, isNative } from '../bridge.js';
import { videoKeys, forgetVideos } from '../videos.js';

const KEY_PAGE = 'open-api.thenational.academy';

/** Subjects whose lessons come from Oak (their lesson ids are Oak's lesson slugs). */
function oakSubjects() {
  const out = [];
  for (const st of stages()) {
    for (const sub of st.subjects || []) {
      const src = `${sub.source || ''} ${st.source || ''}`;
      if (/oak/i.test(src) && (sub.units || []).length) out.push({ stage: st, subject: sub, id: `${st.id}/${sub.id}` });
    }
  }
  return out;
}

export function oakView() {
  const wrap = h('div');
  if (!isNative) {
    wrap.append(h('div', { class: 'panel' }, h('h2', null, '⬇️ Download from Oak'),
      h('p', null, 'This works in the Kids Learn iPad app.')));
    return wrap;
  }

  let choice = null;          // selected subject id
  const picked = new Set();   // selected unit keys
  let recent = [];            // last few finished lessons

  const listen = (name, fn) => {
    const off = on(name, (v) => { if (!wrap.isConnected) { off(); return; } fn(v); });
  };
  listen('oakProgress', (p) => renderProgress(p));
  listen('oakItem', (it) => {
    if (it.outcome === 'downloaded') forgetVideos();
    recent = [it, ...recent].slice(0, 6);
    renderRecent();
  });
  listen('oakFinished', (s) => {
    forgetVideos();
    toast(s.error ? '⚠️ ' + s.error : `✅ Finished: ${plural(s.downloaded || 0, 'video')} downloaded`, 4000);
    load();
  });

  const progressBox = h('div');
  const recentBox = h('div');

  async function load() {
    let st;
    try { st = await call('oakStatus'); } catch (e) { wrap.replaceChildren(h('div', { class: 'panel' }, h('p', null, 'Could not start: ' + e.message))); return; }
    const keys = await videoKeys(true);
    const parts = [keyPanel(st.hasKey)];
    if (st.hasKey) {
      parts.push(st.running ? runningPanel(st.progress) : pickPanel(keys));
      if (st.summary && !st.running) parts.push(summaryPanel(st.summary));
    }
    wrap.replaceChildren(...parts);
  }

  // ---- API key ------------------------------------------------------------------------
  function keyPanel(hasKey) {
    if (hasKey) {
      return h('div', { class: 'panel' },
        h('h2', null, '🔑 Oak API key'),
        h('p', null, '✅ Your key is saved on this iPad only (in its secure Keychain). It is not in the app or on GitHub.'),
        h('div', { class: 'row' }, h('button', { class: 'btn btn-grey btn-small', onclick: async () => {
          if (!(await confirmBox('Remove the Oak API key from this iPad?', 'Remove'))) return;
          await call('oakForgetKey');
          toast('Key removed');
          load();
        } }, '🗑️ Remove key')));
    }
    const input = h('input', { type: 'password', placeholder: 'Paste your Oak API key', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', style: { width: '100%', maxWidth: '420px', height: '46px', fontSize: '18px', padding: '0 12px', borderRadius: '10px', border: '1px solid #ccc' } });
    const save = async () => {
      if (!input.value.trim()) { toast('Paste your key first'); return; }
      const done = busy('Checking the key with Oak…');
      try {
        await call('oakSetKey', { key: input.value });
        input.value = '';
        toast('✅ Key saved on this iPad');
        done();
        load();
      } catch (e) { done(); toast('⚠️ ' + e.message, 4000); }
    };
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter') save(); });
    return h('div', { class: 'panel' },
      h('h2', null, '🔑 Add your Oak API key'),
      h('p', null, 'Oak shares its lesson videos through a free API key. Request one at ', h('b', null, KEY_PAGE), ' (tap "Request an API key"), then paste it here. You only do this once.'),
      h('p', null, 'The key is checked with Oak, then kept only on this iPad, in its secure Keychain.'),
      h('div', { class: 'row' }, input, h('button', { class: 'btn btn-blue', onclick: save }, 'Save key')));
  }

  // ---- choose what to download ------------------------------------------------------------
  function pickPanel(keys) {
    const subjects = oakSubjects();
    if (!subjects.length) return h('div', { class: 'panel' }, h('p', null, 'No Oak lessons found in the app.'));
    if (!choice || !subjects.some((s) => s.id === choice)) choice = subjects[0].id;
    const current = subjects.find((s) => s.id === choice);

    const select = h('select', { style: { fontSize: '17px', height: '40px', borderRadius: '10px' }, onchange: () => { choice = select.value; picked.clear(); load(); } },
      subjects.map((s) => h('option', { value: s.id, selected: s.id === choice }, `${s.stage.title} · ${s.subject.emoji || ''} ${s.subject.title}`)));

    const units = (current.subject.units || []).map((u) => {
      const lessons = (u.lessons || []).filter((l) => l.video !== false);
      const ukey = `${current.stage.id}/${current.subject.id}/${u.id}`;
      const have = lessons.filter((l) => keys.has(lessonKeyFor(current, u, l))).length;
      return { u, ukey, lessons, have };
    }).filter((x) => x.lessons.length);
    if (!picked.size) for (const x of units) if (x.have < x.lessons.length) picked.add(x.ukey);

    const countBox = h('b');
    const startBtn = h('button', { class: 'btn btn-green btn-big', onclick: () => start(current, units, keys) });
    const refresh = () => {
      const todo = units.filter((x) => picked.has(x.ukey)).reduce((n, x) => n + x.lessons.length - x.have, 0);
      countBox.textContent = plural(todo, 'video');
      startBtn.textContent = todo ? `⬇️ Download ${plural(todo, 'video')}` : '⬇️ Nothing new to download';
      startBtn.disabled = !todo;
    };

    const rows = units.map((x) => {
      const box = h('input', { type: 'checkbox', checked: picked.has(x.ukey), onchange: () => { box.checked ? picked.add(x.ukey) : picked.delete(x.ukey); refresh(); } });
      const done = x.have >= x.lessons.length;
      return h('label', { class: 'oak-unit', style: { display: 'flex', gap: '10px', alignItems: 'center', padding: '6px 0', borderTop: '1px solid rgba(0,0,0,.08)' } },
        box, h('span', null, `${x.u.emoji || '📘'} ${x.u.title}`),
        h('span', { style: { marginLeft: 'auto', opacity: 0.7, whiteSpace: 'nowrap' } }, done ? `✅ ${x.have}/${x.lessons.length}` : `${x.have}/${x.lessons.length} on iPad`));
    });
    const all = (val) => { picked.clear(); if (val) units.forEach((x) => picked.add(x.ukey)); rows.forEach((r, i) => { r.querySelector('input').checked = val; }); refresh(); };
    refresh();

    return h('div', { class: 'panel' },
      h('h2', null, '⬇️ Download lesson videos from Oak'),
      h('p', null, 'Choose a subject and its units. Each video goes straight into its lesson, with captions. Videos already on the iPad are skipped, and lessons Oak doesn\'t share are left out.'),
      h('div', { class: 'row' }, select,
        h('button', { class: 'btn btn-white btn-small', onclick: () => all(true) }, 'Select all'),
        h('button', { class: 'btn btn-white btn-small', onclick: () => all(false) }, 'Select none')),
      h('div', { style: { margin: '10px 0' } }, rows),
      h('p', null, 'To download: ', countBox, ' (about 70 MB each). Keep Kids Learn open; the iPad stays awake until it finishes.'),
      h('div', { class: 'row' }, startBtn));
  }

  async function start(current, units, keys) {
    const items = [];
    for (const x of units) {
      if (!picked.has(x.ukey)) continue;
      for (const l of x.lessons) {
        const key = lessonKeyFor(current, x.u, l);
        if (!keys.has(key)) items.push({ key, slug: l.id, title: l.title });
      }
    }
    if (!items.length) { toast('Nothing new to download'); return; }
    let info = {};
    try { info = await call('storageInfo'); } catch {}
    const need = items.length * 70 * 1024 * 1024;
    if (info.free && info.free < need * 1.1 &&
        !(await confirmBox(`These videos need about ${formatBytes(need)}, but only ${formatBytes(info.free)} is free on this iPad. Start anyway?`, 'Start'))) return;
    try {
      await call('oakDownload', { items });
      recent = [];
      load();
    } catch (e) { toast('⚠️ ' + e.message, 4000); }
  }

  // ---- while downloading -----------------------------------------------------------------
  function runningPanel(p) {
    const panel = h('div', { class: 'panel' },
      h('h2', null, '⬇️ Downloading from Oak…'),
      progressBox, recentBox,
      h('p', null, 'Keep Kids Learn open. The iPad stays awake until it finishes.'),
      h('div', { class: 'row' }, h('button', { class: 'btn btn-grey', onclick: async () => {
        await call('oakCancel');
        toast('Stopping…');
      } }, '⏹️ Stop')));
    renderProgress(p || {});
    renderRecent();
    return panel;
  }

  function renderProgress(p) {
    if (!p || !p.total) return;
    const part = p.expected > 0 ? p.received / p.expected : 0;
    const overall = ((p.index || 1) - 1 + (p.phase === 'downloading' ? part : 0)) / p.total;
    const what = p.phase === 'downloading'
      ? `${formatBytes(p.received || 0)}${p.expected > 0 ? ' of ' + formatBytes(p.expected) : ''}`
      : p.phase === 'captions' ? 'getting captions…' : 'checking…';
    progressBox.replaceChildren(
      h('p', null, h('b', null, `${p.index} of ${p.total}: `), p.title || ''),
      progressBar(p.phase === 'downloading' ? part : 0, '#06B48A'),
      h('p', { style: { opacity: 0.75 } }, what),
      h('p', null, h('b', null, 'All: '), `${Math.round(overall * 100)}%`),
      progressBar(overall));
  }

  function renderRecent() {
    const icon = { downloaded: '✅', skipped: '⏭️', unavailable: '🚫', failed: '⚠️' };
    const label = { downloaded: 'downloaded', skipped: 'already on iPad', unavailable: 'Oak doesn\'t share this video', failed: 'failed' };
    recentBox.replaceChildren(...recent.map((it) => h('p', { style: { margin: '2px 0', fontSize: '15px' } },
      `${icon[it.outcome] || '•'} ${it.title} — ${label[it.outcome] || it.outcome}${it.error ? ': ' + it.error : ''}`)));
  }

  function summaryPanel(s) {
    return h('div', { class: 'panel' },
      h('h2', null, s.cancelled ? '⏹️ Stopped' : '✅ Last download'),
      s.error ? h('p', null, '⚠️ ' + s.error) : null,
      h('p', null, `Downloaded: ${s.downloaded || 0} · Already on iPad: ${s.skipped || 0} · Not shared by Oak: ${s.unavailable || 0} · Failed: ${s.failed || 0}`),
      s.failed ? h('p', null, 'Tap Download again to retry the failed ones.') : null,
      s.unavailable ? h('p', null, 'Oak keeps some videos on its website only. You can still add those by hand in Videos.') : null);
  }

  load();
  return wrap;
}

function lessonKeyFor(current, unit, lesson) {
  return [current.stage.id, current.subject.id, unit.id, lesson.id].join('__');
}

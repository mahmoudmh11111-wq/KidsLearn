// Parent Zone (behind a grown-ups-only question): videos, children, progress, lesson notes,
// settings, content packs and backups.
import { diag as voiceDiag, engineState, startNaturalVoice } from '../voice/natural.js';
import { h, lessonKey, unitKey, formatBytes, plural, norm } from '../util.js';
import { go } from '../nav.js';
import { stages, getSubject, getUnitMeta, getUnit, validatePack, getPackErrors, getCatalog } from '../content.js';
import * as store from '../store.js';
import { ageGroup } from '../age.js';
import { screen, modal, toast, busy, confirmBox, progressBar, stars } from '../ui.js';
import { printKeywordsSheet, hasKeywords, keywordPicture } from '../worksheet.js';
import { speak, stopSpeaking } from '../speech.js';
import { sfx } from '../sfx.js';
import { call, on, isNative, readPack } from '../bridge.js';
import { isCaptionFile } from '../captions.js';
import { videoKeys, captionKeys, forgetVideos, lessonIndex, matchFile, openVideo } from '../videos.js';
import { editProfile, unitProgress, subjectProgress } from './kid.js';
import { oakView } from './oak.js';

let unlockedUntil = 0;

/** Asks a grown-up maths question before opening parent-only things. */
export function parentGate(onPass) {
  if (Date.now() < unlockedUntil) { onPass(); return; }
  stopSpeaking();
  const a = 3 + Math.floor(Math.random() * 7), b = 3 + Math.floor(Math.random() * 7);
  const input = h('input', { class: 'text-input', type: 'number', inputmode: 'numeric', style: { textAlign: 'center', fontSize: '34px' } });
  const m = modal({
    title: '🔒 For grown-ups',
    body: [h('div', { class: 'gate-q' }, `${a} × ${b} = ?`), input],
    actions: [
      { label: 'Cancel', cls: 'btn-grey' },
      { label: 'Open', cls: 'btn-green', onClick: () => {
        if (Number(input.value) === a * b) { unlockedUntil = Date.now() + 10 * 60 * 1000; setTimeout(onPass, 50); return false; }
        toast('Not quite — ask a grown-up!');
        input.value = '';
        return true;
      } },
    ],
  });
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter') m.el.querySelector('.btn-green').click(); });
  setTimeout(() => input.focus(), 250);
}

export function viewParent(section, rest) {
  if (Date.now() >= unlockedUntil) {
    const retry = () => parentGate(() => go(location.hash));
    retry();
    return screen({ title: '🔒 Parent Zone', back: () => go(store.activeProfile() ? '#/home' : '#/profiles'),
      body: h('div', { class: 'exam-intro' }, h('div', { class: 'big-emoji' }, '🔒'), h('p', null, 'This part is for grown-ups.'), h('button', { class: 'btn btn-blue btn-big', onclick: retry }, 'Unlock')) });
  }
  unlockedUntil = Date.now() + 10 * 60 * 1000;
  const back = () => go(section ? '#/parent' : (store.activeProfile() ? '#/home' : '#/profiles'));
  const s = { oak: oakView, videos, children, report, lessons, settings: settingsView, packs, backup, about }[section];
  const body = s ? s(rest) : menu();
  return screen({ title: '🔒 Parent Zone' + (section ? ' · ' + (TITLES[section] || '') : ''), back, body, cls: 'parent' });
}

const TITLES = { oak: 'Download from Oak', videos: 'Videos', children: 'Children', report: 'Progress', lessons: 'Lesson notes', settings: 'Settings', packs: 'Content packs', backup: 'Backup', about: 'About' };

function menu() {
  const tile = (icon, title, text, to) => h('button', { class: 'menu-tile', onclick: () => go('#/parent/' + to) }, h('span', { class: 'mi' }, icon), h('b', null, title), h('span', null, text));
  return h('div', null,
    h('div', { class: 'menu-grid' },
      tile('🎬', 'Videos', 'Add lesson videos from Files or Photos and match them to lessons.', 'videos'),
      tile('⬇️', 'Download from Oak', 'Get lesson videos and captions straight from Oak into each lesson.', 'oak'),
      tile('👧', 'Children', 'Add children, change age group (3, 4 or 6), names and pictures.', 'children'),
      tile('📊', 'Progress', 'See lessons, stars and unit quiz scores for each child.', 'report'),
      tile('📋', 'Lesson notes', 'Key points, words, misconceptions, tips and full video transcripts.', 'lessons'),
      tile('⚙️', 'Settings', 'Voice speed, accent, sounds, lesson order and quiz unlocking.', 'settings'),
      tile('📦', 'Content packs', 'Add new stages (KG, Year 2…) or subjects without reinstalling.', 'packs'),
      tile('💾', 'Backup', 'Save or restore all children and progress.', 'backup'),
      tile('ℹ️', 'About', 'Where the lessons come from.', 'about')),
    getPackErrors().length ? h('div', { class: 'panel' }, h('h2', null, '⚠️ Content pack problems'), getPackErrors().map((e) => h('p', null, `${e.name}: ${e.error}`))) : null);
}

// ---- videos and captions ---------------------------------------------------------------
const stripExt = (name) => name.replace(/\.[^.]+$/, '');

function videos() {
  const wrap = h('div');
  const load = async () => {
    wrap.replaceChildren(h('div', { class: 'panel' }, h('p', null, 'Loading…')));
    let list;
    try { list = await call('listVideos'); } catch (e) { wrap.replaceChildren(h('div', { class: 'panel' }, h('p', null, 'Could not read videos: ' + e.message))); return; }
    forgetVideos();
    const keys = await videoKeys(true);
    const ccKeys = await captionKeys();
    const index = lessonIndex();
    const byKey = new Map(index.map((x) => [x.key, x]));
    const placedElsewhere = [...(list.videos || []), ...(list.captions || [])].filter((v) => !byKey.has(stripExt(v.name)));
    const unassigned = [...(list.inbox || []), ...placedElsewhere];
    let info = {};
    try { info = await call('storageInfo'); } catch {}
    let withCC = 0;
    for (const k of keys) if (ccKeys.has(k)) withCC++;
    wrap.replaceChildren(
      h('div', { class: 'panel' },
        h('h2', null, '➕ Add videos and captions'),
        h('p', null, 'Choose videos and their caption files (.vtt or .srt) together — or a whole folder, like "Oak Year 1 Science" made by oak_video_downloader.py. Files named like the lesson ("01 - Naming mammals.mp4" + "01 - Naming mammals.vtt") are matched to the right lesson automatically.'),
        h('div', { class: 'row' },
          h('button', { class: 'btn btn-blue', onclick: () => pick('pickVideos', { source: 'files', multiple: true }) }, '📁 Videos + captions'),
          h('button', { class: 'btn btn-green', onclick: () => pick('pickFolder', {}) }, '🗂️ A whole folder'),
          isNative ? h('button', { class: 'btn btn-purple', onclick: () => pick('pickVideos', { source: 'photos', multiple: true }) }, '🖼️ From Photos') : null,
          h('button', { class: 'btn btn-grey', onclick: load }, '🔄 Refresh')),
        isNative ? h('p', null, 'Tip: you can also copy files from a computer into ', h('b', null, 'Files › On My iPad › Kids Learn › Videos › Inbox'), ' (or with iTunes File Sharing on Windows), then tap Refresh.') : null,
        h('p', null, `On this iPad: ${plural(keys.size, 'lesson video')}, ${withCC} with captions · ${formatBytes(info.videos || 0)} used · ${formatBytes(info.free || 0)} free.`),
        h('p', null, 'Captions built into a video file are found and used automatically the first time it plays.')),
      ...(unassigned.length ? [matchPanel(unassigned, index, load)] : []),
      lessonVideoBrowser(keys, ccKeys, load));
  };
  const pick = async (cmd, args) => {
    const done = busy(cmd === 'pickFolder' ? 'Choose the folder…' : 'Choose your files…');
    const off = on('importProgress', ({ done: n, total }) => done(`Copying files… ${n} of ${total}`));
    try {
      const added = await call(cmd, args);
      if (added && added.length) {
        const cc = added.filter((f) => f.kind === 'captions').length;
        toast(`📥 ${plural(added.length - cc, 'video')} and ${plural(cc, 'caption file')} added`);
      }
    } catch (e) { toast('Could not add the files: ' + e.message); }
    off();
    done();
    load();
  };
  load();
  return wrap;
}

function lessonOptions(index, selected) {
  const sel = h('select', { class: 'text-input', style: { fontSize: '16px', padding: '8px' } }, h('option', { value: '' }, '— choose a lesson —'));
  let group = null, last = '';
  for (const x of index) {
    const label = `${x.subject} · ${x.unit}`;
    if (label !== last) { group = h('optgroup', { label }); sel.appendChild(group); last = label; }
    group.appendChild(h('option', { value: x.key, selected: x.key === selected ? true : null }, x.title));
  }
  return sel;
}

function matchPanel(files, index, reload) {
  const matches = files.map((f) => ({ f, m: matchFile(f.name, index) }));
  // A title shared by two subjects: pick the subject most of the other files in this batch belong to.
  const votes = {};
  for (const { m } of matches) if (m && m.sure) votes[m.lesson.subject] = (votes[m.lesson.subject] || 0) + 1;
  for (const x of matches) {
    if (x.m && x.m.options) {
      x.m.lesson = [...x.m.options].sort((a, b) => (votes[b.subject] || 0) - (votes[a.subject] || 0))[0];
      x.m.sure = (votes[x.m.lesson.subject] || 0) > 0;
    }
  }
  // Videos first, each followed by its caption file.
  const order = (x) => (x.m ? '0' : '1') + x.f.name.replace(/\.[^.]+$/, '').toLowerCase() + (isCaptionFile(x.f.name) ? '\u0001' : '\u0000');
  matches.sort((a, b) => order(a).localeCompare(order(b), undefined, { numeric: true }));
  const rows = matches.map(({ f, m }) => ({ f, m, sel: lessonOptions(index, m ? m.lesson.key : '') }));
  const save = async () => {
    const todo = rows.filter((r) => r.sel.value);
    if (!todo.length) { toast('Choose a lesson for at least one file'); return; }
    const done = busy('Saving…');
    let vids = 0, ccs = 0;
    for (const [i, r] of todo.entries()) {
      done(`Saving ${i + 1} of ${todo.length}…`);
      try {
        await call('assignVideo', { name: r.f.name, from: r.f.from || 'inbox', key: r.sel.value });
        if (isCaptionFile(r.f.name)) ccs++; else vids++;
      } catch (e) { toast(`${r.f.name}: ${e.message}`); }
    }
    done();
    toast(`✅ ${plural(vids, 'video')} and ${plural(ccs, 'caption file')} added to lessons`);
    forgetVideos();
    reload();
  };
  const saveBtn = () => h('button', { class: 'btn btn-green', onclick: save }, `💾 Save all matches`);
  return h('div', { class: 'panel' },
    h('h2', null, `🧩 Match new files (${files.length})`),
    h('p', null, 'Check each file goes with the right lesson, then press Save. A lesson keeps one video and one caption file.'),
    files.length > 6 ? h('div', { class: 'row', style: { marginBottom: '10px' } }, saveBtn()) : null,
    h('div', { class: 'list' }, rows.map(({ f, sel, m }) => h('div', { class: 'list-row match-row' },
      h('span', { class: 'badge ' + (isCaptionFile(f.name) ? 'warn' : '') }, isCaptionFile(f.name) ? 'CC' : '🎬'),
      h('div', { class: 'lr-main' }, h('b', null, f.name), h('span', null, formatBytes(f.size)), sel),
      m ? h('span', { class: 'badge ' + (m.sure ? 'ok' : 'warn') }, m.sure ? 'Matched' : 'Check') : h('span', { class: 'badge bad' }, 'No match'),
      h('button', { class: 'btn btn-grey btn-small', onclick: async () => {
        if (await confirmBox(`Delete "${f.name}"?`, 'Delete')) { await call('deleteInboxVideo', { name: f.name, from: f.from }); reload(); }
      } }, '🗑️')))),
    h('div', { class: 'row', style: { marginTop: '14px' } }, saveBtn()));
}

function lessonVideoBrowser(keys, ccKeys, reload) {
  const panel = h('div', { class: 'panel' }, h('h2', null, '📚 Videos and captions by lesson'));
  for (const st of stages()) {
    for (const sub of st.subjects) {
      let have = 0, total = 0, cc = 0;
      for (const u of sub.units) for (const l of u.lessons) {
        const k = lessonKey(st.id, sub.id, u.id, l.id);
        total++;
        if (keys.has(k)) have++;
        if (ccKeys.has(k)) cc++;
      }
      const details = h('details', { class: 'parent-details' }, h('summary', null, `${sub.emoji} ${st.title} ${sub.title} — ${have}/${total} videos · ${cc} captions`));
      details.addEventListener('toggle', () => {
        if (!details.open || details.dataset.built) return;
        details.dataset.built = '1';
        for (const u of sub.units) {
          details.appendChild(h('h3', null, u.title));
          details.appendChild(h('div', { class: 'list' }, u.lessons.map((l) => {
            const key = lessonKey(st.id, sub.id, u.id, l.id);
            const has = keys.has(key);
            const hasCC = ccKeys.has(key);
            const note = has ? (hasCC ? 'Video with captions' : 'Video added (no caption file yet)') : (l.video ? 'Oak video available — add your downloaded copy' : 'No Oak video (you can add your own)');
            return h('div', { class: 'list-row' },
              h('div', { class: 'lr-main' }, h('b', null, `${l.emoji || ''} ${l.title}`), h('span', null, note)),
              h('span', { class: 'badge ' + (has ? 'ok' : '') }, has ? '🎬 ✓' : '🎬 —'),
              h('span', { class: 'badge ' + (hasCC ? 'ok' : '') }, hasCC ? 'CC ✓' : 'CC —'),
              has ? h('button', { class: 'btn btn-blue btn-small', onclick: () => openVideo(key, l.title).catch((e) => toast(e.message)) }, '▶') : null,
              h('button', { class: 'btn btn-grey btn-small', onclick: () => addVideoForLesson(key, reload) }, has ? 'Replace video' : 'Add video'),
              h('button', { class: 'btn btn-grey btn-small', onclick: () => addCaptionsForLesson(key, reload) }, hasCC ? 'Replace CC' : 'Add CC'),
              has || hasCC ? h('button', { class: 'btn btn-grey btn-small', onclick: () => removeFromLesson(key, l.title, has, hasCC, reload) }, '🗑️') : null);
          })));
        }
      });
      panel.appendChild(details);
    }
  }
  return panel;
}

function removeFromLesson(key, title, has, hasCC, reload) {
  const remove = (kind) => async () => {
    await call('deleteVideo', { key, kind });
    forgetVideos();
    reload();
  };
  modal({
    title: `Remove from "${title}"`, body: h('p', null, 'What do you want to remove?'),
    actions: [
      { label: 'Cancel', cls: 'btn-grey' },
      ...(has ? [{ label: '🎬 The video', cls: 'btn-pink', onClick: remove('video') }] : []),
      ...(hasCC ? [{ label: 'CC The captions', cls: 'btn-pink', onClick: remove('captions') }] : []),
    ],
  });
}

/** Picks one video and puts it straight onto one lesson. */
export async function addVideoForLesson(key, after) {
  const choose = (source) => async () => {
    const done = busy('Adding video…');
    try {
      const added = await call('pickVideos', { source, multiple: true });
      // A video picked together with its caption file: both go onto the lesson.
      const video = (added || []).find((f) => f.kind !== 'captions');
      const cc = (added || []).find((f) => f.kind === 'captions');
      for (const f of [video, cc].filter(Boolean)) await call('assignVideo', { name: f.name, from: f.from || 'inbox', key });
      for (const f of (added || []).filter((x) => x !== video && x !== cc)) await call('deleteInboxVideo', { name: f.name, from: f.from || 'inbox' });
      if (video || cc) { forgetVideos(); toast(video && cc ? '✅ Video and captions added' : video ? '✅ Video added' : '✅ Captions added'); }
    } catch (e) { toast('Could not add the video: ' + e.message); }
    done();
    after && after();
  };
  modal({
    title: '🎬 Add a video', body: h('p', null, 'Where is the video? (In Files you can pick the video and its .vtt caption file together.)'),
    actions: [
      { label: 'Cancel', cls: 'btn-grey' },
      { label: '📁 Files', cls: 'btn-blue', onClick: choose('files') },
      ...(isNative ? [{ label: '🖼️ Photos', cls: 'btn-purple', onClick: choose('photos') }] : []),
    ],
  });
}

/** Picks one .vtt/.srt caption file for one lesson. */
export async function addCaptionsForLesson(key, after) {
  const done = busy('Choose the caption file…');
  try {
    const added = await call('pickVideos', { source: 'files', multiple: false, kind: 'captions' });
    const cc = (added || []).find((f) => f.kind === 'captions');
    if (cc) {
      await call('assignVideo', { name: cc.name, from: cc.from || 'inbox', key });
      forgetVideos();
      toast('✅ Captions added');
    }
  } catch (e) { toast('Could not add the captions: ' + e.message); }
  done();
  after && after();
}

// ---- children --------------------------------------------------------------------------
function children() {
  const list = store.profiles();
  return h('div', { class: 'panel' },
    h('h2', null, '👧 Children'),
    list.length ? null : h('p', null, 'No children yet.'),
    h('div', { class: 'list' }, list.map((p) => {
      const g = ageGroup(p.age);
      return h('div', { class: 'list-row' },
        h('span', { style: { fontSize: '40px' } }, p.avatar),
        h('div', { class: 'lr-main' }, h('b', null, p.name), h('span', null, `${g.icon} ${g.level} (${g.label}) · ${store.prog(p.id).stars || 0} stars`)),
        h('button', { class: 'btn btn-blue btn-small', onclick: () => editProfile(p, () => go('#/parent/children', true)) }, 'Edit'),
        h('button', { class: 'btn btn-grey btn-small', onclick: async () => {
          if (await confirmBox(`Reset all progress for ${p.name}?`, 'Reset')) { store.resetProgress(p.id); toast('Progress reset'); }
        } }, 'Reset'),
        h('button', { class: 'btn btn-grey btn-small', onclick: async () => {
          if (await confirmBox(`Delete ${p.name} and all their progress?`, 'Delete')) { store.removeProfile(p.id); go('#/parent/children', true); }
        } }, '🗑️'));
    })),
    h('div', { class: 'row', style: { marginTop: '14px' } }, h('button', { class: 'btn btn-green', onclick: () => editProfile(null, () => go('#/parent/children', true)) }, '＋ Add child')),
    h('h3', null, 'Age groups'),
    h('p', null, 'All children follow the same Year 1 lessons. The age group changes how the games and quizzes work:'),
    h('p', null, '🐣 Age 3 — 2 big answer choices, everything read aloud, picture games, counting to 5, 5-question unit quiz.'),
    h('p', null, '🐥 Age 4 — 3 choices, read aloud, numbers to 10, 8-question unit quiz.'),
    h('p', null, '🦉 Age 6 — full Year 1 level: all answer choices, typing, spelling and sentence games, numbers to 20+, 12-question unit quiz.'));
}

// ---- progress report ---------------------------------------------------------------------
function report() {
  const list = store.profiles();
  if (!list.length) return h('div', { class: 'panel' }, h('p', null, 'No children yet.'));
  return h('div', null, list.map((p) => {
    const g = ageGroup(p.age);
    const pr = store.prog(p.id);
    const rows = [];
    for (const st of stages()) for (const sub of st.subjects) {
      const sp = subjectProgress(st.id, sub, p.id);
      const examScores = sub.units.map((u) => store.examState(unitKey(st.id, sub.id, u.id), p.id)).filter(Boolean);
      const avg = examScores.length ? Math.round(examScores.reduce((a, e) => a + e.best, 0) / examScores.length) : null;
      rows.push(h('tr', null, h('td', null, `${sub.emoji} ${sub.title}`), h('td', null, `${sp.done}/${sp.total}`, progressBar(sp.pct, sub.color)),
        h('td', null, `${sp.exams}/${sub.units.length}`), h('td', null, avg == null ? '—' : avg + '%')));
    }
    const recent = Object.entries(pr.lessons || {}).filter(([, v]) => v.done).sort((a, b) => (b[1].ts || 0) - (a[1].ts || 0)).slice(0, 8);
    return h('div', { class: 'panel' },
      h('h2', null, `${p.avatar} ${p.name} — ${g.icon} ${g.level}`),
      h('p', null, `⭐ ${pr.stars || 0} stars · 📒 ${pr.stickers.length} stickers`),
      h('table', { class: 'report-table' }, h('thead', null, h('tr', null, h('th', null, 'Subject'), h('th', null, 'Lessons'), h('th', null, 'Unit quizzes passed'), h('th', null, 'Quiz average'))), h('tbody', null, rows)),
      recent.length ? h('h3', null, 'Recently finished') : null,
      h('div', { class: 'list' }, recent.map(([k, v]) => {
        const [st, sub, u, l] = k.split('__');
        const meta = getUnitMeta(st, sub, u);
        const lesson = meta && meta.lessons.find((x) => x.id === l);
        return h('div', { class: 'list-row' }, h('div', { class: 'lr-main' }, h('b', null, lesson ? lesson.title : l), h('span', null, `${getSubject(st, sub)?.title || ''} · check ${v.check ? `${v.check.correct}/${v.check.total}` : '—'}`)), v.check ? stars(v.check.stars) : null);
      })));
  }));
}

// ---- lesson notes ----------------------------------------------------------------------------
function lessons(rest) {
  const panel = h('div', { class: 'panel' }, h('h2', null, '📋 Lesson notes'), h('p', null, 'Open any lesson to see what it teaches, its key words, common mistakes, teacher tips and the full video transcript.'));
  const search = h('input', { class: 'text-input', placeholder: '🔎 Search lessons…' });
  const results = h('div', { class: 'list' });
  const index = lessonIndex();
  const render = () => {
    const q = norm(search.value);
    const hits = q.length < 2 ? [] : index.filter((x) => norm(x.title + ' ' + x.unit + ' ' + x.subject).includes(q)).slice(0, 40);
    results.replaceChildren(...hits.map((x) => h('button', { class: 'list-row', style: { width: '100%', textAlign: 'left' }, onclick: () => openNotes(x.key) },
      h('div', { class: 'lr-main' }, h('b', null, x.title), h('span', null, `${x.subject} · ${x.unit}`)))));
  };
  search.addEventListener('input', render);
  panel.append(search, results);
  const browse = h('div', { class: 'panel' }, h('h2', null, 'Browse'));
  for (const st of stages()) for (const sub of st.subjects) {
    const d = h('details', { class: 'parent-details' }, h('summary', null, `${sub.emoji} ${st.title} ${sub.title}`));
    for (const u of sub.units) {
      d.appendChild(h('h3', null, u.title));
      d.appendChild(h('div', { class: 'list' }, u.lessons.map((l) => h('button', { class: 'list-row', style: { width: '100%', textAlign: 'left' }, onclick: () => openNotes(lessonKey(st.id, sub.id, u.id, l.id)) },
        h('div', { class: 'lr-main' }, h('b', null, `${l.emoji || ''} ${l.title}`))))));
    }
    browse.appendChild(d);
  }
  return h('div', null, panel, browse);
}

async function openNotes(key) {
  const [st, sub, u, l] = key.split('__');
  const unit = await getUnit(st, sub, u);
  const lesson = unit.lessons.find((x) => x.id === l);
  lessonNotes({ lesson, unit, subject: getSubject(st, sub), meta: getUnitMeta(st, sub, u), key });
}

/** Everything a grown-up needs to support the lesson. */
export function lessonNotes({ lesson, unit, subject, key }) {
  const sec = (title, items, render = (x) => h('p', null, '• ' + x)) => (items && items.length ? h('details', { class: 'parent-details', open: true }, h('summary', null, title), items.map(render)) : null);
  const transcript = lesson.transcript && lesson.transcript.length
    ? h('details', { class: 'parent-details' }, h('summary', null, `🎬 Video transcript (${lesson.transcript.length} sentences)`),
      h('div', { class: 'row', style: { margin: '6px 0' } }, h('button', { class: 'btn btn-yellow btn-small', onclick: async () => { for (const s of lesson.transcript) { if (!(await speak(s))) break; } } }, '🔊 Read aloud'), h('button', { class: 'btn btn-grey btn-small', onclick: () => stopSpeaking() }, '⏹ Stop')),
      h('div', { class: 'transcript' }, lesson.transcript.map((s) => h('p', null, s))))
    : null;
  const story = lesson.story && lesson.story.length ? sec('📖 Lesson story (read aloud to the child)', [lesson.story.join(' ')]) : null;
  const answers = [...(lesson.quiz?.starter || []), ...(lesson.quiz?.exit || [])];
  modal({
    title: `${lesson.emoji || ''} ${lesson.title}`, wide: true,
    body: [
      h('p', null, h('b', null, `${subject.title} · ${unit.title}`)),
      lesson.outcome ? h('p', null, '🎯 ', h('b', null, 'Goal: '), lesson.outcome) : null,
      unit.description ? h('details', { class: 'parent-details' }, h('summary', null, 'About this unit'), h('p', null, unit.description), unit.whyThisWhyNow ? h('p', null, unit.whyThisWhyNow) : null) : null,
      sec('💡 Key learning points', lesson.keyPoints),
      sec('🔤 Key words', lesson.keywords, (k) => h('p', null, `${keywordPicture(k, lesson)} `, h('b', null, k.w), ' — ', k.m)),
      hasKeywords(lesson) ? h('div', { class: 'row', style: { margin: '-4px 0 10px' } },
        h('button', { class: 'btn btn-yellow btn-small', onclick: () => printKeywordsSheet({ lesson, unit, subject }) }, '🖨️ Print keywords worksheet')) : null,
      sec('⚠️ Common misconceptions', lesson.misconceptions, (m) => h('p', null, h('b', null, 'Mistake: '), m.wrong, h('br'), h('b', null, 'Help: '), m.right)),
      sec('🧑‍🏫 Teacher tips', lesson.tips),
      sec('🧰 You will need', lesson.equipment),
      sec('🗂️ Lesson outline', lesson.outline),
      lesson.supervision || (lesson.guidance && lesson.guidance.length) ? sec('🛡️ Safety', [lesson.supervision, ...(lesson.guidance || [])].filter(Boolean)) : null,
      story,
      transcript,
      answers.length ? h('details', { class: 'parent-details' }, h('summary', null, `❓ Quiz questions and answers (${answers.length})`), answers.map((q) => h('p', null, '• ', q.q, ' → ', h('b', null, answerText(q))))) : null,
    ],
    actions: [{ label: 'Close', cls: 'btn-blue', onClick: () => stopSpeaking() }],
    onClose: () => stopSpeaking(),
  });
}
function answerText(q) {
  if (q.k === 'mc') return q.o.filter((o) => o.c).map((o) => o.t || '(picture)').join(', ');
  if (q.k === 'short') return q.a[0];
  if (q.k === 'match') return q.p.map((p) => `${p.a} = ${p.b}`).join('; ');
  if (q.k === 'order') return q.s.join(' → ');
  return '';
}

// ---- settings ------------------------------------------------------------------------------
function settingsView() {
  const s = store.settings();
  const seg = (key, options) => {
    const el = h('div', { class: 'seg' });
    const draw = () => el.replaceChildren(...options.map(([v, label]) => h('button', { class: store.settings()[key] === v ? 'on' : '', onclick: () => { store.setSetting(key, v); draw(); sfx.tap(); } }, label)));
    draw();
    return el;
  };
  return h('div', { class: 'panel' },
    h('h2', null, '⚙️ Settings'),
    h('div', { class: 'field' }, h('label', null, '🎙️ Reading voice'), seg('voice', [['natural', '✨ Natural voice'], ['ipad', '📱 iPad voice']]),
      h('p', { class: 'small' }, 'The natural voice works offline and sounds like a real person. Ollie gets his own voice too.'),
      voiceTester()),
    h('div', { class: 'field' }, h('label', null, '🗣️ Reading voice speed'), seg('speechRate', [[0.36, '🐢 Slow'], [0.42, '🙂 Normal'], [0.5, '🐇 Faster']]),
      h('div', null, h('button', { class: 'btn btn-yellow btn-small', onclick: () => speak('Hello! I will read the lessons to you.') }, '🔊 Test voice'))),
    h('div', { class: 'field' }, h('label', null, 'Accent'), seg('accent', [['en-GB', '🇬🇧 British (like Oak)'], ['en-US', '🇺🇸 American']])),
    h('div', { class: 'field' }, h('label', null, '🔔 Game sounds'), seg('sounds', [[true, 'On'], [false, 'Off']])),
    h('div', { class: 'field' }, h('label', null, '🎤 Talk to Ollie (microphone)'), seg('talk', [[true, 'On'], [false, 'Off']]),
      h('p', { class: 'small' }, 'Children can talk to Ollie. Speech is understood on this iPad only, and nothing is sent or saved.')),
    h('div', { class: 'field' }, h('label', null, '🧠 Ollie\'s smart brain (Apple Intelligence)'), seg('smartBrain', [[true, 'On'], [false, 'Off']]),
      smartBrainStatus()),
    h('div', { class: 'field' }, h('label', null, '🦉 What Ollie remembers'),
      h('p', { class: 'small' }, 'Ollie remembers favourites your child tells him (like a favourite colour or a pet\'s name), only on this iPad.'),
      h('button', { class: 'btn small', onclick: () => { store.forgetOllieMemory(); toast('Ollie forgot what he was told.'); } }, '🧽 Make Ollie forget')),
    h('div', { class: 'field' }, h('label', null, '🔢 Lesson order'), seg('lessonOrder', [['free', 'Any lesson'], ['inOrder', 'One after another']])),
    h('div', { class: 'field' }, h('label', null, '🏆 Unit quiz opens'), seg('examUnlock', [['lessons', 'After all lessons'], ['always', 'Any time']])),
    h('h3', null, '🎬 Lesson videos'),
    h('div', { class: 'field' }, h('label', null, 'CC Captions on the video'), seg('captions', [['auto', 'Auto (age 6)'], ['on', 'Always'], ['off', 'Never']])),
    h('div', { class: 'field' }, h('label', null, '📖 Read along (transcript beside the video)'), seg('readAlong', [['auto', 'Auto (age 6)'], ['on', 'Always'], ['off', 'Never']])),
    h('div', { class: 'field' }, h('label', null, '🔠 Caption size'), seg('captionSize', [[0.85, 'Normal'], [1, 'Big'], [1.3, 'Huge']])),
    h('p', null, 'Children can also switch captions and Read along on or off with the buttons at the top of the video. Captions need a .vtt or .srt file for the lesson, or captions built into the video file.'),
    h('p', null, `Version ${(window.__NATIVE__ && window.__NATIVE__.version) || 'web'} · ${isNative ? 'iPad app' : 'web browser'}`));
}

// ---- content packs ---------------------------------------------------------------------------
function packs() {
  const wrap = h('div');
  const load = async () => {
    let names = [];
    try { names = await call('listPacks'); } catch {}
    const cat = getCatalog();
    wrap.replaceChildren(
      h('div', { class: 'panel' },
        h('h2', null, '📦 Content packs'),
        h('p', null, 'The app is built in stages (Year 1 now). A content pack adds a new stage — for example KG1, KG2, KG3 or Year 2 — or more units, without reinstalling the app. Packs are .json files made with tools/make_pack.py.'),
        h('p', null, 'Installed stages: ', cat.stages.map((s) => `${s.emoji || ''} ${s.title}${s.pack ? ' (pack)' : ''}`).join(', ')),
        h('div', { class: 'row' }, h('button', { class: 'btn btn-blue', onclick: importPack }, '📥 Add a content pack'))),
      h('div', { class: 'panel' }, h('h2', null, 'Packs on this iPad'),
        names.length ? h('div', { class: 'list' }, names.map((n) => h('div', { class: 'list-row' }, h('div', { class: 'lr-main' }, h('b', null, n)),
          h('button', { class: 'btn btn-grey btn-small', onclick: async () => { if (await confirmBox(`Remove ${n}?`, 'Remove')) { await call('deletePack', { name: n }); toast('Removed. Restarting…'); setTimeout(() => location.reload(), 800); } } }, '🗑️'))))
          : h('p', null, 'No packs added yet.')));
  };
  const importPack = async () => {
    try {
      const res = await call('pickPack');
      if (!res) return;
      const text = await readPack(res.name);
      let info;
      try { info = validatePack(JSON.parse(text)); } catch (e) {
        await call('deletePack', { name: res.name });
        modal({ title: '⚠️ Not added', body: h('p', null, e.message), actions: [{ label: 'OK' }] });
        return;
      }
      modal({ title: '✅ Pack added', body: h('p', null, `${info.stages.join(', ')}: ${plural(info.units, 'unit')}, ${plural(info.lessons, 'lesson')}. The app will restart to load it.`),
        actions: [{ label: 'Restart now', cls: 'btn-green', onClick: () => location.reload() }] });
    } catch (e) { toast('Could not add the pack: ' + e.message); }
  };
  load();
  return wrap;
}

// ---- backup ---------------------------------------------------------------------------------
function backup() {
  return h('div', { class: 'panel' },
    h('h2', null, '💾 Backup'),
    h('p', null, 'Save all children and their progress to a file (keep it in Files, iCloud Drive or send it to yourself). Videos are not included.'),
    h('div', { class: 'row' },
      h('button', { class: 'btn btn-blue', onclick: () => call('shareFile', { name: `KidsLearn-backup-${new Date().toISOString().slice(0, 10)}.json`, text: store.exportState() }) }, '📤 Save backup'),
      h('button', { class: 'btn btn-grey', onclick: async () => {
        try {
          const r = await call('pickBackup');
          if (!r) return;
          if (!(await confirmBox('Replace all children and progress with this backup?', 'Restore'))) return;
          store.importState(r.text);
          await store.saveNow();
          toast('✅ Backup restored');
          go('#/profiles');
        } catch (e) { toast(e.message); }
      } }, '📥 Restore backup')));
}

function about() {
  const cat = getCatalog();
  return h('div', { class: 'panel' },
    h('h2', null, 'ℹ️ About Kids Learn'),
    h('p', null, 'English, Maths, Science, Art & Design, Computing, Design & Technology, Music and PE lessons come from Oak National Academy\'s Year 1 curriculum (thenational.academy): lesson goals, key words, key points, common misconceptions, teacher tips, transcripts and quiz questions. Oak content is © Oak National Academy and shared under the Open Government Licence v3.0.'),
    h('p', null, 'Geography of Egypt and History of Egypt were written for this app, following the shape of Oak\'s Year 1 Geography and History units.'),
    h('p', null, 'Games, unit quizzes and the age 3 / 4 / 6 modes are made by the app from each lesson\'s own content.'),
    h('p', null, 'Design: 3D pictures are Microsoft Fluent Emoji (MIT licence). Fonts are Fredoka and Baloo Bhaijaan 2 (SIL Open Font Licence). Celebrations use canvas-confetti (ISC licence), sounds are from uisfx (MIT licence), Ollie\'s babble uses gibberish-voice (MIT licence) and animations use GSAP. The natural voice is Kokoro-82M (Apache 2.0 licence) running on the iPad with onnxruntime-web (MIT licence) and phonemizer.js (eSpeak NG). The licence files are inside the app.'),
    h('p', null, `Content built: ${cat.built || '—'}`));
}

export { unitProgress };

/** "Test the voice" button: tries a recorded clip and the live voice, and shows what happened. */
function voiceTester() {
  const out = h('pre', { class: 'small no-emo', style: 'white-space:pre-wrap;margin:8px 0 0' });
  const show = (extra = '') => {
    out.textContent = `Voice engine: ${engineState()}${voiceDiag.loadMs ? ` (ready in ${(voiceDiag.loadMs / 1000).toFixed(1)} s, warm-up ${(voiceDiag.warmMs / 1000).toFixed(1)} s)` : ''}\n`
      + `Recorded clips: ${voiceDiag.clips}\nLast spoken with: ${voiceDiag.lastPath || '—'}\n`
      + `Live voice speed: ${voiceDiag.lastSynth || '—'}\nProblem: ${voiceDiag.lastError || 'none'}${extra}`;
  };
  const btn = h('button', { class: 'btn small', onclick: async () => {
    startNaturalVoice();
    const { speak } = await import('../speech.js');
    voiceDiag.lastError = '';
    show('\nTesting…');
    let t = performance.now();
    const r1 = await speak('Well done!');
    const a = `${voiceDiag.lastPath}, ${r1 ? 'finished' : 'cut off'}, ${((performance.now() - t) / 1000).toFixed(1)} s`;
    // A sentence that cannot be pre-recorded (it has the time in it), so the live voice must make it.
    const now = new Date();
    t = performance.now();
    const r2 = await speak(`Ollie says the time is ${now.getHours()} ${String(now.getMinutes()).padStart(2, '0')}.`);
    show(`\nTest 1 (recorded): ${a}\nTest 2 (live): ${voiceDiag.lastPath}, ${r2 ? 'finished' : 'cut off'}, ${((performance.now() - t) / 1000).toFixed(1)} s`);
  } }, '🔊 Test the voice');
  show();
  return h('div', null, btn, out);
}

/** Shows whether Apple's on-device model is available for Ollie on this iPad. */
function smartBrainStatus() {
  const out = h('p', { class: 'small' }, 'Checking this iPad…');
  const text = {
    true: '✅ Available on this iPad. Ollie can answer almost any question, fully offline, using Apple\'s on-device model.',
    device: 'This iPad does not support Apple Intelligence, so Ollie uses his built-in brain (games, stories and lots of answers).',
    off: 'Turn on Apple Intelligence in the iPad\'s Settings to give Ollie his smart brain.',
    downloading: 'Apple Intelligence is still downloading on this iPad. Try again later (on Wi-Fi).',
    ios: 'Needs iPadOS 26 or later with Apple Intelligence. Ollie uses his built-in brain for now.',
    build: 'Not included in this build.',
    other: 'Not available right now. Ollie uses his built-in brain.',
  };
  import('../bridge.js').then(({ call, isNative }) => {
    if (!isNative) { out.textContent = 'Works in the iPad app on iPads with Apple Intelligence.'; return; }
    call('brainStatus').then((st) => { out.textContent = st.available ? text.true : (text[st.reason] || text.other); }, () => { out.textContent = text.other; });
  });
  return out;
}

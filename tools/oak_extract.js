// Oak National Academy lesson extractor.
//
// How to use (to add another year group, e.g. Year 2, later):
//   1. Open https://www.thenational.academy/teachers/programmes/science-primary/units in a desktop browser.
//   2. Open the browser console (F12 › Console), paste this whole file, press Enter.
//   3. Run:   await oakExtract({ year: '2', keystage: 'ks1', subjects: ['english','maths','science'] })
//   4. A file named oak_year2_data.json is downloaded.
//   5. Build the content:   python3 tools/build_content.py oak_year2_data.json   (Year 1)
//      or a content pack:    python3 tools/make_pack.py oak_year2_data.json --stage y2 --title "Year 2"
//
// It reads the same public lesson pages a teacher sees (lesson goals, key words, key points,
// misconceptions, teacher tips, transcripts and quizzes, plus small copies of quiz pictures).
// Oak content is shared under the Open Government Licence v3.0.

(function () {
  const rscText = (html) => {
    const re = /self\.__next_f\.push\(\[1,("(?:[^"\\]|\\.)*")\]\)/g;
    let m, out = '';
    while ((m = re.exec(html))) { try { out += JSON.parse(m[1]); } catch (e) { /* skip */ } }
    return out;
  };
  const rscRows = (txt) => {
    const bytes = new TextEncoder().encode(txt), dec = new TextDecoder(), rows = {};
    let i = 0; const n = bytes.length;
    while (i < n) {
      while (i < n && bytes[i] === 10) i++;
      let j = i; while (j < n && bytes[j] !== 58) j++;
      const id = dec.decode(bytes.slice(i, j)); if (j >= n) break; j++;
      if (bytes[j] === 84) {
        let k = j + 1; while (k < n && bytes[k] !== 44) k++;
        const len = parseInt(dec.decode(bytes.slice(j + 1, k)), 16);
        rows[id] = { t: 'text', v: dec.decode(bytes.slice(k + 1, k + 1 + len)) }; i = k + 1 + len;
      } else {
        let k = j; while (k < n && bytes[k] !== 10) k++;
        rows[id] = { t: 'json', raw: dec.decode(bytes.slice(j, k)) }; i = k + 1;
      }
    }
    return rows;
  };
  const findObj = (node, pred, d = 0) => {
    if (!node || typeof node !== 'object' || d > 40) return null;
    if (!Array.isArray(node) && pred(node)) return node;
    for (const v of Array.isArray(node) ? node : Object.values(node)) { const r = findObj(v, pred, d + 1); if (r) return r; }
    return null;
  };
  const resolve = (node, rows, d = 0) => {
    if (d > 60) return node;
    if (typeof node === 'string') { const m = /^\$([0-9a-f]+)$/.exec(node); return m && rows[m[1]] && rows[m[1]].t === 'text' ? rows[m[1]].v : node; }
    if (Array.isArray(node)) return node.map((x) => resolve(x, rows, d + 1));
    if (node && typeof node === 'object') { const o = {}; for (const k in node) o[k] = resolve(node[k], rows, d + 1); return o; }
    return node;
  };
  const extract = (html, key) => {
    const rows = rscRows(rscText(html));
    for (const id in rows) {
      const r = rows[id];
      if (r.t === 'json' && r.raw.includes(key)) {
        try { const o = findObj(JSON.parse(r.raw), (x) => x[key] !== undefined); if (o) return resolve(o, rows); } catch (e) { /* next */ }
      }
    }
    return null;
  };
  const slim = (L) => ({
    slug: L.lessonSlug, title: L.lessonTitle, unitSlug: L.unitSlug, unitTitle: L.unitTitle, order: L.orderInUnit, year: L.year,
    outcome: L.pupilLessonOutcome, keyPoints: (L.keyLearningPoints || []).map((x) => x.keyLearningPoint),
    keywords: L.lessonKeywords || [], misconceptions: L.misconceptionsAndCommonMistakes || [],
    teacherTips: (L.teacherTips || []).map((x) => x.teacherTip), equipment: (L.lessonEquipmentAndResources || []).map((x) => x.equipment),
    outline: (L.lessonOutline || []).map((x) => x.lessonOutline), contentGuidance: L.contentGuidance, supervisionLevel: L.supervisionLevel,
    transcript: L.transcriptSentences || [], videoTitle: L.videoTitle, hasVideo: !!L.videoMuxPlaybackId,
    starterQuiz: (L.starterQuiz || []).map((q) => ({ id: q.questionId, type: q.questionType, stem: q.questionStem, answers: q.answers, feedback: q.feedback, hint: q.hint })),
    exitQuiz: (L.exitQuiz || []).map((q) => ({ id: q.questionId, type: q.questionType, stem: q.questionStem, answers: q.answers, feedback: q.feedback, hint: q.hint })),
    phonicsOutcome: L.phonicsOutcome || null,
  });
  const picture = (url) => new Promise((ok) => {
    const im = new Image(); im.crossOrigin = 'anonymous';
    im.onload = () => {
      try {
        const sc = Math.min(1, 720 / Math.max(im.naturalWidth, im.naturalHeight));
        const c = document.createElement('canvas'); c.width = Math.round(im.naturalWidth * sc); c.height = Math.round(im.naturalHeight * sc);
        const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(im, 0, 0, c.width, c.height);
        ok(c.toDataURL('image/jpeg', 0.72));
      } catch (e) { ok(null); }
    };
    im.onerror = () => ok(null);
    im.src = url.replace(/^http:/, 'https:').replace('/upload/', '/upload/w_720,h_720,c_limit/');
  });

  window.oakExtract = async function ({ year = '1', keystage = 'ks1', phase = 'primary', subjects = ['english', 'maths', 'science', 'art', 'computing', 'design-technology', 'geography', 'history', 'music', 'physical-education'], concurrency = 6 } = {}) {
    const out = { source: 'https://www.thenational.academy', extracted: new Date().toISOString(), year, units: {}, lessons: {}, failed: [], images: {} };
    const jobs = [];
    for (const s of subjects) {
      const html = await fetch(`/teachers/programmes/${s}-${phase}/units?keystages=${keystage}`).then((r) => r.text());
      const obj = extract(html, 'curriculumUnitsFormattedData');
      const y = obj && obj.curriculumUnitsFormattedData.yearData[year];
      if (!y) { console.warn('No year', year, 'for', s); continue; }
      out.units[s] = y;
      for (const u of y.units) for (const l of u.lessons || []) if (!l._state || l._state === 'published') jobs.push({ s, unit: u.slug, lesson: l.slug });
      console.log(s, y.units.length, 'units');
    }
    let idx = 0, done = 0;
    const worker = async () => {
      while (idx < jobs.length) {
        const j = jobs[idx++];
        const url = `/teachers/programmes/${j.s}-${phase}-${keystage}/units/${j.unit}/lessons/${j.lesson}`;
        try {
          const L = extract(await fetch(url).then((r) => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.text(); }), 'transcriptSentences');
          if (!L) throw new Error('no lesson data');
          ((out.lessons[j.s] ||= {})[j.unit] ||= {})[j.lesson] = slim(L);
        } catch (e) { out.failed.push({ ...j, err: String(e) }); }
        if (++done % 25 === 0) console.log('lessons', done, '/', jobs.length);
      }
    };
    await Promise.all(Array.from({ length: concurrency }, worker));
    const urls = new Set(JSON.stringify(out.lessons).match(/"url":"[^"]+"/g)?.map((m) => m.slice(7, -1)) || []);
    console.log('pictures', urls.size);
    for (const u of urls) { const d = await picture(u); if (d) out.images[u] = d; }
    const blob = new Blob([JSON.stringify(out)], { type: 'application/json' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `oak_year${year}_data.json`; a.click();
    return { lessons: done, failed: out.failed.length, pictures: Object.keys(out.images).length };
  };
  console.log('Ready: await oakExtract({ year: "1" })');
})();

// Loads the curriculum: content/catalog.json (built in) plus any content packs added in the
// Parent Zone. A stage (Year 1, KG1, …) holds subjects, a subject holds units, a unit holds lessons.
import { call, readPack } from './bridge.js';
import { unitKey } from './util.js';

let catalog = { stages: [] };
const unitCache = new Map();
const packErrors = [];

export async function loadCatalog() {
  const res = await fetch('content/catalog.json');
  catalog = await res.json();
  catalog.stages ||= [];
  for (const st of catalog.stages) st.builtIn = true;
  let names = [];
  try { names = await call('listPacks'); } catch { names = []; }
  for (const name of names || []) {
    try { mergePack(JSON.parse(await readPack(name)), name); } catch (e) { packErrors.push({ name, error: e.message }); }
  }
  return catalog;
}

export const getCatalog = () => catalog;
export const getPackErrors = () => packErrors;
export const stages = () => catalog.stages;
export const getStage = (id) => catalog.stages.find((s) => s.id === id);
export const getSubject = (stageId, subjectId) => (getStage(stageId)?.subjects || []).find((s) => s.id === subjectId);
export const getUnitMeta = (stageId, subjectId, unitId) => (getSubject(stageId, subjectId)?.units || []).find((u) => u.id === unitId);

/** Full unit (all lessons with games, quizzes, transcripts). */
export async function getUnit(stageId, subjectId, unitId) {
  const key = unitKey(stageId, subjectId, unitId);
  if (unitCache.has(key)) return unitCache.get(key);
  const meta = getUnitMeta(stageId, subjectId, unitId);
  if (!meta) throw new Error('Unit not found');
  const res = await fetch(meta.file);
  if (!res.ok) throw new Error('Could not load this unit');
  const unit = await res.json();
  unitCache.set(key, unit);
  return unit;
}

/** Every lesson of every stage, for matching video files to lessons. */
export function allLessons() {
  const out = [];
  for (const st of catalog.stages) for (const sub of st.subjects || []) for (const u of sub.units || []) {
    for (const l of u.lessons || []) out.push({ stage: st, subject: sub, unit: u, lesson: l });
  }
  return out;
}

// ---- content packs -----------------------------------------------------------
// A pack is a JSON file: {"format":"kidslearn-pack","name":"KG1","stages":[{id,title,subjects:[{id,title,emoji,color,
//   units:[{id,title,emoji,lessons:[{id,title,emoji}], data:{...full unit like content/y1/...}}]}]}]}
// tools/make_pack.py builds one from any Oak year group.

export function validatePack(pack) {
  if (!pack || pack.format !== 'kidslearn-pack' || !Array.isArray(pack.stages)) {
    throw new Error('This file is not a Kids Learn content pack.');
  }
  let units = 0, lessons = 0;
  for (const st of pack.stages) {
    if (!st.id || !st.title || !Array.isArray(st.subjects)) throw new Error('A stage in this pack is missing its id, title or subjects.');
    for (const sub of st.subjects) for (const u of sub.units || []) {
      if (!u.data || !Array.isArray(u.data.lessons)) throw new Error(`Unit "${u.title || u.id}" has no lessons.`);
      units++; lessons += u.data.lessons.length;
    }
  }
  return { stages: pack.stages.map((s) => s.title), units, lessons };
}

function mergePack(pack, name) {
  validatePack(pack);
  for (const st of pack.stages) {
    for (const sub of st.subjects) {
      for (const u of sub.units || []) {
        u.lessons ||= u.data.lessons.map((l) => ({ id: l.id, title: l.title, emoji: l.emoji }));
        u.data.stage = st.id; u.data.subject = sub.id; u.data.id = u.id;
        unitCache.set(unitKey(st.id, sub.id, u.id), u.data);
      }
    }
    const existing = catalog.stages.find((s) => s.id === st.id);
    if (!existing) { catalog.stages.push({ ...st, pack: name }); continue; }
    for (const sub of st.subjects) {
      const es = existing.subjects.find((x) => x.id === sub.id);
      if (!es) { existing.subjects.push(sub); continue; }
      for (const u of sub.units || []) {
        const i = es.units.findIndex((x) => x.id === u.id);
        if (i >= 0) es.units[i] = u; else es.units.push(u);
      }
    }
  }
}

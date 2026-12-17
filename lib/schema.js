/**
 * Esquema de dados versionado (AsyncStorage) — funções puras, testadas em scripts/test-calc.js.
 *
 * v1:
 * {
 *   version: 1,
 *   settings: { system, passing, recoveryEnabled, recoveryFloor, yearMode, periodWeights[], theme },
 *   subjects: [{ id, name, createdAt, periods: [{ mode: 'media'|'soma', assessments: [{ id, name, grade|null, max, weight }] }] }],
 *   tasks: [{ id, title, subjectId|null, due: 'YYYY-MM-DD', assessmentId|null, done, remind, notificationId|null, createdAt }]
 * }
 */
const { periodCount, SYSTEMS } = require('./calc');

const SCHEMA_VERSION = 1;
const STORAGE_KEY = 'mediaescolar:data';

const SUBJECT_SUGGESTIONS = [
  'Matemática', 'Português', 'História', 'Geografia', 'Ciências', 'Inglês', 'Artes', 'Educação Física',
];

const ASSESSMENT_SUGGESTIONS = ['Prova', 'Trabalho', 'Teste', 'Participação', 'Seminário', 'Simulado', 'Recuperação'];

function uid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

function defaultSettings() {
  return {
    system: 'bimestre',
    passing: 6,
    recoveryEnabled: true,
    recoveryFloor: 4,
    yearMode: 'simple',
    periodWeights: [1, 1, 1, 1],
    theme: 'roxo',
  };
}

function defaultData() {
  return { version: SCHEMA_VERSION, settings: defaultSettings(), subjects: [], tasks: [] };
}

function emptyPeriod() {
  return { mode: 'media', assessments: [] };
}

function newSubject(name, system) {
  const n = periodCount(system);
  return { id: uid(), name: String(name).trim(), createdAt: Date.now(), periods: Array.from({ length: n }, emptyPeriod) };
}

function num(v, def) {
  return typeof v === 'number' && Number.isFinite(v) ? v : def;
}

function clamp(v, lo, hi) {
  return Math.min(hi, Math.max(lo, v));
}

function normalizeAssessment(a) {
  if (!a || typeof a !== 'object') return null;
  const max = num(a.max, 10) > 0 ? num(a.max, 10) : 10;
  const grade = a.grade === null || a.grade === undefined || !Number.isFinite(a.grade) ? null : clamp(a.grade, 0, max);
  return {
    id: typeof a.id === 'string' && a.id ? a.id : uid(),
    name: typeof a.name === 'string' && a.name.trim() ? a.name.trim().slice(0, 40) : 'Avaliação',
    grade,
    max,
    weight: num(a.weight, 1) > 0 ? num(a.weight, 1) : 1,
  };
}

function normalizePeriod(p) {
  if (!p || typeof p !== 'object') return emptyPeriod();
  return {
    mode: p.mode === 'soma' ? 'soma' : 'media',
    assessments: Array.isArray(p.assessments) ? p.assessments.map(normalizeAssessment).filter(Boolean) : [],
  };
}

/** Ajusta a quantidade de períodos de uma matéria ao sistema (mantém dados excedentes fora, só corta). */
function resizePeriods(periods, n) {
  const out = (periods || []).slice(0, n).map(normalizePeriod);
  while (out.length < n) out.push(emptyPeriod());
  return out;
}

/** Quantas avaliações seriam perdidas ao reduzir para n períodos. */
function lostOnResize(data, n) {
  let lost = 0;
  for (const s of data.subjects) {
    for (let i = n; i < s.periods.length; i++) lost += s.periods[i].assessments.length;
  }
  return lost;
}

function normalizeSettings(s) {
  const d = defaultSettings();
  s = s && typeof s === 'object' ? s : {};
  const system = SYSTEMS[s.system] ? s.system : d.system;
  const n = periodCount(system);
  const weights = Array.isArray(s.periodWeights) ? s.periodWeights : [];
  return {
    system,
    passing: clamp(num(s.passing, d.passing), 0, 10),
    recoveryEnabled: typeof s.recoveryEnabled === 'boolean' ? s.recoveryEnabled : d.recoveryEnabled,
    recoveryFloor: clamp(num(s.recoveryFloor, d.recoveryFloor), 0, 10),
    yearMode: s.yearMode === 'weighted' ? 'weighted' : 'simple',
    periodWeights: Array.from({ length: n }, (_, i) => (num(weights[i], 1) > 0 ? num(weights[i], 1) : 1)),
    theme: typeof s.theme === 'string' ? s.theme : d.theme,
  };
}

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function normalizeTask(t) {
  if (!t || typeof t !== 'object' || typeof t.title !== 'string' || !DATE_RE.test(t.due || '')) return null;
  return {
    id: typeof t.id === 'string' && t.id ? t.id : uid(),
    title: t.title.trim().slice(0, 80) || 'Tarefa',
    subjectId: typeof t.subjectId === 'string' ? t.subjectId : null,
    due: t.due,
    assessmentId: typeof t.assessmentId === 'string' ? t.assessmentId : null,
    done: !!t.done,
    remind: t.remind !== false,
    notificationId: typeof t.notificationId === 'string' ? t.notificationId : null,
    createdAt: num(t.createdAt, Date.now()),
  };
}

/**
 * Recebe qualquer coisa lida do armazenamento ou de um backup e devolve dados válidos na versão atual.
 * Lança Error com mensagem em pt-BR se não for um backup reconhecível.
 */
function migrate(raw) {
  if (raw === null || raw === undefined) return defaultData();
  let obj = raw;
  if (typeof raw === 'string') {
    try {
      obj = JSON.parse(raw);
    } catch (e) {
      throw new Error('O texto não é um backup válido (JSON inválido).');
    }
  }
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) throw new Error('Backup inválido.');
  const version = num(obj.version, 0);
  if (version > SCHEMA_VERSION) throw new Error('Este backup é de uma versão mais nova do app. Atualize o app e tente de novo.');
  if (version < 1) {
    // Versão 0 = formato desconhecido/antigo: aceita apenas se tiver a lista de matérias.
    if (!Array.isArray(obj.subjects)) throw new Error('Backup inválido: não encontrei matérias.');
  }
  if (!Array.isArray(obj.subjects)) throw new Error('Backup inválido: não encontrei matérias.');

  const settings = normalizeSettings(obj.settings);
  const n = periodCount(settings.system);
  const subjects = obj.subjects
    .filter((s) => s && typeof s.name === 'string' && s.name.trim())
    .map((s) => ({
      id: typeof s.id === 'string' && s.id ? s.id : uid(),
      name: s.name.trim().slice(0, 40),
      createdAt: num(s.createdAt, Date.now()),
      periods: resizePeriods(s.periods, n),
    }));
  const ids = new Set(subjects.map((s) => s.id));
  const tasks = (Array.isArray(obj.tasks) ? obj.tasks : [])
    .map(normalizeTask)
    .filter(Boolean)
    .map((t) => (t.subjectId && !ids.has(t.subjectId) ? { ...t, subjectId: null } : t));
  return { version: SCHEMA_VERSION, settings, subjects, tasks };
}

/** Texto do backup (sem ids de notificação, que só valem neste aparelho). */
function exportJSON(data) {
  const clean = {
    ...data,
    exportedAt: new Date().toISOString(),
    app: 'media-escolar',
    tasks: data.tasks.map((t) => ({ ...t, notificationId: null })),
  };
  return JSON.stringify(clean, null, 2);
}

module.exports = {
  SCHEMA_VERSION,
  STORAGE_KEY,
  SUBJECT_SUGGESTIONS,
  ASSESSMENT_SUGGESTIONS,
  uid,
  defaultSettings,
  defaultData,
  newSubject,
  emptyPeriod,
  resizePeriods,
  lostOnResize,
  normalizeAssessment,
  migrate,
  exportJSON,
};

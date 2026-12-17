/** Datas locais no formato 'AAAA-MM-DD' (sem fuso), com textos em pt-BR. */

const WEEKDAYS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
const MONTHS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

function toKey(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function fromKey(key) {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d);
}

function todayKey() {
  return toKey(new Date());
}

function addDays(key, n) {
  const d = fromKey(key);
  d.setDate(d.getDate() + n);
  return toKey(d);
}

/** Dias de hoje até a data (negativo = atrasado). */
function daysUntil(key, from = todayKey()) {
  return Math.round((fromKey(key) - fromKey(from)) / 86400000);
}

function formatShort(key) {
  const d = fromKey(key);
  return `${WEEKDAYS[d.getDay()]}, ${d.getDate()} ${MONTHS[d.getMonth()]}`;
}

function formatLong(key) {
  const d = fromKey(key);
  return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;
}

function relativeLabel(key) {
  const n = daysUntil(key);
  if (n === 0) return 'Hoje';
  if (n === 1) return 'Amanhã';
  if (n === -1) return 'Ontem';
  if (n < 0) return `Atrasado ${-n} dias`;
  if (n < 7) return `Em ${n} dias`;
  return formatShort(key);
}

/** Momento do lembrete: véspera às 18:00 (hora local). */
function reminderDate(key, hour = 18) {
  const d = fromKey(key);
  d.setDate(d.getDate() - 1);
  d.setHours(hour, 0, 0, 0);
  return d;
}

module.exports = { toKey, fromKey, todayKey, addDays, daysUntil, formatShort, formatLong, relativeLabel, reminderDate };

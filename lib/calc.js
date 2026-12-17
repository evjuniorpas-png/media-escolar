/**
 * Funções matemáticas puras do app (sem React), testadas em scripts/test-calc.js.
 * CommonJS para rodar direto no Node; o Metro/Babel importa normalmente.
 */

const EPS = 1e-9;

// ---------------------------------------------------------------------------
// Números: entrada com vírgula ou ponto, saída em pt-BR
// ---------------------------------------------------------------------------

/** Converte texto digitado ("7,5", "7.5", "1.234,56") em número. Retorna NaN se inválido. */
function parseNum(input) {
  if (typeof input === 'number') return Number.isFinite(input) ? input : NaN;
  if (input === null || input === undefined) return NaN;
  let s = String(input).trim().replace(/\s/g, '').replace('%', '');
  if (s === '') return NaN;
  const hasComma = s.includes(',');
  const hasDot = s.includes('.');
  if (hasComma && hasDot) {
    // "1.234,56" -> ponto é milhar, vírgula é decimal
    s = s.replace(/\./g, '').replace(',', '.');
  } else if (hasComma) {
    if ((s.match(/,/g) || []).length > 1) return NaN;
    s = s.replace(',', '.');
  } else if (hasDot && (s.match(/\./g) || []).length > 1) {
    // "1.234.567" -> milhares
    s = s.replace(/\./g, '');
  }
  if (!/^[-+]?(\d+(\.\d*)?|\.\d+)$/.test(s)) return NaN;
  return parseFloat(s);
}

/** Arredonda evitando erros de ponto flutuante (ex.: 2,675 -> 2,68). */
function round(n, decimals = 2) {
  const f = Math.pow(10, decimals);
  return Math.round((n + Math.sign(n) * EPS) * f) / f;
}

/** Arredonda para cima (usado em "quanto preciso": nunca prometer nota menor que a necessária). */
function ceilTo(n, decimals = 2) {
  const f = Math.pow(10, decimals);
  return Math.ceil(n * f - EPS * f) / f;
}

/** Formata em pt-BR: vírgula decimal, ponto de milhar, sem zeros sobrando. */
function fmt(n, decimals = 2) {
  if (n === null || n === undefined || !Number.isFinite(n)) return '—';
  const r = round(n, decimals);
  const neg = r < 0;
  let [int, dec = ''] = Math.abs(r).toFixed(decimals).split('.');
  dec = dec.replace(/0+$/, '');
  int = int.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return (neg ? '-' : '') + int + (dec ? ',' + dec : '');
}

function isValidGrade(n, max = 10) {
  return Number.isFinite(n) && n >= 0 && n <= max + EPS;
}

// ---------------------------------------------------------------------------
// Sistema de períodos
// ---------------------------------------------------------------------------

const SYSTEMS = {
  bimestre: { count: 4, label: 'Bimestre', plural: 'Bimestres' },
  trimestre: { count: 3, label: 'Trimestre', plural: 'Trimestres' },
  semestre: { count: 2, label: 'Semestre', plural: 'Semestres' },
};

function periodCount(system) {
  return (SYSTEMS[system] || SYSTEMS.bimestre).count;
}

function periodLabel(system, index) {
  return `${index + 1}º ${(SYSTEMS[system] || SYSTEMS.bimestre).label}`;
}

function periodShort(system, index) {
  const l = (SYSTEMS[system] || SYSTEMS.bimestre).label;
  return `${index + 1}º ${l.slice(0, 3)}.`;
}

// ---------------------------------------------------------------------------
// Média de um período
// ---------------------------------------------------------------------------

function hasGrade(a) {
  return a && a.grade !== null && a.grade !== undefined && Number.isFinite(a.grade);
}

function safeMax(a) {
  return Number.isFinite(a.max) && a.max > 0 ? a.max : 10;
}

function safeWeight(a) {
  return Number.isFinite(a.weight) && a.weight > 0 ? a.weight : 1;
}

/**
 * Média de um período (escala 0–10).
 * mode 'media': média ponderada das notas normalizadas (nota/max*10), só das avaliações com nota.
 * mode 'soma' : soma das notas (limitada a 10). Os "max" são os valores de cada avaliação.
 * Retorna { value, graded, pending, complete, points, distributed }.
 */
function periodAverage(period) {
  const list = (period && period.assessments) || [];
  const graded = list.filter(hasGrade);
  const pending = list.length - graded.length;
  if (graded.length === 0) {
    return { value: null, graded: 0, pending, complete: false, points: 0, distributed: sumMax(list) };
  }
  let value;
  if (period.mode === 'soma') {
    const sum = graded.reduce((s, a) => s + a.grade, 0);
    value = Math.min(10, sum);
  } else {
    let sw = 0;
    let s = 0;
    for (const a of graded) {
      const w = safeWeight(a);
      s += w * (a.grade / safeMax(a)) * 10;
      sw += w;
    }
    value = s / sw;
  }
  return {
    value,
    graded: graded.length,
    pending,
    complete: pending === 0,
    points: graded.reduce((s, a) => s + a.grade, 0),
    distributed: sumMax(list),
  };
}

function sumMax(list) {
  return list.reduce((s, a) => s + safeMax(a), 0);
}

// ---------------------------------------------------------------------------
// Média anual
// ---------------------------------------------------------------------------

function periodWeights(settings, n) {
  const out = [];
  for (let i = 0; i < n; i++) {
    const w = settings && settings.yearMode === 'weighted' && settings.periodWeights
      ? settings.periodWeights[i]
      : 1;
    out.push(Number.isFinite(w) && w > 0 ? w : 1);
  }
  return out;
}

/**
 * Média anual "até agora": média (simples ou ponderada) dos períodos que já têm nota.
 * Retorna { value, counted, total, finished } — finished = todos os períodos com nota e sem pendências.
 */
function yearAverage(settings, subject) {
  const n = periodCount(settings.system);
  const ws = periodWeights(settings, n);
  let s = 0;
  let sw = 0;
  let counted = 0;
  let finished = true;
  for (let i = 0; i < n; i++) {
    const p = (subject.periods && subject.periods[i]) || { mode: 'media', assessments: [] };
    const pa = periodAverage(p);
    if (pa.value === null) {
      finished = false;
      continue;
    }
    if (!pa.complete) finished = false;
    s += ws[i] * pa.value;
    sw += ws[i];
    counted++;
  }
  return { value: sw > 0 ? s / sw : null, counted, total: n, finished };
}

// ---------------------------------------------------------------------------
// Quanto preciso tirar
// ---------------------------------------------------------------------------

/**
 * Supõe que o aluno tire a MESMA nota x (escala 0–10) em tudo que falta:
 *  - períodos sem nota nenhuma: média x;
 *  - avaliações cadastradas sem nota: x proporcional ao valor (x/10 * max).
 * A média anual vira uma função linear Y(x) = C + D·x. Resolve Y(x) = média mínima.
 *
 * Retorna:
 *  { state: 'secured' | 'needed' | 'impossible' | 'finished' | 'empty',
 *    x, current, maxAchievable, minAchievable,
 *    remainingPeriods: [índices], pendingItems: [{periodIndex, id, name, needed, max}] }
 */
function neededForSubject(settings, subject) {
  const passing = Number.isFinite(settings.passing) ? settings.passing : 6;
  const n = periodCount(settings.system);
  const ws = periodWeights(settings, n);
  const W = ws.reduce((a, b) => a + b, 0);

  let C = 0; // parte já garantida (ponderada, ainda sem dividir por W)
  let D = 0; // coeficiente de x
  const remainingPeriods = [];
  const pendingRaw = [];
  let anyGrade = false;

  for (let i = 0; i < n; i++) {
    const p = (subject.periods && subject.periods[i]) || { mode: 'media', assessments: [] };
    const list = p.assessments || [];
    const graded = list.filter(hasGrade);
    const pend = list.filter((a) => !hasGrade(a));
    if (graded.length) anyGrade = true;

    if (graded.length === 0 && (pend.length === 0 || p.mode !== 'soma')) {
      // Período inteiro em aberto: média x.
      D += ws[i];
      remainingPeriods.push(i);
      pend.forEach((a) => pendingRaw.push({ periodIndex: i, a, mode: p.mode }));
      continue;
    }

    if (p.mode === 'soma') {
      // Média do período = soma das notas + (x/10)·soma dos valores pendentes (sem limitar a 10 aqui).
      const sumG = graded.reduce((s, a) => s + a.grade, 0);
      const sumPendMax = pend.reduce((s, a) => s + safeMax(a), 0);
      C += ws[i] * Math.min(10, sumG);
      D += ws[i] * (sumPendMax / 10);
      if (graded.length === 0) remainingPeriods.push(i);
    } else {
      // Média ponderada: (Σ w·g_norm + x·Σ w_pend) / Σ w_todos
      let swAll = 0;
      let sKnown = 0;
      let swPend = 0;
      for (const a of graded) {
        const w = safeWeight(a);
        sKnown += w * (a.grade / safeMax(a)) * 10;
        swAll += w;
      }
      for (const a of pend) {
        const w = safeWeight(a);
        swPend += w;
        swAll += w;
      }
      C += ws[i] * (sKnown / swAll);
      D += ws[i] * (swPend / swAll);
    }
    pend.forEach((a) => pendingRaw.push({ periodIndex: i, a, mode: p.mode }));
  }

  C /= W;
  D /= W;
  const base = {
    current: yearAverage(settings, subject).value,
    maxAchievable: Math.min(10, C + 10 * D),
    minAchievable: C,
    remainingPeriods,
  };

  if (!anyGrade && D > 0) {
    // Nada lançado ainda: precisa da própria média mínima em tudo.
    return { ...base, state: 'empty', x: passing, current: null, pendingItems: mapPending(pendingRaw, passing) };
  }

  if (D <= EPS) {
    return { ...base, state: 'finished', x: null, pendingItems: [] };
  }

  const x = (passing - C) / D;
  if (x <= EPS) {
    return { ...base, state: 'secured', x: 0, pendingItems: [] };
  }
  if (x > 10 + EPS) {
    return { ...base, state: 'impossible', x, pendingItems: mapPending(pendingRaw, x) };
  }
  return { ...base, state: 'needed', x, pendingItems: mapPending(pendingRaw, x) };
}

function mapPending(list, x) {
  return list.map(({ periodIndex, a }) => ({
    periodIndex,
    id: a.id,
    name: a.name,
    max: safeMax(a),
    needed: Math.min(safeMax(a), (x / 10) * safeMax(a)),
  }));
}

// ---------------------------------------------------------------------------
// Situação da matéria
// ---------------------------------------------------------------------------

/**
 * 'aprovado' | 'andamento' | 'recuperacao' | 'reprovado' | 'sem-notas'
 */
function subjectStatus(settings, subject) {
  const passing = Number.isFinite(settings.passing) ? settings.passing : 6;
  const recOn = !!settings.recoveryEnabled;
  const floor = Number.isFinite(settings.recoveryFloor) ? settings.recoveryFloor : 4;
  const year = yearAverage(settings, subject);
  const need = neededForSubject(settings, subject);

  if (year.value === null) return 'sem-notas';

  if (need.state === 'finished') {
    const avg = round(year.value, 2);
    if (avg >= passing - EPS) return 'aprovado';
    if (recOn && avg >= floor - EPS) return 'recuperacao';
    return 'reprovado';
  }
  if (need.state === 'secured') return 'aprovado';
  if (need.state === 'impossible') {
    if (recOn && need.maxAchievable >= floor - EPS) return 'recuperacao';
    return 'reprovado';
  }
  return 'andamento';
}

const STATUS_INFO = {
  aprovado: { label: 'Aprovado', color: '#16A34A', bg: '#DCFCE7' },
  andamento: { label: 'Em andamento', color: '#2563EB', bg: '#DBEAFE' },
  recuperacao: { label: 'Recuperação', color: '#D97706', bg: '#FEF3C7' },
  reprovado: { label: 'Reprovado', color: '#DC2626', bg: '#FEE2E2' },
  'sem-notas': { label: 'Sem notas', color: '#64748B', bg: '#F1F5F9' },
};

// ---------------------------------------------------------------------------
// Ferramentas: regra de três e porcentagem
// ---------------------------------------------------------------------------

/**
 * Regra de três simples. a está para b, assim como c está para x.
 * Direta: x = b·c / a. Inversa: x = a·b / c.
 */
function ruleOfThree(a, b, c, inverse = false) {
  if (![a, b, c].every(Number.isFinite)) return { error: 'Preencha os três valores com números válidos.' };
  if (!inverse && a === 0) return { error: 'O primeiro valor (A) não pode ser zero na regra direta.' };
  if (inverse && c === 0) return { error: 'O terceiro valor (C) não pode ser zero na regra inversa.' };
  if (!inverse) {
    const x = (b * c) / a;
    return {
      x,
      steps: [
        `Grandezas diretamente proporcionais: ${fmt(a)} → ${fmt(b)} e ${fmt(c)} → x`,
        `Monte a proporção: ${fmt(a)} / ${fmt(c)} = ${fmt(b)} / x`,
        `Multiplique cruzado: ${fmt(a)} · x = ${fmt(b)} · ${fmt(c)} = ${fmt(b * c, 4)}`,
        `x = ${fmt(b * c, 4)} ÷ ${fmt(a)} = ${fmt(x, 4)}`,
      ],
    };
  }
  const x = (a * b) / c;
  return {
    x,
    steps: [
      `Grandezas inversamente proporcionais: ${fmt(a)} → ${fmt(b)} e ${fmt(c)} → x`,
      `Na inversa, o produto se mantém: ${fmt(a)} · ${fmt(b)} = ${fmt(c)} · x`,
      `${fmt(a * b, 4)} = ${fmt(c)} · x`,
      `x = ${fmt(a * b, 4)} ÷ ${fmt(c)} = ${fmt(x, 4)}`,
    ],
  };
}

/** Modos: 'de' (X% de Y), 'aumento', 'desconto', 'variacao' (de A para B), 'quanto' (A é quantos % de B) */
function percent(mode, p, q) {
  if (!Number.isFinite(p) || !Number.isFinite(q)) return { error: 'Preencha os dois valores com números válidos.' };
  switch (mode) {
    case 'de': {
      const r = (p / 100) * q;
      return { value: r, text: `${fmt(p)}% de ${fmt(q)} = ${fmt(r)}`, steps: [`${fmt(p)} ÷ 100 × ${fmt(q)} = ${fmt(r, 4)}`] };
    }
    case 'aumento': {
      const r = q * (1 + p / 100);
      return { value: r, text: `${fmt(q)} + ${fmt(p)}% = ${fmt(r)}`, steps: [`Aumento: ${fmt(q)} × ${fmt(p)}% = ${fmt(r - q, 4)}`, `${fmt(q)} × (1 + ${fmt(p)}/100) = ${fmt(r, 4)}`] };
    }
    case 'desconto': {
      const r = q * (1 - p / 100);
      return { value: r, text: `${fmt(q)} − ${fmt(p)}% = ${fmt(r)}`, steps: [`Desconto: ${fmt(q)} × ${fmt(p)}% = ${fmt(q - r, 4)}`, `${fmt(q)} × (1 − ${fmt(p)}/100) = ${fmt(r, 4)}`] };
    }
    case 'variacao': {
      if (p === 0) return { error: 'O valor inicial (A) não pode ser zero.' };
      const r = ((q - p) / Math.abs(p)) * 100;
      const word = r > 0 ? 'aumento' : r < 0 ? 'redução' : 'sem variação';
      return { value: r, text: `Variação de ${fmt(r)}% (${word})`, steps: [`(${fmt(q)} − ${fmt(p)}) ÷ ${fmt(Math.abs(p))} × 100 = ${fmt(r, 4)}%`] };
    }
    case 'quanto': {
      if (q === 0) return { error: 'O valor total (B) não pode ser zero.' };
      const r = (p / q) * 100;
      return { value: r, text: `${fmt(p)} é ${fmt(r)}% de ${fmt(q)}`, steps: [`${fmt(p)} ÷ ${fmt(q)} × 100 = ${fmt(r, 4)}%`] };
    }
    default:
      return { error: 'Modo inválido.' };
  }
}

module.exports = {
  EPS,
  parseNum,
  round,
  ceilTo,
  fmt,
  isValidGrade,
  SYSTEMS,
  periodCount,
  periodLabel,
  periodShort,
  periodAverage,
  periodWeights,
  yearAverage,
  neededForSubject,
  subjectStatus,
  STATUS_INFO,
  ruleOfThree,
  percent,
};

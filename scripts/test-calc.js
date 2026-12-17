/* Testes rápidos das funções de lib/calc.js — rode com: node scripts/test-calc.js */
const c = require('../lib/calc');

let pass = 0;
let fail = 0;
function eq(name, got, exp, tol = 1e-6) {
  const ok = typeof exp === 'number' && typeof got === 'number'
    ? Math.abs(got - exp) <= tol
    : JSON.stringify(got) === JSON.stringify(exp);
  if (ok) pass++;
  else {
    fail++;
    console.log(`✗ ${name}: esperado ${JSON.stringify(exp)}, obtido ${JSON.stringify(got)}`);
  }
}

const A = (grade, max = 10, weight = 1, name = 'Prova') => ({ id: Math.random().toString(36).slice(2), name, grade, max, weight });
const P = (assessments, mode = 'media') => ({ mode, assessments });
const S = (periods) => ({ id: 's', name: 'Matemática', periods });
const settings = (o = {}) => ({ system: 'bimestre', passing: 6, recoveryEnabled: true, recoveryFloor: 4, yearMode: 'simple', periodWeights: [1, 1, 1, 1], ...o });

// --- parseNum / fmt
eq('parse vírgula', c.parseNum('7,5'), 7.5);
eq('parse ponto', c.parseNum('7.5'), 7.5);
eq('parse milhar', c.parseNum('1.234,56'), 1234.56);
eq('parse milhares só ponto', c.parseNum('1.234.567'), 1234567);
eq('parse inválido', Number.isNaN(c.parseNum('abc')), true);
eq('parse vazio', Number.isNaN(c.parseNum('')), true);
eq('parse duas vírgulas', Number.isNaN(c.parseNum('1,2,3')), true);
eq('parse ",5"', c.parseNum(',5'), 0.5);
eq('parse negativo', c.parseNum('-3,2'), -3.2);
eq('fmt 6.5', c.fmt(6.5), '6,5');
eq('fmt 7', c.fmt(7), '7');
eq('fmt 1234.5', c.fmt(1234.5), '1.234,5');
eq('fmt 2/3', c.fmt(2 / 3), '0,67');
eq('fmt null', c.fmt(null), '—');
eq('fmt arredonda 2,675', c.fmt(2.675), '2,68');
eq('ceilTo', c.ceilTo(6.6667), 6.67);
eq('ceilTo exato', c.ceilTo(7), 7);
eq('grade válida', c.isValidGrade(10), true);
eq('grade inválida', c.isValidGrade(10.5), false);
eq('grade negativa', c.isValidGrade(-1), false);

// --- periodAverage
eq('média simples', c.periodAverage(P([A(6), A(8)])).value, 7);
eq('média ponderada', c.periodAverage(P([A(6, 10, 2), A(9, 10, 1)])).value, 7);
eq('normalização max 5', c.periodAverage(P([A(4, 5), A(6, 10)])).value, 7);
eq('ignora sem nota', c.periodAverage(P([A(8), A(null)])).value, 8);
eq('pendências', c.periodAverage(P([A(8), A(null)])).pending, 1);
eq('vazio = null', c.periodAverage(P([])).value, null);
eq('só pendentes = null', c.periodAverage(P([A(null)])).value, null);
eq('soma', c.periodAverage(P([A(4, 5), A(2.5, 3), A(1, 2)], 'soma')).value, 7.5);
eq('soma limita a 10', c.periodAverage(P([A(6, 6), A(6, 6)], 'soma')).value, 10);
eq('peso 0 vira 1', c.periodAverage(P([A(6, 10, 0), A(8, 10, 1)])).value, 7);

// --- yearAverage
const full = S([P([A(6)]), P([A(7)]), P([A(8)]), P([A(9)])]);
eq('anual simples', c.yearAverage(settings(), full).value, 7.5);
eq('anual terminado', c.yearAverage(settings(), full).finished, true);
eq('anual ponderado', c.yearAverage(settings({ yearMode: 'weighted', periodWeights: [1, 1, 2, 2] }), full).value, (6 + 7 + 16 + 18) / 6);
const partial = S([P([A(5)]), P([A(7)]), P([]), P([])]);
eq('anual parcial', c.yearAverage(settings(), partial).value, 6);
eq('anual parcial contados', c.yearAverage(settings(), partial).counted, 2);
eq('trimestre usa 3', c.yearAverage(settings({ system: 'trimestre' }), full).value, 7);
eq('semestre usa 2', c.yearAverage(settings({ system: 'semestre' }), full).value, 6.5);

// --- neededForSubject
let n = c.neededForSubject(settings(), partial); // (5+7+2x)/4 = 6 -> x = 6
eq('precisa x=6', n.state, 'needed');
eq('precisa valor', n.x, 6);
eq('períodos restantes', n.remainingPeriods, [2, 3]);

n = c.neededForSubject(settings(), S([P([A(4)]), P([A(5)]), P([]), P([])])); // (9+2x)/4=6 -> 7.5
eq('precisa 7,5', n.x, 7.5);

n = c.neededForSubject(settings(), S([P([A(1)]), P([A(1)]), P([A(2)]), P([])])); // (4+x)/4=6 -> 20
eq('impossível', n.state, 'impossible');
eq('impossível x', n.x, 20);
eq('máximo alcançável', n.maxAchievable, 3.5);

n = c.neededForSubject(settings(), S([P([A(10)]), P([A(10)]), P([A(10)]), P([])])); // (30+x)/4 = 6 -> x=-6
eq('garantido', n.state, 'secured');

n = c.neededForSubject(settings(), full);
eq('terminado', n.state, 'finished');

n = c.neededForSubject(settings(), S([P([]), P([]), P([]), P([])]));
eq('sem notas -> empty', n.state, 'empty');
eq('sem notas -> precisa média mínima', n.x, 6);

// Pendência dentro do período atual (média ponderada):
// Bim1: Prova 5 (peso 1) + Trabalho pendente (peso 1); demais vazios.
// Y = [(5 + x)/2 + 3x] / 4 = 6 -> 2.5 + 0.5x + 3x = 24 -> x = 21.5/3.5
n = c.neededForSubject(settings(), S([P([A(5), A(null, 10, 1, 'Trabalho')]), P([]), P([]), P([])]));
eq('pendente no período', n.x, 21.5 / 3.5);
eq('itens pendentes', n.pendingItems.length, 1);
eq('nota no item pendente', n.pendingItems[0].needed, 21.5 / 3.5);

// Pendência com max 5: precisa x/10*5
n = c.neededForSubject(settings({ system: 'semestre' }), S([P([A(6)]), P([A(3, 5), A(null, 5, 1, 'Trabalho')])]));
// Sem2 = (6 + x)/2 (normalizado) ; Y = (6 + (6+x)/2)/2 = 6 -> x = 6 -> item precisa 3 de 5
eq('pendente max 5 x', n.x, 6);
eq('pendente max 5 nota', n.pendingItems[0].needed, 3);

// Soma: Sem1 = 6; Sem2 soma: Prova 4/5 lançada, Trabalho valendo 5 pendente
// Sem2 = 4 + x/2 ; Y = (6 + 4 + x/2)/2 = 6 -> x = 4 -> Trabalho precisa 2 de 5
n = c.neededForSubject(settings({ system: 'semestre' }), S([P([A(6)]), P([A(4, 5), A(null, 5, 1, 'Trabalho')], 'soma')]));
eq('soma pendente x', n.x, 4);
eq('soma pendente nota', n.pendingItems[0].needed, 2);

// Ponderado por período: pesos 1,1,1,2 ; notas 6,6,6 ; (18 + 2x)/5 = 7 -> x = 8.5
n = c.neededForSubject(settings({ passing: 7, yearMode: 'weighted', periodWeights: [1, 1, 1, 2] }), S([P([A(6)]), P([A(6)]), P([A(6)]), P([])]));
eq('pesos por período', n.x, 8.5);

// Exatamente 10 é possível
n = c.neededForSubject(settings(), S([P([A(4)]), P([A(4)]), P([A(4)]), P([])])); // (12+x)/4=6 -> 12
eq('12 impossível', n.state, 'impossible');
n = c.neededForSubject(settings(), S([P([A(5)]), P([A(5)]), P([A(4)]), P([])])); // (14+x)/4=6 -> 10
eq('10 exato é possível', n.state, 'needed');
eq('10 exato valor', n.x, 10);

// --- subjectStatus
eq('status aprovado final', c.subjectStatus(settings(), full), 'aprovado');
eq('status andamento', c.subjectStatus(settings(), partial), 'andamento');
eq('status sem notas', c.subjectStatus(settings(), S([P([]), P([]), P([]), P([])])), 'sem-notas');
eq('status recuperação final', c.subjectStatus(settings(), S([P([A(5)]), P([A(5)]), P([A(5)]), P([A(5)])])), 'recuperacao');
eq('status reprovado final', c.subjectStatus(settings(), S([P([A(3)]), P([A(3)]), P([A(3)]), P([A(3)])])), 'reprovado');
eq('status reprovado sem recuperação', c.subjectStatus(settings({ recoveryEnabled: false }), S([P([A(5)]), P([A(5)]), P([A(5)]), P([A(5)])])), 'reprovado');
eq('status garantido antes do fim', c.subjectStatus(settings(), S([P([A(10)]), P([A(10)]), P([A(10)]), P([])])), 'aprovado');
eq('status impossível -> recuperação', c.subjectStatus(settings(), S([P([A(3)]), P([A(3)]), P([A(3)]), P([])])), 'recuperacao'); // max (9+10)/4=4.75 >= 4
eq('status impossível -> reprovado', c.subjectStatus(settings(), S([P([A(1)]), P([A(1)]), P([A(1)]), P([])])), 'reprovado'); // max 3.25
eq('status 5,995 arredonda p/ 6', c.subjectStatus(settings({ system: 'semestre' }), S([P([A(5.995)]), P([A(5.995)])])), 'aprovado');
eq('status média exata 6', c.subjectStatus(settings({ system: 'trimestre' }), S([P([A(5.9)]), P([A(6.1)]), P([A(6)])])), 'aprovado');

// --- regra de três
eq('r3 direta', c.ruleOfThree(2, 10, 5).x, 25);
eq('r3 inversa', c.ruleOfThree(4, 6, 8, true).x, 3);
eq('r3 direta a=0', !!c.ruleOfThree(0, 1, 2).error, true);
eq('r3 inversa c=0', !!c.ruleOfThree(1, 2, 0, true).error, true);
eq('r3 NaN', !!c.ruleOfThree(NaN, 1, 2).error, true);
eq('r3 passos', c.ruleOfThree(2, 10, 5).steps.length, 4);

// --- porcentagem
eq('% de', c.percent('de', 15, 200).value, 30);
eq('aumento', c.percent('aumento', 10, 50).value, 55);
eq('desconto', c.percent('desconto', 20, 80).value, 64);
eq('variação +', c.percent('variacao', 50, 75).value, 50);
eq('variação -', c.percent('variacao', 80, 60).value, -25);
eq('variação a=0', !!c.percent('variacao', 0, 10).error, true);
eq('quanto %', c.percent('quanto', 30, 120).value, 25);
eq('quanto b=0', !!c.percent('quanto', 1, 0).error, true);
eq('% texto pt-BR', c.percent('de', 12.5, 80).text, '12,5% de 80 = 10');

// --- rótulos
eq('rótulo bimestre', c.periodLabel('bimestre', 0), '1º Bimestre');
eq('rótulo trimestre', c.periodLabel('trimestre', 2), '3º Trimestre');


// --- schema (dados versionados / backup)
const sc = require('../lib/schema');
const dd = sc.defaultData();
eq('schema versão', dd.version, 1);
eq('média mínima padrão 6', dd.settings.passing, 6);
eq('matérias vazias', dd.subjects.length, 0);
const subj = sc.newSubject('  Matemática ', 'trimestre');
eq('nova matéria nome', subj.name, 'Matemática');
eq('nova matéria 3 períodos', subj.periods.length, 3);
const bk = { ...dd, subjects: [subj], tasks: [{ id: 't1', title: 'Prova', subjectId: subj.id, due: '2027-03-10', done: false, notificationId: 'abc' }] };
const round1 = sc.migrate(sc.exportJSON(bk));
eq('backup ida e volta: matérias', round1.subjects.length, 1);
eq('backup sistema normalizado', round1.subjects[0].periods.length, 4); // settings bimestre → 4
eq('backup remove notificationId', round1.tasks[0].notificationId, null);
let threw = '';
try { sc.migrate('isso não é json'); } catch (e) { threw = e.message; }
eq('backup inválido lança erro pt-BR', threw.includes('JSON inválido'), true);
threw = '';
try { sc.migrate({ version: 99, subjects: [] }); } catch (e) { threw = e.message; }
eq('backup de versão futura', threw.includes('versão mais nova'), true);
threw = '';
try { sc.migrate({ foo: 1 }); } catch (e) { threw = e.message; }
eq('backup sem matérias', threw.includes('matérias'), true);
const dirty = sc.migrate({ version: 1, settings: { system: 'xx', passing: 50 }, subjects: [{ name: 'Art', periods: [{ mode: 'soma', assessments: [{ name: '', grade: 20, max: 5 }] }] }, { name: '' }], tasks: [{ title: 'x', due: 'ontem' }, { title: 'ok', due: '2027-01-01', subjectId: 'inexistente' }] });
eq('normaliza sistema inválido', dirty.settings.system, 'bimestre');
eq('limita média mínima', dirty.settings.passing, 10);
eq('descarta matéria sem nome', dirty.subjects.length, 1);
eq('limita nota ao máximo', dirty.subjects[0].periods[0].assessments[0].grade, 5);
eq('nome padrão da avaliação', dirty.subjects[0].periods[0].assessments[0].name, 'Avaliação');
eq('descarta tarefa sem data válida', dirty.tasks.length, 1);
eq('tarefa com matéria inexistente vira geral', dirty.tasks[0].subjectId, null);
eq('null vira padrão', sc.migrate(null).version, 1);
const big = { ...dd, subjects: [{ ...sc.newSubject('M', 'bimestre') }] };
big.subjects[0].periods[3].assessments.push({ id: 'a', name: 'P', grade: 5, max: 10, weight: 1 });
eq('perda ao reduzir períodos', sc.lostOnResize(big, 2), 1);
eq('resize aumenta', sc.resizePeriods([], 3).length, 3);

// --- política de anúncios
const ap = require('../lib/adPolicy');
const MIN = 60000;
const icfg = { everyNActions: 4, minIntervalMs: 3 * MIN, firstSessionGraceMs: 2 * MIN, maxPerDay: 6 };
const T0 = new Date(2027, 2, 10, 10, 0, 0).getTime();
const ctx = (o = {}) => ({ now: T0, sessionStart: T0 - 10 * MIN, isFirstSession: false, keyboardOpen: false, ...o });
let st = { actionsSinceAd: 0 };
for (let i = 0; i < 3; i++) st = ap.registerAction(st);
eq('3 ações: não mostra', ap.canShowInterstitial(st, ctx(), icfg).reason, 'count');
st = ap.registerAction(st);
eq('4ª ação: mostra', ap.canShowInterstitial(st, ctx(), icfg).ok, true);
eq('teclado aberto: não mostra', ap.canShowInterstitial(st, ctx({ keyboardOpen: true }), icfg).reason, 'keyboard');
eq('1ª sessão < 2 min: não mostra', ap.canShowInterstitial(st, ctx({ isFirstSession: true, sessionStart: T0 - MIN }), icfg).reason, 'first-session');
eq('1ª sessão > 2 min: mostra', ap.canShowInterstitial(st, ctx({ isFirstSession: true, sessionStart: T0 - 3 * MIN }), icfg).ok, true);
let after = ap.afterInterstitial(st, T0);
eq('zera contador', after.actionsSinceAd, 0);
for (let i = 0; i < 4; i++) after = ap.registerAction(after);
eq('< 3 min do último: não mostra', ap.canShowInterstitial(after, ctx({ now: T0 + 2 * MIN }), icfg).reason, 'interval');
eq('> 3 min: mostra', ap.canShowInterstitial(after, ctx({ now: T0 + 3 * MIN + 1 }), icfg).ok, true);
let capped = { actionsSinceAd: 4, dayKey: ap.dayKeyOf(T0), dayCount: 6, lastInterstitialAt: T0 - 60 * MIN };
eq('limite diário 6', ap.canShowInterstitial(capped, ctx(), icfg).reason, 'daily-cap');
eq('limite zera no dia seguinte', ap.canShowInterstitial(capped, ctx({ now: T0 + 24 * 60 * MIN }), icfg).ok, true);
eq('sem anúncios bloqueia intersticial', ap.canShowInterstitial({ ...st, adFreeUntil: T0 + 1 }, ctx(), icfg).reason, 'ad-free');
const acfg = { minAwayMs: 4 * 60 * MIN, skipIfInterstitialWithinMs: 3 * MIN };
eq('app open: nunca na 1ª abertura', ap.canShowAppOpen({}, { now: T0, isFirstLaunchEver: true, awayMs: 99 * 60 * MIN }, acfg).reason, 'first-launch');
eq('app open: < 4h fora', ap.canShowAppOpen({}, { now: T0, isFirstLaunchEver: false, awayMs: 3 * 60 * MIN }, acfg).reason, 'away-too-short');
eq('app open: ≥ 4h fora', ap.canShowAppOpen({}, { now: T0, isFirstLaunchEver: false, awayMs: 4 * 60 * MIN }, acfg).ok, true);
eq('app open: intersticial recente', ap.canShowAppOpen({ lastInterstitialAt: T0 - MIN }, { now: T0, isFirstLaunchEver: false, awayMs: 5 * 60 * MIN }, acfg).reason, 'recent-interstitial');
eq('app open: sem anúncios', ap.canShowAppOpen({ adFreeUntil: T0 + 1 }, { now: T0, isFirstLaunchEver: false, awayMs: 5 * 60 * MIN }, acfg).reason, 'ad-free');
eq('app open: tempo desconhecido', ap.canShowAppOpen({}, { now: T0, isFirstLaunchEver: false, awayMs: null }, acfg).ok, false);
eq('temas expiram', ap.themesUnlocked({ themesUntil: T0 - 1 }, T0), false);

// --- datas e resumo
const dt = require('../lib/dates');
eq('lembrete véspera 18h', dt.reminderDate('2027-03-01').getDate(), 28);
eq('lembrete hora 18', dt.reminderDate('2027-03-01').getHours(), 18);
eq('addDays vira mês', dt.addDays('2027-01-31', 1), '2027-02-01');
eq('daysUntil', dt.daysUntil('2027-01-10', '2027-01-03'), 7);
eq('formatLong', dt.formatLong('2027-03-05'), '05/03/2027');
const sm = require('../lib/summary');
const tasks = [
  { id: 'a', due: '2027-02-10', done: false, createdAt: 1 },
  { id: 'b', due: '2027-01-10', done: false, createdAt: 2 },
  { id: 'c', due: '2027-01-05', done: true, createdAt: 3 },
  { id: 'd', due: '2027-03-10', done: false, createdAt: 4 },
  { id: 'e', due: '2027-01-11', done: false, createdAt: 5 },
];
eq('próximos 3 ordenados', sm.upcomingTasks(tasks, 3).map((x) => x.id), ['b', 'e', 'a']);
eq('período atual', sm.currentPeriodIndex(settings(), partial), 2);

console.log(`\n${pass} passaram, ${fail} falharam`);
process.exit(fail ? 1 : 0);

const { periodAverage, yearAverage, neededForSubject, subjectStatus, periodCount } = require('./calc');

/** Índice do período "atual": o primeiro ainda não concluído (sem nota ou com avaliação pendente). */
function currentPeriodIndex(settings, subject) {
  const n = periodCount(settings.system);
  for (let i = 0; i < n; i++) {
    const pa = periodAverage(subject.periods[i] || { assessments: [] });
    if (pa.value === null || !pa.complete) return i;
  }
  return n - 1;
}

function subjectSummary(settings, subject) {
  const idx = currentPeriodIndex(settings, subject);
  return {
    year: yearAverage(settings, subject),
    status: subjectStatus(settings, subject),
    need: neededForSubject(settings, subject),
    currentIndex: idx,
    current: periodAverage(subject.periods[idx] || { assessments: [] }),
  };
}

/** Próximos prazos não concluídos, atrasados primeiro, depois por data. */
function upcomingTasks(tasks, limit) {
  const list = tasks.filter((t) => !t.done).sort((a, b) => (a.due < b.due ? -1 : a.due > b.due ? 1 : a.createdAt - b.createdAt));
  return typeof limit === 'number' ? list.slice(0, limit) : list;
}

module.exports = { currentPeriodIndex, subjectSummary, upcomingTasks };

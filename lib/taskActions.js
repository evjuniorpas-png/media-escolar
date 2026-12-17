import { cancelReminder, scheduleTaskReminder } from './notifications';

function subjectName(data, id) {
  const s = data.subjects.find((x) => x.id === id);
  return s ? s.name : null;
}

/** Marca/desmarca como feito. Feito → cancela lembrete; reaberto → reagenda (se ainda der tempo). */
export async function toggleTask(data, update, task) {
  const done = !task.done;
  let notificationId = task.notificationId;
  if (done) {
    await cancelReminder(task.notificationId);
    notificationId = null;
  } else if (task.remind) {
    const r = await scheduleTaskReminder(task, subjectName(data, task.subjectId));
    notificationId = r.id;
  }
  update((d) => {
    const t = d.tasks.find((x) => x.id === task.id);
    if (t) {
      t.done = done;
      t.notificationId = notificationId;
    }
  });
}

export async function deleteTask(update, task) {
  await cancelReminder(task.notificationId);
  update((d) => {
    d.tasks = d.tasks.filter((x) => x.id !== task.id);
  });
}

/** Salva (cria ou edita) e (re)agenda o lembrete. Retorna { reminder: 'ok'|'past'|'denied'|'unavailable'|'off' }. */
export async function saveTask(data, update, task) {
  const old = data.tasks.find((x) => x.id === task.id);
  if (old && old.notificationId) await cancelReminder(old.notificationId);
  let notificationId = null;
  let reminder = 'off';
  if (task.remind && !task.done) {
    const r = await scheduleTaskReminder(task, subjectName(data, task.subjectId));
    notificationId = r.id;
    reminder = r.id ? 'ok' : r.reason;
  }
  const saved = { ...task, notificationId };
  update((d) => {
    const i = d.tasks.findIndex((x) => x.id === task.id);
    if (i >= 0) d.tasks[i] = saved;
    else d.tasks.push(saved);
  });
  return { reminder };
}

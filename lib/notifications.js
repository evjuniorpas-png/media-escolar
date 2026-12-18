/**
 * Lembretes locais de prazos (expo-notifications ~0.28, Expo SDK 51).
 * A permissão só é pedida quando o usuário cria o primeiro lembrete.
 */
import { Platform } from 'react-native';
import { reminderDate } from './dates';

let N = null;
try {
  // eslint-disable-next-line global-require
  N = require('expo-notifications');
} catch (e) {
  N = null;
}

const CHANNEL_ID = 'prazos';
let configured = false;

async function configure() {
  if (!N || configured) return;
  configured = true;
  try {
    N.setNotificationHandler({
      handleNotification: async () => ({ shouldShowAlert: true, shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
    });
    if (Platform.OS === 'android') {
      await N.setNotificationChannelAsync(CHANNEL_ID, {
        name: 'Prazos e trabalhos',
        importance: N.AndroidImportance.HIGH,
        description: 'Lembretes na véspera das provas e trabalhos',
      });
    }
  } catch (e) {
    /* ignora */
  }
}

export async function initNotifications() {
  await configure();
}

export async function hasPermission() {
  if (!N) return false;
  try {
    const s = await N.getPermissionsAsync();
    return !!s.granted;
  } catch (e) {
    return false;
  }
}

/** Pede permissão (chamar só ao criar o primeiro lembrete). */
export async function ensurePermission() {
  if (!N) return false;
  await configure();
  try {
    const cur = await N.getPermissionsAsync();
    if (cur.granted) return true;
    if (!cur.canAskAgain) return false;
    const req = await N.requestPermissionsAsync();
    return !!req.granted;
  } catch (e) {
    return false;
  }
}

/**
 * Agenda o lembrete da véspera às 18:00. Retorna { id } ou { id: null, reason }.
 * reason: 'past' (véspera já passou) | 'denied' | 'unavailable'
 */
export async function scheduleTaskReminder(task, subjectName) {
  if (!N) return { id: null, reason: 'unavailable' };
  const when = reminderDate(task.due);
  if (when.getTime() <= Date.now()) return { id: null, reason: 'past' };
  const ok = await ensurePermission();
  if (!ok) return { id: null, reason: 'denied' };
  try {
    const id = await N.scheduleNotificationAsync({
      content: {
        title: `Amanhã: ${task.title}`,
        body: subjectName ? `${subjectName} — não esqueça de se preparar!` : 'Não esqueça de se preparar!',
        data: { taskId: task.id },
      },
      trigger: Platform.OS === 'android' ? { date: when, channelId: CHANNEL_ID } : { date: when },
    });
    return { id };
  } catch (e) {
    return { id: null, reason: 'unavailable' };
  }
}

export async function cancelReminder(id) {
  if (!N || !id) return;
  try {
    await N.cancelScheduledNotificationAsync(id);
  } catch (e) {
    /* ignora */
  }
}

export async function cancelAllReminders() {
  if (!N) return;
  try {
    await N.cancelAllScheduledNotificationsAsync();
  } catch (e) {
    /* ignora */
  }
}

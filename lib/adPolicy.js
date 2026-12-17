/**
 * Regras de frequência dos anúncios — funções PURAS (sem React/Native), testadas em scripts/test-calc.js.
 * Os números ficam em AD_CONFIG (lib/ads.js), que repassa para cá.
 *
 * state (persistido em AsyncStorage pelo lib/ads.js):
 *  firstLaunchAt   - quando o app abriu pela 1ª vez (ms)
 *  launchCount     - quantas vezes o app abriu (cold start)
 *  actionsSinceAd  - pausas naturais desde o último intersticial
 *  lastInterstitialAt, lastAppOpenAt, lastBackgroundAt (ms)
 *  dayKey, dayCount - contagem diária de intersticiais (AAAA-MM-DD local)
 *  adFreeUntil, themesUntil (ms)
 */

function dayKeyOf(ts) {
  const d = new Date(ts);
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${m}-${day}`;
}

function isAdFree(state, now) {
  return !!state.adFreeUntil && state.adFreeUntil > now;
}

function themesUnlocked(state, now) {
  return !!state.themesUntil && state.themesUntil > now;
}

/** Registra uma pausa natural e devolve o novo estado. */
function registerAction(state) {
  return { ...state, actionsSinceAd: (state.actionsSinceAd || 0) + 1 };
}

/**
 * Pode mostrar intersticial agora?
 * ctx: { now, sessionStart, isFirstSession, keyboardOpen }
 * Retorna { ok: boolean, reason: string }
 */
function canShowInterstitial(state, ctx, cfg) {
  const { now } = ctx;
  if (isAdFree(state, now)) return { ok: false, reason: 'ad-free' };
  if (ctx.keyboardOpen) return { ok: false, reason: 'keyboard' };
  if ((state.actionsSinceAd || 0) < cfg.everyNActions) return { ok: false, reason: 'count' };
  if (ctx.isFirstSession && now - ctx.sessionStart < cfg.firstSessionGraceMs) return { ok: false, reason: 'first-session' };
  if (state.lastInterstitialAt && now - state.lastInterstitialAt < cfg.minIntervalMs) return { ok: false, reason: 'interval' };
  const today = dayKeyOf(now);
  const count = state.dayKey === today ? state.dayCount || 0 : 0;
  if (count >= cfg.maxPerDay) return { ok: false, reason: 'daily-cap' };
  return { ok: true, reason: 'ok' };
}

/** Estado depois de mostrar um intersticial. */
function afterInterstitial(state, now) {
  const today = dayKeyOf(now);
  const count = state.dayKey === today ? state.dayCount || 0 : 0;
  return { ...state, actionsSinceAd: 0, lastInterstitialAt: now, dayKey: today, dayCount: count + 1 };
}

/**
 * Pode mostrar App Open?
 * ctx: { now, isFirstLaunchEver, awayMs } — awayMs = tempo desde que o app foi para segundo plano/fechado
 *       (null quando não sabemos — p.ex. nunca registrado).
 */
function canShowAppOpen(state, ctx, cfg) {
  const { now } = ctx;
  if (isAdFree(state, now)) return { ok: false, reason: 'ad-free' };
  if (ctx.isFirstLaunchEver) return { ok: false, reason: 'first-launch' };
  if (ctx.awayMs === null || ctx.awayMs === undefined || ctx.awayMs < cfg.minAwayMs) return { ok: false, reason: 'away-too-short' };
  if (state.lastInterstitialAt && now - state.lastInterstitialAt < cfg.skipIfInterstitialWithinMs) {
    return { ok: false, reason: 'recent-interstitial' };
  }
  return { ok: true, reason: 'ok' };
}

module.exports = {
  dayKeyOf,
  isAdFree,
  themesUnlocked,
  registerAction,
  canShowInterstitial,
  afterInterstitial,
  canShowAppOpen,
};

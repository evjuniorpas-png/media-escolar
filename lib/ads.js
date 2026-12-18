/**
 * ============================================================================
 *  ANÚNCIOS (AdMob) — TODAS AS CONFIGURAÇÕES FICAM AQUI
 * ============================================================================
 *  Biblioteca: react-native-google-mobile-ads 14.11.0 (compatível com Expo SDK 51 / RN 0.74).
 *
 *  Para publicar com seus anúncios reais:
 *   1. Troque o App ID em app.json → plugins → "react-native-google-mobile-ads" → androidAppId.
 *   2. Cole seus IDs de bloco em REAL_AD_UNIT_IDS abaixo.
 *   3. Mude USE_TEST_IDS para false.
 *  NUNCA clique nos seus próprios anúncios reais (risco de suspensão da conta AdMob).
 *
 *  O app funciona normalmente se os anúncios não carregarem (sem internet, Expo Go,
 *  conta AdMob ainda em revisão etc.): todo acesso ao SDK está protegido por try/catch.
 * ============================================================================
 */
import { AppState, Keyboard } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Policy from './adPolicy';

// TODO(Evaldo): mude para false SOMENTE depois de colar os IDs reais abaixo.
// Anúncios de teste no perfil preview (eas.json) e em desenvolvimento; reais no perfil production.
export const USE_TEST_IDS = __DEV__ || process.env.EXPO_PUBLIC_ADS_TEST === '1';

// IDs de TESTE oficiais do Google (Android). Seguros para desenvolvimento.
// App ID real (app.json): ca-app-pub-1964430230651082~3077607240
export const TEST_AD_UNIT_IDS = {
  banner: 'ca-app-pub-3940256099942544/9214589741', // banner adaptativo
  interstitial: 'ca-app-pub-3940256099942544/1033173712',
  rewarded: 'ca-app-pub-3940256099942544/5224354917',
  appOpen: 'ca-app-pub-3940256099942544/9257395921',
};

// TODO(Evaldo): cole aqui os IDs dos blocos criados no AdMob (formato ca-app-pub-XXXXXXXXXXXXXXXX/NNNNNNNNNN).
export const REAL_AD_UNIT_IDS = {
  banner: 'ca-app-pub-1964430230651082/3344045602', // Banner rodapé
  interstitial: 'ca-app-pub-1964430230651082/9811728528', // Intersticial pausa
  rewarded: 'ca-app-pub-1964430230651082/8946203561', // Premiado
  appOpen: null, // abertura de app desativada
};

export const AD_UNIT_IDS = USE_TEST_IDS ? TEST_AD_UNIT_IDS : REAL_AD_UNIT_IDS;

const MIN = 60 * 1000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;

/** Política de anúncios — ajuste os números aqui. */
export const AD_CONFIG = {
  banner: {
    enabled: true,
    // Telas com banner fixo no rodapé (formulários/edição NUNCA têm banner).
    screens: ['resumo', 'materias', 'prazos', 'ferramentas'],
    hideWhileKeyboardOpen: true,
  },
  interstitial: {
    enabled: true,
    everyNActions: 4, // a cada 4 pausas naturais (salvar avaliação, terminar edição da matéria, resultado em Ferramentas)
    minIntervalMs: 3 * MIN, // mínimo de 3 min entre intersticiais
    firstSessionGraceMs: 2 * MIN, // nenhum nos 2 primeiros minutos da 1ª sessão
    maxPerDay: 6,
    showDelayMs: 700, // espera curta depois da ação, para o usuário ver que salvou
  },
  appOpen: {
    enabled: false, // desligado a pedido do Evaldo (sem anúncio ao abrir o app)
    minAwayMs: 4 * HOUR, // só se o app ficou ≥ 4h fechado/em segundo plano
    skipIfInterstitialWithinMs: 3 * MIN,
    coldStartWindowMs: 6000, // no cold start, só mostra se carregar em até 6 s (senão desiste)
  },
  rewarded: {
    loadTimeoutMs: 8000,
    retries: 1, // tenta carregar de novo 1 vez
    retryDelayMs: 1500,
    grantOnFailure: true, // se o anúncio não carregar, libera a recompensa mesmo assim
  },
  rewards: {
    adFreeMs: 24 * HOUR, // "24h sem anúncios": sem banner, intersticial e app open
    themesMs: 7 * DAY, // temas extras liberados por 7 dias
  },
};

// ---------------------------------------------------------------------------
// Carregamento seguro do SDK (em Expo Go o módulo nativo não existe → GMA = null)
// ---------------------------------------------------------------------------
let GMA = null;
try {
  // eslint-disable-next-line global-require
  GMA = require('react-native-google-mobile-ads');
} catch (e) {
  GMA = null;
}
export function getGMA() {
  return GMA;
}

const STATE_KEY = 'mediaescolar:ads';

const runtime = {
  initialized: false,
  sdkReady: false,
  canRequestAds: false,
  nonPersonalized: true,
  privacyOptionsRequired: false,
  sessionStart: Date.now(),
  isFirstSession: false,
  isFirstLaunchEver: false,
  keyboardOpen: false,
  pendingInterstitial: false,
  interstitial: null,
  interstitialLoaded: false,
  appOpen: null,
  appOpenLoaded: false,
  showingFullScreen: false,
  appState: AppState.currentState,
};

let state = {
  firstLaunchAt: null,
  launchCount: 0,
  actionsSinceAd: 0,
  lastInterstitialAt: null,
  lastAppOpenAt: null,
  lastBackgroundAt: null,
  dayKey: null,
  dayCount: 0,
  adFreeUntil: null,
  themesUntil: null,
};

const listeners = new Set();
function emit() {
  const snap = getSnapshot();
  listeners.forEach((l) => {
    try {
      l(snap);
    } catch (e) {
      /* ignora */
    }
  });
}
export function subscribe(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
export function getSnapshot() {
  const now = Date.now();
  return {
    sdkReady: runtime.sdkReady,
    canRequestAds: runtime.canRequestAds,
    nonPersonalized: runtime.nonPersonalized,
    privacyOptionsRequired: runtime.privacyOptionsRequired,
    keyboardOpen: runtime.keyboardOpen,
    adFree: Policy.isAdFree(state, now),
    adFreeUntil: state.adFreeUntil,
    themesUnlocked: Policy.themesUnlocked(state, now),
    themesUntil: state.themesUntil,
  };
}

async function persist() {
  try {
    await AsyncStorage.setItem(STATE_KEY, JSON.stringify(state));
  } catch (e) {
    /* ignora */
  }
}

function requestOptions() {
  return { requestNonPersonalizedAdsOnly: runtime.nonPersonalized };
}

function withTimeout(promise, ms) {
  return Promise.race([promise, new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), ms))]);
}

// ---------------------------------------------------------------------------
// Inicialização: estado salvo → consentimento (UMP) → SDK → pré-carregamento
// ---------------------------------------------------------------------------
export async function initAds() {
  if (runtime.initialized) return;
  runtime.initialized = true;
  const now = Date.now();
  runtime.sessionStart = now;

  try {
    const raw = await AsyncStorage.getItem(STATE_KEY);
    if (raw) state = { ...state, ...JSON.parse(raw) };
  } catch (e) {
    /* começa do zero */
  }
  runtime.isFirstLaunchEver = !state.firstLaunchAt;
  if (!state.firstLaunchAt) state.firstLaunchAt = now;
  runtime.isFirstSession = (state.launchCount || 0) === 0;
  const awayMs = state.lastBackgroundAt ? now - state.lastBackgroundAt : null;
  state.launchCount = (state.launchCount || 0) + 1;
  await persist();
  emit();

  // Teclado: banner some e intersticial espera o teclado fechar.
  Keyboard.addListener('keyboardDidShow', () => {
    runtime.keyboardOpen = true;
    emit();
  });
  Keyboard.addListener('keyboardDidHide', () => {
    runtime.keyboardOpen = false;
    emit();
    if (runtime.pendingInterstitial) setTimeout(tryShowInterstitial, 400);
  });
  AppState.addEventListener('change', onAppStateChange);

  if (!GMA) return; // Expo Go / web: segue sem anúncios

  // 1) Consentimento (GDPR/LGPD) via UMP — antes de qualquer pedido de anúncio.
  try {
    await withTimeout(GMA.AdsConsent.requestInfoUpdate(), 10000);
    // Sem timeout aqui: o usuário pode levar o tempo que quiser no formulário.
    const info = await GMA.AdsConsent.loadAndShowConsentFormIfRequired();
    runtime.canRequestAds = !!info.canRequestAds;
    runtime.privacyOptionsRequired = info.privacyOptionsRequirementStatus === 'REQUIRED';
    try {
      const choices = await GMA.AdsConsent.getUserChoices();
      runtime.nonPersonalized = !choices.selectPersonalisedAds;
    } catch (e) {
      runtime.nonPersonalized = true;
    }
  } catch (e) {
    // Falhou (sem internet etc.): usa o consentimento salvo da última sessão, se houver;
    // e, de qualquer forma, pede apenas anúncios NÃO personalizados.
    let cached = null;
    try {
      cached = await GMA.AdsConsent.getConsentInfo();
    } catch (e2) {
      cached = null;
    }
    runtime.canRequestAds = cached ? !!cached.canRequestAds || cached.status === 'NOT_REQUIRED' || cached.status === 'UNKNOWN' : true;
    runtime.nonPersonalized = true;
  }
  if (!runtime.canRequestAds) {
    emit();
    return;
  }

  // 2) SDK
  try {
    await GMA.default().setRequestConfiguration({
      maxAdContentRating: GMA.MaxAdContentRating.PG, // público estudantil
      tagForUnderAgeOfConsent: false,
    });
    await GMA.default().initialize();
    runtime.sdkReady = true;
  } catch (e) {
    runtime.sdkReady = false;
  }
  emit();
  if (!runtime.sdkReady) return;

  loadInterstitial();
  // 3) App Open no cold start (nunca na 1ª abertura da vida do app)
  maybeAppOpen(awayMs, true);
}

/** Reabre o formulário de privacidade (exigido pelo UMP quando aplicável). */
export async function showPrivacyOptions() {
  if (!GMA) return false;
  try {
    await GMA.AdsConsent.showPrivacyOptionsForm();
    const choices = await GMA.AdsConsent.getUserChoices();
    runtime.nonPersonalized = !choices.selectPersonalisedAds;
    emit();
    return true;
  } catch (e) {
    return false;
  }
}

function onAppStateChange(next) {
  const prev = runtime.appState;
  runtime.appState = next;
  if (runtime.showingFullScreen) return; // anúncio em tela cheia muda o AppState no iOS; ignora
  if (next === 'background') {
    state.lastBackgroundAt = Date.now();
    persist();
  } else if (next === 'active' && prev && prev.match(/inactive|background/)) {
    const away = state.lastBackgroundAt ? Date.now() - state.lastBackgroundAt : null;
    maybeAppOpen(away, false);
  }
}

// ---------------------------------------------------------------------------
// Intersticial
// ---------------------------------------------------------------------------
let interstitialRetry = 0;
function loadInterstitial() {
  if (!GMA || !runtime.sdkReady || !AD_CONFIG.interstitial.enabled) return;
  try {
    const ad = GMA.InterstitialAd.createForAdRequest(AD_UNIT_IDS.interstitial, requestOptions());
    runtime.interstitial = ad;
    runtime.interstitialLoaded = false;
    ad.addAdEventListener(GMA.AdEventType.LOADED, () => {
      runtime.interstitialLoaded = true;
      interstitialRetry = 0;
    });
    ad.addAdEventListener(GMA.AdEventType.ERROR, () => {
      runtime.interstitialLoaded = false;
      interstitialRetry = Math.min(interstitialRetry + 1, 5);
      setTimeout(loadInterstitial, 30000 * interstitialRetry); // backoff
    });
    ad.addAdEventListener(GMA.AdEventType.CLOSED, () => {
      runtime.showingFullScreen = false;
      runtime.interstitialLoaded = false;
      loadInterstitial();
    });
    ad.load();
  } catch (e) {
    runtime.interstitial = null;
  }
}

/**
 * Chame em PAUSAS NATURAIS: salvou uma avaliação, terminou de editar uma matéria,
 * obteve um resultado em Ferramentas. Nunca durante a digitação.
 */
export function recordNaturalBreak() {
  state = Policy.registerAction(state);
  persist();
  const check = currentInterstitialCheck();
  if (check.ok || check.reason === 'keyboard') {
    runtime.pendingInterstitial = true;
    setTimeout(tryShowInterstitial, AD_CONFIG.interstitial.showDelayMs);
  }
}

function currentInterstitialCheck() {
  return Policy.canShowInterstitial(
    state,
    {
      now: Date.now(),
      sessionStart: runtime.sessionStart,
      isFirstSession: runtime.isFirstSession,
      keyboardOpen: runtime.keyboardOpen,
    },
    AD_CONFIG.interstitial,
  );
}

function tryShowInterstitial() {
  if (!runtime.pendingInterstitial) return;
  const check = currentInterstitialCheck();
  if (check.reason === 'keyboard') return; // tenta de novo quando o teclado fechar
  runtime.pendingInterstitial = false;
  if (!check.ok || runtime.showingFullScreen) return;
  if (!runtime.interstitial || !runtime.interstitialLoaded) return; // não carregou: fica para a próxima pausa
  try {
    runtime.showingFullScreen = true;
    runtime.interstitial.show().catch(() => {
      runtime.showingFullScreen = false;
    });
    state = Policy.afterInterstitial(state, Date.now());
    persist();
  } catch (e) {
    runtime.showingFullScreen = false;
  }
}

// ---------------------------------------------------------------------------
// App Open
// ---------------------------------------------------------------------------
function maybeAppOpen(awayMs, coldStart) {
  if (!GMA || !runtime.sdkReady || !AD_CONFIG.appOpen.enabled) return;
  const check = Policy.canShowAppOpen(
    state,
    { now: Date.now(), isFirstLaunchEver: runtime.isFirstLaunchEver, awayMs },
    AD_CONFIG.appOpen,
  );
  if (!check.ok || runtime.showingFullScreen) return;
  const startedAt = Date.now();
  try {
    const ad = GMA.AppOpenAd.createForAdRequest(AD_UNIT_IDS.appOpen, requestOptions());
    ad.addAdEventListener(GMA.AdEventType.LOADED, () => {
      if (coldStart && Date.now() - startedAt > AD_CONFIG.appOpen.coldStartWindowMs) return; // demorou: desiste
      if (runtime.appState !== 'active' || runtime.showingFullScreen) return;
      runtime.showingFullScreen = true;
      ad.show().catch(() => {
        runtime.showingFullScreen = false;
      });
      state.lastAppOpenAt = Date.now();
      persist();
    });
    ad.addAdEventListener(GMA.AdEventType.CLOSED, () => {
      runtime.showingFullScreen = false;
    });
    ad.addAdEventListener(GMA.AdEventType.ERROR, () => {
      runtime.showingFullScreen = false;
    });
    ad.load();
  } catch (e) {
    runtime.showingFullScreen = false;
  }
}

// ---------------------------------------------------------------------------
// Premiado (rewarded) — sempre opcional, e sem punir o usuário se falhar
// ---------------------------------------------------------------------------
function loadAndShowRewardedOnce() {
  return new Promise((resolve) => {
    if (!GMA || !runtime.sdkReady) {
      resolve({ status: 'unavailable' });
      return;
    }
    let done = false;
    let earned = false;
    const finish = (r) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      unsubs.forEach((u) => {
        try {
          u();
        } catch (e) {
          /* ignora */
        }
      });
      runtime.showingFullScreen = false;
      resolve(r);
    };
    const unsubs = [];
    const timer = setTimeout(() => finish({ status: 'unavailable' }), AD_CONFIG.rewarded.loadTimeoutMs);
    try {
      const ad = GMA.RewardedAd.createForAdRequest(AD_UNIT_IDS.rewarded, requestOptions());
      unsubs.push(
        ad.addAdEventListener(GMA.RewardedAdEventType.LOADED, () => {
          clearTimeout(timer);
          runtime.showingFullScreen = true;
          ad.show().catch(() => finish({ status: 'unavailable' }));
        }),
      );
      unsubs.push(
        ad.addAdEventListener(GMA.RewardedAdEventType.EARNED_REWARD, () => {
          earned = true;
        }),
      );
      unsubs.push(ad.addAdEventListener(GMA.AdEventType.CLOSED, () => finish({ status: earned ? 'earned' : 'dismissed' })));
      unsubs.push(ad.addAdEventListener(GMA.AdEventType.ERROR, () => finish({ status: 'unavailable' })));
      ad.load();
    } catch (e) {
      finish({ status: 'unavailable' });
    }
  });
}

/**
 * Mostra um anúncio premiado. Resolve { granted, viaAd }.
 *  - assistiu até o fim → granted: true, viaAd: true
 *  - fechou antes do fim → granted: false
 *  - não carregou (mesmo após nova tentativa) → granted: true, viaAd: false (não pune o usuário)
 */
export async function showRewarded() {
  const tries = 1 + AD_CONFIG.rewarded.retries;
  for (let i = 0; i < tries; i++) {
    // eslint-disable-next-line no-await-in-loop
    const r = await loadAndShowRewardedOnce();
    if (r.status === 'earned') return { granted: true, viaAd: true };
    if (r.status === 'dismissed') return { granted: false, viaAd: true };
    if (i < tries - 1) {
      // eslint-disable-next-line no-await-in-loop
      await new Promise((res) => setTimeout(res, AD_CONFIG.rewarded.retryDelayMs));
    }
  }
  return { granted: AD_CONFIG.rewarded.grantOnFailure, viaAd: false };
}

export async function grantAdFree() {
  state.adFreeUntil = Date.now() + AD_CONFIG.rewards.adFreeMs;
  await persist();
  emit();
  return state.adFreeUntil;
}

export async function grantThemes() {
  state.themesUntil = Date.now() + AD_CONFIG.rewards.themesMs;
  await persist();
  emit();
  return state.themesUntil;
}

/** O banner pode aparecer nesta tela agora? */
export function isBannerAllowed(screen) {
  const s = getSnapshot();
  return (
    AD_CONFIG.banner.enabled &&
    AD_CONFIG.banner.screens.includes(screen) &&
    !s.adFree &&
    !(AD_CONFIG.banner.hideWhileKeyboardOpen && s.keyboardOpen) &&
    s.sdkReady &&
    s.canRequestAds
  );
}

import React, { useState } from 'react';
import { View } from 'react-native';
import { AD_CONFIG, AD_UNIT_IDS, getGMA } from '../lib/ads';
import { useAds } from '../lib/useAds';

/**
 * Banner adaptativo ancorado no rodapé. Some quando:
 *  - a tela não está na lista AD_CONFIG.banner.screens,
 *  - o teclado está aberto,
 *  - o usuário ganhou "24h sem anúncios",
 *  - o SDK/consentimento não está pronto, ou o anúncio falhou (o app segue normal).
 */
export default function AdBanner({ screen }) {
  const ads = useAds();
  const [failed, setFailed] = useState(false);
  const GMA = getGMA();
  if (
    !GMA ||
    failed ||
    !AD_CONFIG.banner.enabled ||
    !AD_CONFIG.banner.screens.includes(screen) ||
    ads.adFree ||
    !ads.sdkReady ||
    !ads.canRequestAds ||
    (AD_CONFIG.banner.hideWhileKeyboardOpen && ads.keyboardOpen)
  ) {
    return null;
  }
  const { BannerAd, BannerAdSize } = GMA;
  return (
    <View style={{ alignItems: 'center', backgroundColor: '#F5F6FB' }}>
      <BannerAd
        unitId={AD_UNIT_IDS.banner}
        size={BannerAdSize.ANCHORED_ADAPTIVE_BANNER}
        requestOptions={{ requestNonPersonalizedAdsOnly: ads.nonPersonalized }}
        onAdFailedToLoad={() => setFailed(true)}
      />
    </View>
  );
}

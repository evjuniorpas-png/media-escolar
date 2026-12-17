import { useEffect, useState } from 'react';
import { getSnapshot, subscribe } from './ads';

/** Estado dos anúncios (sem anúncios, temas liberados, teclado aberto…) reativo para os componentes. */
export function useAds() {
  const [snap, setSnap] = useState(getSnapshot);
  useEffect(() => {
    setSnap(getSnapshot());
    const unsub = subscribe(setSnap);
    // Recompensas expiram com o tempo: reavalia a cada minuto.
    const t = setInterval(() => setSnap(getSnapshot()), 60000);
    return () => {
      unsub();
      clearInterval(t);
    };
  }, []);
  return snap;
}

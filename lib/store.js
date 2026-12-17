import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { STORAGE_KEY, defaultData, migrate } from './schema';

const DataContext = createContext(null);

/**
 * Guarda todos os dados do app (matérias, notas, prazos, ajustes) em memória
 * e salva no AsyncStorage (com debounce) a cada mudança.
 */
export function DataProvider({ children }) {
  const [data, setData] = useState(null);
  const saveTimer = useRef(null);

  useEffect(() => {
    let alive = true;
    (async () => {
      let loaded;
      try {
        const raw = await AsyncStorage.getItem(STORAGE_KEY);
        loaded = raw ? migrate(raw) : defaultData();
      } catch (e) {
        loaded = defaultData();
      }
      if (alive) setData(loaded);
    })();
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    if (!data) return undefined;
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => {
      AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(data)).catch(() => {});
    }, 250);
    return () => clearTimeout(saveTimer.current);
  }, [data]);

  /** update(draft => { ...mutações... }) — recebe uma cópia profunda, pode mutar à vontade. */
  const update = useCallback((mutator) => {
    setData((prev) => {
      if (!prev) return prev;
      const next = JSON.parse(JSON.stringify(prev));
      mutator(next);
      return next;
    });
  }, []);

  const replaceAll = useCallback((next) => setData(next), []);

  const value = useMemo(() => ({ data, update, replaceAll }), [data, update, replaceAll]);
  return <DataContext.Provider value={value}>{children}</DataContext.Provider>;
}

export function useData() {
  const ctx = useContext(DataContext);
  if (!ctx) throw new Error('useData fora do DataProvider');
  return ctx;
}

export function findSubject(data, id) {
  return data ? data.subjects.find((s) => s.id === id) : null;
}

/** Procura uma avaliação em qualquer matéria/período. */
export function findAssessment(data, assessmentId) {
  if (!data || !assessmentId) return null;
  for (const s of data.subjects) {
    for (let p = 0; p < s.periods.length; p++) {
      const a = s.periods[p].assessments.find((x) => x.id === assessmentId);
      if (a) return { subject: s, periodIndex: p, assessment: a };
    }
  }
  return null;
}

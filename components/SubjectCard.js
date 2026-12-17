import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../lib/theme';
import { fmt, periodShort, STATUS_INFO } from '../lib/calc';
import { subjectSummary } from '../lib/summary';
import { StatusBadge } from './ui';

export default function SubjectCard({ subject, settings, onPress, right }) {
  const t = useTheme();
  const s = subjectSummary(settings, subject);
  const color = (STATUS_INFO[s.status] || STATUS_INFO['sem-notas']).color;
  let hint = '';
  if (s.need.state === 'needed') hint = `Precisa de média ${fmt(s.need.x, 1)} no que falta`;
  else if (s.need.state === 'secured') hint = 'Aprovação garantida 🎉';
  else if (s.need.state === 'impossible') hint = 'Média mínima fora de alcance';
  else if (s.need.state === 'empty') hint = 'Toque para lançar notas';
  else if (s.need.state === 'finished') hint = 'Ano concluído';
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => ({
        backgroundColor: t.card,
        borderRadius: 16,
        padding: 14,
        marginBottom: 10,
        borderWidth: 1,
        borderColor: t.border,
        flexDirection: 'row',
        alignItems: 'center',
        opacity: pressed ? 0.85 : 1,
      })}
    >
      <View
        style={{
          width: 56,
          height: 56,
          borderRadius: 14,
          backgroundColor: (STATUS_INFO[s.status] || {}).bg || t.soft,
          alignItems: 'center',
          justifyContent: 'center',
          marginRight: 12,
        }}
      >
        <Text style={{ fontSize: 20, fontWeight: '800', color }}>{s.year.value === null ? '—' : fmt(s.year.value, 1)}</Text>
      </View>
      <View style={{ flex: 1 }}>
        <Text numberOfLines={1} style={{ fontSize: 16, fontWeight: '700', color: t.text }}>
          {subject.name}
        </Text>
        <Text numberOfLines={1} style={{ fontSize: 12, color: t.muted, marginVertical: 3 }}>
          {periodShort(settings.system, s.currentIndex)}: {s.current.value === null ? 'sem notas' : fmt(s.current.value, 1)} · {hint}
        </Text>
        <StatusBadge status={s.status} />
      </View>
      {right || <Ionicons name="chevron-forward" size={20} color={t.muted} />}
    </Pressable>
  );
}

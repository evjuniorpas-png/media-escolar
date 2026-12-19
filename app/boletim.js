import React, { useRef, useState } from 'react';
import { ActivityIndicator, Alert, Text, View } from 'react-native';
import { captureRef } from 'react-native-view-shot';
import * as Sharing from 'expo-sharing';
import Screen from '../components/Screen';
import { Button, Card, Empty, Input, Muted, Row } from '../components/ui';
import { useData } from '../lib/store';
import { useTheme } from '../lib/theme';
import { showRewarded } from '../lib/ads';
import { fmt, periodAverage, periodCount, SYSTEMS, STATUS_INFO } from '../lib/calc';
import { subjectSummary } from '../lib/summary';

/** Cartão do boletim — é este View que vira imagem. */
function BoletimCard({ data, studentName }) {
  const t = useTheme();
  const { settings, subjects } = data;
  const n = periodCount(settings.system);
  const year = new Date().getFullYear();
  const col = { flex: 1, textAlign: 'center', fontSize: 12 };
  return (
    <View style={{ backgroundColor: '#FFFFFF', borderRadius: 18, overflow: 'hidden', borderWidth: 1, borderColor: t.border }}>
      <View style={{ backgroundColor: t.primary, padding: 16 }}>
        <Text style={{ color: '#fff', fontSize: 20, fontWeight: '800' }}>Boletim {year}</Text>
        <Text style={{ color: 'rgba(255,255,255,0.85)', fontSize: 13, marginTop: 2 }}>
          {studentName ? `${studentName} · ` : ''}
          {SYSTEMS[settings.system].plural} · Média mínima {fmt(settings.passing)}
        </Text>
      </View>
      <View style={{ flexDirection: 'row', paddingVertical: 8, paddingHorizontal: 10, backgroundColor: t.soft }}>
        <Text style={{ flex: 2.2, fontSize: 12, fontWeight: '800', color: t.primaryDark }}>Matéria</Text>
        {Array.from({ length: n }, (_, i) => (
          <Text key={i} style={[col, { fontWeight: '800', color: t.primaryDark }]}>
            {i + 1}º
          </Text>
        ))}
        <Text style={[col, { flex: 1.2, fontWeight: '800', color: t.primaryDark }]}>Média</Text>
      </View>
      {subjects.map((s, idx) => {
        const sum = subjectSummary(settings, s);
        const info = STATUS_INFO[sum.status] || STATUS_INFO['sem-notas'];
        return (
          <View key={s.id} style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 9, paddingHorizontal: 10, backgroundColor: idx % 2 ? '#FAFBFD' : '#fff' }}>
            <View style={{ flex: 2.2 }}>
              <Text numberOfLines={1} style={{ fontSize: 13, fontWeight: '700', color: t.text }}>
                {s.name}
              </Text>
              <Text style={{ fontSize: 10, fontWeight: '700', color: info.color }}>{info.label}</Text>
            </View>
            {Array.from({ length: n }, (_, i) => {
              const v = periodAverage(s.periods[i]).value;
              return (
                <Text key={i} style={[col, { color: v === null ? '#94A3B8' : v >= settings.passing - 1e-9 ? '#0F172A' : '#DC2626' }]}>
                  {v === null ? '—' : fmt(v, 1)}
                </Text>
              );
            })}
            <Text style={[col, { flex: 1.2, fontWeight: '800', fontSize: 14, color: info.color }]}>
              {sum.year.value === null ? '—' : fmt(sum.year.value, 1)}
            </Text>
          </View>
        );
      })}
      <Text style={{ fontSize: 10, color: '#94A3B8', textAlign: 'center', paddingVertical: 8 }}>Gerado com o app Média Escolar</Text>
    </View>
  );
}

export default function BoletimScreen() {
  const { data } = useData();
  const t = useTheme();
  const ref = useRef(null);
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);

  const share = async () => {
    setBusy(true);
    try {
      const r = await showRewarded(); // 1 anúncio premiado por exportação (se não carregar, libera mesmo assim)
      if (!r.granted) {
        Alert.alert('Boletim não liberado', 'Assista o anúncio até o fim para compartilhar o boletim.');
        return;
      }
      const uri = await captureRef(ref, { format: 'png', quality: 1, result: 'tmpfile' });
      if (!(await Sharing.isAvailableAsync())) {
        Alert.alert('Indisponível', 'O compartilhamento não está disponível neste aparelho.');
        return;
      }
      await Sharing.shareAsync(uri, { mimeType: 'image/png', dialogTitle: 'Compartilhar boletim' });
    } catch (e) {
      Alert.alert('Erro', 'Não foi possível gerar a imagem do boletim.');
    } finally {
      setBusy(false);
    }
  };

  if (data.subjects.length === 0) {
    return (
      <Screen safeBottom>
        <Empty icon="document-text-outline" title="Boletim vazio" text="Adicione matérias e notas para gerar o seu boletim do ano." />
      </Screen>
    );
  }

  return (
    <Screen safeBottom>
      <Input label="Seu nome no boletim (opcional)" value={name} onChangeText={setName} maxLength={40} placeholder="Ex.: Ana — 8º ano B" />
      <View ref={ref} collapsable={false} style={{ backgroundColor: t.bg, padding: 8, borderRadius: 20 }}>
        <BoletimCard data={data} studentName={name.trim()} />
      </View>
      <Card style={{ marginTop: 14 }}>
        <Muted style={{ fontSize: 13, marginBottom: 10 }}>Salve ou envie o boletim como imagem para a família, o grupo da turma ou o professor.</Muted>
        <Button title="Assistir anúncio para compartilhar o boletim" icon="share-social-outline" variant="accent" onPress={share} disabled={busy} />
        {busy && (
          <Row style={{ marginTop: 10, justifyContent: 'center' }}>
            <ActivityIndicator color={t.primary} />
            <Muted style={{ marginLeft: 8 }}>Preparando…</Muted>
          </Row>
        )}
      </Card>
    </Screen>
  );
}

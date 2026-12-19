import React, { useEffect, useRef, useState } from 'react';
import { Alert, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, Text, View } from 'react-native';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import Screen from '../../components/Screen';
import { BigNumber, Button, Card, Chip, Empty, H2, Input, Muted, NumInput, Row, Segmented, StatusBadge } from '../../components/ui';
import { findSubject, useData } from '../../lib/store';
import { useTheme } from '../../lib/theme';
import { recordNaturalBreak } from '../../lib/ads';
import { ceilTo, fmt, parseNum, periodAverage, periodCount, periodLabel, periodShort, STATUS_INFO } from '../../lib/calc';
import { ASSESSMENT_SUGGESTIONS, uid } from '../../lib/schema';
import { currentPeriodIndex, subjectSummary } from '../../lib/summary';

const EMPTY_FORM = { id: null, name: '', grade: '', max: '10', weight: '' };

export default function MateriaScreen() {
  const { id } = useLocalSearchParams();
  const { data, update } = useData();
  const router = useRouter();
  const t = useTheme();
  const subject = findSubject(data, id);
  const settings = data.settings;
  const [periodIdx, setPeriodIdx] = useState(() => (subject ? currentPeriodIndex(settings, subject) : 0));
  const [form, setForm] = useState(null); // null = modal fechado
  const [errors, setErrors] = useState({});
  const dirty = useRef(false);
  const breakCounted = useRef(false);

  // Ao sair da matéria depois de editar: conta como "pausa natural" (se nenhuma já foi contada nesta visita).
  useEffect(
    () => () => {
      if (dirty.current && !breakCounted.current) recordNaturalBreak();
    },
    [],
  );

  if (!subject) {
    return (
      <Screen safeBottom>
        <Stack.Screen options={{ title: 'Matéria' }} />
        <Empty icon="alert-circle-outline" title="Matéria não encontrada" text="Ela pode ter sido removida.">
          <Button title="Voltar" onPress={() => router.back()} style={{ marginTop: 16 }} />
        </Empty>
      </Screen>
    );
  }

  const n = periodCount(settings.system);
  const pIdx = Math.min(periodIdx, n - 1);
  const period = subject.periods[pIdx];
  const pa = periodAverage(period);
  const summary = subjectSummary(settings, subject);
  const statusColor = (STATUS_INFO[summary.status] || STATUS_INFO['sem-notas']).color;
  const isSoma = period.mode === 'soma';

  const setMode = (mode) => {
    dirty.current = true;
    update((d) => {
      findSubject(d, id).periods[pIdx].mode = mode;
    });
  };

  const openNew = (name = '') => {
    setErrors({});
    setForm({ ...EMPTY_FORM, name, max: isSoma ? '' : '10' });
  };
  const openEdit = (a) => {
    setErrors({});
    setForm({
      id: a.id,
      name: a.name,
      grade: a.grade === null ? '' : fmt(a.grade, 2),
      max: fmt(a.max, 2),
      weight: a.weight === 1 ? '' : fmt(a.weight, 2),
    });
  };

  const saveForm = () => {
    const e = {};
    const name = form.name.trim();
    if (!name) e.name = 'Dê um nome (ex.: Prova).';
    const max = form.max.trim() === '' ? (isSoma ? NaN : 10) : parseNum(form.max);
    if (!Number.isFinite(max) || max <= 0 || max > 100) e.max = isSoma ? 'Informe quantos pontos vale (ex.: 3).' : 'Valor máximo entre 0,1 e 100.';
    let grade = null;
    if (form.grade.trim() !== '') {
      grade = parseNum(form.grade);
      if (!Number.isFinite(grade)) e.grade = 'Nota inválida.';
      else if (grade < 0) e.grade = 'A nota não pode ser negativa.';
      else if (Number.isFinite(max) && grade > max + 1e-9) e.grade = `A nota não pode passar de ${fmt(max)}.`;
    }
    let weight = 1;
    if (!isSoma && form.weight.trim() !== '') {
      weight = parseNum(form.weight);
      if (!Number.isFinite(weight) || weight <= 0 || weight > 100) e.weight = 'Peso deve ser maior que 0.';
    }
    setErrors(e);
    if (Object.keys(e).length) return;

    const prev = form.id ? period.assessments.find((a) => a.id === form.id) : null;
    const gradeChanged = grade !== null && (!prev || prev.grade !== grade);
    update((d) => {
      const p = findSubject(d, id).periods[pIdx];
      const item = { id: form.id || uid(), name: name.slice(0, 40), grade, max, weight };
      const i = p.assessments.findIndex((a) => a.id === item.id);
      if (i >= 0) p.assessments[i] = item;
      else p.assessments.push(item);
    });
    dirty.current = true;
    setForm(null);
    if (gradeChanged) {
      breakCounted.current = true;
      recordNaturalBreak(); // o intersticial (se houver) só aparece depois que o teclado fechar
    }
  };

  const deleteAssessment = () => {
    const targetId = form.id;
    Alert.alert('Excluir avaliação', 'Tem certeza?', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Excluir',
        style: 'destructive',
        onPress: () => {
          update((d) => {
            const p = findSubject(d, id).periods[pIdx];
            p.assessments = p.assessments.filter((a) => a.id !== targetId);
            d.tasks.forEach((tk) => {
              if (tk.assessmentId === targetId) tk.assessmentId = null;
            });
          });
          dirty.current = true;
          setForm(null);
        },
      },
    ]);
  };

  return (
    <Screen safeBottom>
      <Stack.Screen options={{ title: subject.name }} />

      {/* Ano */}
      <Card>
        <Row style={{ justifyContent: 'space-between' }}>
          <H2>Média anual</H2>
          <StatusBadge status={summary.status} />
        </Row>
        <Row style={{ marginTop: 10 }}>
          <BigNumber value={summary.year.value === null ? '—' : fmt(summary.year.value, 2)} label={`${summary.year.counted} de ${n} períodos`} color={statusColor} />
          <BigNumber value={fmt(settings.passing)} label="média mínima" />
        </Row>
        <Row style={{ marginTop: 12, justifyContent: 'space-between' }}>
          {subject.periods.slice(0, n).map((p, i) => {
            const v = periodAverage(p).value;
            const active = i === pIdx;
            return (
              <Pressable
                key={i}
                onPress={() => setPeriodIdx(i)}
                style={{ flex: 1, alignItems: 'center', paddingVertical: 8, marginHorizontal: 3, borderRadius: 10, backgroundColor: active ? t.soft : '#F8FAFC' }}
              >
                <Text style={{ fontSize: 11, color: t.muted, fontWeight: '600' }}>{periodShort(settings.system, i)}</Text>
                <Text style={{ fontSize: 16, fontWeight: '800', color: v === null ? t.muted : v >= settings.passing - 1e-9 ? t.success : t.danger }}>
                  {v === null ? '—' : fmt(v, 1)}
                </Text>
              </Pressable>
            );
          })}
        </Row>
      </Card>

      {/* Quanto preciso */}
      <NeedCard summary={summary} settings={settings} />

      {/* Período selecionado */}
      <Segmented
        options={Array.from({ length: n }, (_, i) => ({ value: i, label: periodShort(settings.system, i) }))}
        value={pIdx}
        onChange={setPeriodIdx}
        style={{ marginBottom: 12 }}
      />
      <Card>
        <Row style={{ justifyContent: 'space-between' }}>
          <H2>{periodLabel(settings.system, pIdx)}</H2>
          <Text style={{ fontSize: 22, fontWeight: '800', color: pa.value === null ? t.muted : pa.value >= settings.passing - 1e-9 ? t.success : t.danger }}>
            {pa.value === null ? '—' : fmt(pa.value, 2)}
          </Text>
        </Row>
        <Muted style={{ fontSize: 12, marginTop: 2 }}>
          {pa.value === null ? 'Sem notas lançadas' : pa.complete ? 'Período completo' : `${pa.pending} avaliação(ões) sem nota`}
        </Muted>
        <Segmented
          style={{ marginTop: 12 }}
          options={[
            { value: 'media', label: 'Média (pesos)' },
            { value: 'soma', label: 'Soma de pontos' },
          ]}
          value={period.mode}
          onChange={setMode}
        />
        <Muted style={{ fontSize: 12, marginTop: 6 }}>
          {isSoma
            ? 'As notas se somam até 10 (ex.: prova vale 5, trabalho 3, teste 2).'
            : 'Cada nota é convertida para 0–10 e entra na média com o seu peso.'}
        </Muted>
        {isSoma && pa.distributed > 10 + 1e-9 && (
          <Text style={{ color: t.warning, fontSize: 12, marginTop: 6 }}>
            Atenção: os valores cadastrados somam {fmt(pa.distributed)} pontos (a média é limitada a 10).
          </Text>
        )}

        <View style={{ marginTop: 10 }}>
          {period.assessments.length === 0 ? (
            <Muted style={{ marginVertical: 10 }}>Nenhuma avaliação neste período. Adicione abaixo — você pode cadastrar sem nota para planejar.</Muted>
          ) : (
            period.assessments.map((a) => (
              <Pressable
                key={a.id}
                onPress={() => openEdit(a)}
                style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: t.border, opacity: pressed ? 0.7 : 1 })}
              >
                <Ionicons name={a.grade === null ? 'time-outline' : 'checkmark-circle'} size={20} color={a.grade === null ? t.warning : t.success} />
                <View style={{ flex: 1, marginLeft: 10 }}>
                  <Text style={{ fontSize: 15, fontWeight: '600', color: t.text }}>{a.name}</Text>
                  <Text style={{ fontSize: 12, color: t.muted }}>
                    {isSoma ? `vale ${fmt(a.max)} pts` : `máx. ${fmt(a.max)}${a.weight !== 1 ? ` · peso ${fmt(a.weight)}` : ''}`}
                  </Text>
                </View>
                <Text style={{ fontSize: 17, fontWeight: '800', color: a.grade === null ? t.muted : t.text }}>
                  {a.grade === null ? 'pendente' : `${fmt(a.grade)}/${fmt(a.max)}`}
                </Text>
              </Pressable>
            ))
          )}
        </View>
        <Muted style={{ marginTop: 12, marginBottom: 6, fontSize: 13 }}>Adicionar avaliação:</Muted>
        <Row style={{ flexWrap: 'wrap' }}>
          {ASSESSMENT_SUGGESTIONS.slice(0, 4).map((s) => (
            <Chip key={s} label={s} icon="add" onPress={() => openNew(s)} />
          ))}
          <Chip label="Outra" icon="create-outline" onPress={() => openNew('')} />
        </Row>
      </Card>

      <AssessmentModal
        form={form}
        setForm={setForm}
        errors={errors}
        isSoma={isSoma}
        onSave={saveForm}
        onDelete={deleteAssessment}
        title={periodLabel(settings.system, pIdx)}
      />
    </Screen>
  );
}

function NeedCard({ summary, settings }) {
  const t = useTheme();
  const { need } = summary;
  const names = (idxs) => idxs.map((i) => periodShort(settings.system, i)).join(', ');
  let icon = 'flag-outline';
  let color = t.info;
  let title = '';
  let text = '';
  if (need.state === 'empty') {
    title = `Tire pelo menos ${fmt(settings.passing)} em cada período`;
    text = 'Lance as primeiras notas para ver quanto você precisa no restante do ano.';
  } else if (need.state === 'secured') {
    icon = 'trophy-outline';
    color = t.success;
    title = 'Aprovação garantida!';
    text = `Mesmo tirando zero no que falta, sua média anual fica em ${fmt(need.minAchievable, 2)}.`;
  } else if (need.state === 'finished') {
    icon = 'checkmark-done-outline';
    color = summary.status === 'aprovado' ? t.success : summary.status === 'recuperacao' ? t.warning : t.danger;
    title = 'Ano concluído';
    text = `Média anual final: ${fmt(summary.year.value, 2)} (${(STATUS_INFO[summary.status] || {}).label}).`;
  } else if (need.state === 'impossible') {
    icon = 'alert-circle-outline';
    color = t.danger;
    title = 'Não dá mais para alcançar a média mínima';
    text = `Seria preciso ${fmt(need.x, 2)} (acima de 10). Tirando 10 em tudo, a média chega a ${fmt(need.maxAchievable, 2)}.`;
    if (settings.recoveryEnabled) {
      text += need.maxAchievable >= settings.recoveryFloor - 1e-9 ? ' Foque em garantir a recuperação.' : '';
    }
  } else {
    title = `Você precisa de média ${fmt(ceilTo(need.x, 2), 2)}`;
    text = need.remainingPeriods.length
      ? `em ${names(need.remainingPeriods)}${need.pendingItems.length ? ' e nas avaliações pendentes' : ''} para fechar o ano com ${fmt(settings.passing)}.`
      : `nas avaliações pendentes para fechar o ano com ${fmt(settings.passing)}.`;
  }
  const items = need.state === 'needed' ? need.pendingItems : [];
  return (
    <Card style={{ borderLeftWidth: 5, borderLeftColor: color }}>
      <Row>
        <Ionicons name={icon} size={22} color={color} />
        <Text style={{ fontSize: 13, fontWeight: '700', color: t.muted, marginLeft: 6 }}>QUANTO PRECISO TIRAR</Text>
      </Row>
      <Text style={{ fontSize: 18, fontWeight: '800', color: t.text, marginTop: 8 }}>{title}</Text>
      <Muted style={{ marginTop: 4 }}>{text}</Muted>
      {items.length > 0 && (
        <View style={{ marginTop: 10 }}>
          {items.slice(0, 8).map((p) => (
            <Row key={p.id} style={{ justifyContent: 'space-between', paddingVertical: 4 }}>
              <Text style={{ color: t.text }}>
                {p.name} <Text style={{ color: t.muted }}>· {periodShort(settings.system, p.periodIndex)}</Text>
              </Text>
              <Text style={{ fontWeight: '800', color }}>
                {fmt(ceilTo(p.needed, 2))} / {fmt(p.max)}
              </Text>
            </Row>
          ))}
        </View>
      )}
      <Muted style={{ fontSize: 11, marginTop: 8 }}>Cálculo supondo a mesma nota (proporcional) em tudo o que falta.</Muted>
    </Card>
  );
}

function AssessmentModal({ form, setForm, errors, isSoma, onSave, onDelete, title }) {
  const t = useTheme();
  if (!form) return null;
  const set = (k) => (v) => setForm({ ...form, [k]: v });
  return (
    <Modal visible animationType="slide" transparent onRequestClose={() => setForm(null)}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(15,23,42,0.45)' }}>
        <View style={{ backgroundColor: t.card, borderTopLeftRadius: 24, borderTopRightRadius: 24, maxHeight: '90%' }}>
          <ScrollView contentContainerStyle={{ padding: 20 }} keyboardShouldPersistTaps="handled">
            <Row style={{ justifyContent: 'space-between', marginBottom: 12 }}>
              <View>
                <H2>{form.id ? 'Editar avaliação' : 'Nova avaliação'}</H2>
                <Muted style={{ fontSize: 12 }}>{title}</Muted>
              </View>
              <Pressable onPress={() => setForm(null)} hitSlop={10}>
                <Ionicons name="close" size={26} color={t.muted} />
              </Pressable>
            </Row>
            <Input label="Nome" value={form.name} onChangeText={set('name')} placeholder="Ex.: Prova 1" maxLength={40} error={errors.name} />
            <Row style={{ flexWrap: 'wrap', marginTop: -4, marginBottom: 8 }}>
              {ASSESSMENT_SUGGESTIONS.map((s) => (
                <Chip key={s} label={s} active={form.name === s} onPress={() => set('name')(s)} />
              ))}
            </Row>
            <Row style={{ alignItems: 'flex-start' }}>
              <NumInput
                label="Nota (vazio = pendente)"
                value={form.grade}
                onChangeText={set('grade')}
                placeholder="Ex.: 7,5"
                error={errors.grade}
                style={{ flex: 1, marginRight: 8 }}
              />
              <NumInput
                label={isSoma ? 'Vale (pontos)' : 'Nota máxima'}
                value={form.max}
                onChangeText={set('max')}
                placeholder={isSoma ? 'Ex.: 3' : '10'}
                error={errors.max}
                style={{ flex: 1 }}
              />
            </Row>
            {!isSoma && (
              <NumInput label="Peso (opcional, padrão 1)" value={form.weight} onChangeText={set('weight')} placeholder="1" error={errors.weight} />
            )}
            <Button title="Salvar avaliação" icon="checkmark" onPress={onSave} style={{ marginTop: 4 }} />
            {form.id ? <Button title="Excluir" icon="trash-outline" variant="danger" onPress={onDelete} style={{ marginTop: 10 }} /> : null}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

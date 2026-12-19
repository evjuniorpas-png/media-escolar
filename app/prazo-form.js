import React, { useMemo, useState } from 'react';
import { Alert, Platform, Pressable, Switch, Text, View } from 'react-native';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import Screen from '../components/Screen';
import { Button, Card, Chip, Input, Label, Muted, Row } from '../components/ui';
import { useData } from '../lib/store';
import { useTheme } from '../lib/theme';
import { uid } from '../lib/schema';
import { addDays, formatLong, formatShort, fromKey, todayKey, toKey } from '../lib/dates';
import { periodShort } from '../lib/calc';
import { deleteTask, saveTask } from '../lib/taskActions';

const QUICK_TITLES = ['Prova', 'Trabalho', 'Teste', 'Seminário', 'Lista de exercícios', 'Entrega'];

export default function PrazoForm() {
  const { id } = useLocalSearchParams();
  const { data, update } = useData();
  const router = useRouter();
  const t = useTheme();
  const existing = id ? data.tasks.find((x) => x.id === id) : null;
  const [title, setTitle] = useState(existing ? existing.title : '');
  const [subjectId, setSubjectId] = useState(existing ? existing.subjectId : null);
  const [due, setDue] = useState(existing ? existing.due : addDays(todayKey(), 7));
  const [assessmentId, setAssessmentId] = useState(existing ? existing.assessmentId : null);
  const [remind, setRemind] = useState(existing ? existing.remind : true);
  const [iosPicker, setIosPicker] = useState(false);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const assessments = useMemo(() => {
    const s = data.subjects.find((x) => x.id === subjectId);
    if (!s) return [];
    const out = [];
    s.periods.forEach((p, i) =>
      p.assessments.forEach((a) => out.push({ id: a.id, label: `${a.name} · ${periodShort(data.settings.system, i)}` })),
    );
    return out;
  }, [data, subjectId]);

  const pickDate = () => {
    if (Platform.OS === 'android') {
      DateTimePickerAndroid.open({
        value: fromKey(due),
        mode: 'date',
        onChange: (event, date) => {
          if (event.type === 'set' && date) setDue(toKey(date));
        },
      });
    } else {
      setIosPicker(true);
    }
  };

  const save = async () => {
    const tt = title.trim();
    if (!tt) {
      setError('Dê um título (ex.: Prova de Matemática).');
      return;
    }
    setSaving(true);
    const task = {
      id: existing ? existing.id : uid(),
      title: tt.slice(0, 80),
      subjectId,
      due,
      assessmentId: assessments.some((a) => a.id === assessmentId) ? assessmentId : null,
      done: existing ? existing.done : false,
      remind,
      notificationId: existing ? existing.notificationId : null,
      createdAt: existing ? existing.createdAt : Date.now(),
    };
    const { reminder } = await saveTask(data, update, task);
    setSaving(false);
    if (remind && reminder === 'past') {
      Alert.alert('Prazo salvo', 'A véspera já passou, então não deu para agendar o lembrete das 18h.');
    } else if (remind && reminder === 'denied') {
      Alert.alert('Prazo salvo', 'Sem permissão de notificações, o lembrete não foi agendado. Você pode liberar nas configurações do Android.');
    }
    router.back();
  };

  const remove = () => {
    Alert.alert('Excluir prazo', `Excluir "${existing.title}"?`, [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Excluir',
        style: 'destructive',
        onPress: async () => {
          await deleteTask(update, existing);
          router.back();
        },
      },
    ]);
  };

  return (
    <Screen safeBottom>
      <Stack.Screen options={{ title: existing ? 'Editar prazo' : 'Novo prazo' }} />
      <Card>
        <Input
          label="Título"
          value={title}
          onChangeText={(v) => {
            setTitle(v);
            if (error) setError('');
          }}
          placeholder="Ex.: Prova de frações"
          maxLength={80}
          error={error}
        />
        <Row style={{ flexWrap: 'wrap', marginTop: -4 }}>
          {QUICK_TITLES.map((q) => (
            <Chip key={q} label={q} active={title === q} onPress={() => setTitle(q)} />
          ))}
        </Row>
      </Card>

      <Card>
        <Label>Data de entrega / prova</Label>
        <Pressable
          onPress={pickDate}
          style={{ flexDirection: 'row', alignItems: 'center', borderWidth: 1.5, borderColor: t.border, borderRadius: 12, padding: 12 }}
        >
          <Ionicons name="calendar" size={20} color={t.primary} />
          <Text style={{ fontSize: 16, marginLeft: 10, color: t.text, fontWeight: '600' }}>
            {formatShort(due)} · {formatLong(due)}
          </Text>
        </Pressable>
        <Row style={{ flexWrap: 'wrap', marginTop: 10 }}>
          <Chip label="Amanhã" onPress={() => setDue(addDays(todayKey(), 1))} />
          <Chip label="Em 3 dias" onPress={() => setDue(addDays(todayKey(), 3))} />
          <Chip label="Em 1 semana" onPress={() => setDue(addDays(todayKey(), 7))} />
          <Chip label="Em 2 semanas" onPress={() => setDue(addDays(todayKey(), 14))} />
        </Row>
        {iosPicker && (
          <DateTimePicker
            value={fromKey(due)}
            mode="date"
            display="inline"
            onChange={(e, date) => {
              if (date) setDue(toKey(date));
              setIosPicker(false);
            }}
          />
        )}
      </Card>

      <Card>
        <Label>Matéria</Label>
        {data.subjects.length === 0 ? (
          <Muted>Cadastre matérias na aba Matérias para vincular.</Muted>
        ) : (
          <Row style={{ flexWrap: 'wrap' }}>
            <Chip label="Geral" active={!subjectId} onPress={() => setSubjectId(null)} />
            {data.subjects.map((s) => (
              <Chip
                key={s.id}
                label={s.name}
                active={subjectId === s.id}
                onPress={() => {
                  setSubjectId(s.id);
                  setAssessmentId(null);
                }}
              />
            ))}
          </Row>
        )}
        {assessments.length > 0 && (
          <View style={{ marginTop: 8 }}>
            <Label>Vincular a uma avaliação (opcional)</Label>
            <Row style={{ flexWrap: 'wrap' }}>
              <Chip label="Nenhuma" active={!assessmentId} onPress={() => setAssessmentId(null)} />
              {assessments.map((a) => (
                <Chip key={a.id} label={a.label} active={assessmentId === a.id} onPress={() => setAssessmentId(a.id)} />
              ))}
            </Row>
          </View>
        )}
      </Card>

      <Card>
        <Row style={{ justifyContent: 'space-between' }}>
          <View style={{ flex: 1, paddingRight: 12 }}>
            <Text style={{ fontSize: 16, fontWeight: '700', color: t.text }}>Lembrete na véspera</Text>
            <Muted style={{ fontSize: 13 }}>Notificação no dia anterior, às 18:00.</Muted>
          </View>
          <Switch value={remind} onValueChange={setRemind} trackColor={{ true: t.primary }} thumbColor="#fff" />
        </Row>
      </Card>

      <Button title={saving ? 'Salvando…' : 'Salvar prazo'} icon="checkmark" onPress={save} disabled={saving} />
      {existing ? <Button title="Excluir prazo" icon="trash-outline" variant="danger" onPress={remove} style={{ marginTop: 10 }} /> : null}
    </Screen>
  );
}

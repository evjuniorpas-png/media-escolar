import React, { useState } from 'react';
import { Pressable, Text } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import Screen from '../../components/Screen';
import TaskRow from '../../components/TaskRow';
import { Button, Card, Empty, H2, Muted, Row } from '../../components/ui';
import { useData } from '../../lib/store';
import { useTheme } from '../../lib/theme';
import { upcomingTasks } from '../../lib/summary';
import { toggleTask } from '../../lib/taskActions';
import { daysUntil } from '../../lib/dates';

export default function Prazos() {
  const { data, update } = useData();
  const router = useRouter();
  const t = useTheme();
  const [showDone, setShowDone] = useState(false);
  const pending = upcomingTasks(data.tasks);
  const overdue = pending.filter((x) => daysUntil(x.due) < 0);
  const week = pending.filter((x) => daysUntil(x.due) >= 0 && daysUntil(x.due) <= 7);
  const later = pending.filter((x) => daysUntil(x.due) > 7);
  const done = data.tasks.filter((x) => x.done).sort((a, b) => (a.due < b.due ? 1 : -1));
  const subjectName = (id) => (data.subjects.find((s) => s.id === id) || {}).name;
  const open = (task) => router.push({ pathname: '/prazo-form', params: { id: task.id } });

  const Section = ({ title, list, color }) =>
    list.length ? (
      <Card>
        <Text style={{ fontSize: 13, fontWeight: '800', color: color || t.muted, marginBottom: 2 }}>
          {title.toUpperCase()} · {list.length}
        </Text>
        {list.map((task) => (
          <TaskRow key={task.id} task={task} subjectName={subjectName(task.subjectId)} onToggle={() => toggleTask(data, update, task)} onPress={() => open(task)} />
        ))}
      </Card>
    ) : null;

  return (
    <Screen
      bannerScreen="prazos"
      footer={
        <Button title="Novo prazo ou trabalho" icon="add" onPress={() => router.push('/prazo-form')} style={{ margin: 12, marginBottom: 8 }} />
      }
    >
      {pending.length === 0 && done.length === 0 ? (
        <Empty icon="calendar-outline" title="Sem prazos cadastrados" text="Cadastre provas, trabalhos e entregas. Avisamos você na véspera, às 18h." />
      ) : (
        <>
          {pending.length === 0 && <Muted style={{ textAlign: 'center', marginVertical: 16 }}>Tudo em dia! 🎉</Muted>}
          <Section title="Atrasados" list={overdue} color={t.danger} />
          <Section title="Próximos 7 dias" list={week} color={t.primary} />
          <Section title="Mais adiante" list={later} />
          {done.length > 0 && (
            <Pressable onPress={() => setShowDone(!showDone)} style={{ paddingVertical: 10 }}>
              <Row>
                <Ionicons name={showDone ? 'chevron-down' : 'chevron-forward'} size={18} color={t.muted} />
                <H2 style={{ fontSize: 15, marginLeft: 4, color: t.muted }}>Concluídos ({done.length})</H2>
              </Row>
            </Pressable>
          )}
          {showDone && <Section title="Concluídos" list={done} color={t.success} />}
        </>
      )}
    </Screen>
  );
}

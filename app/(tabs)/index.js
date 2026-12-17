import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import Screen from '../../components/Screen';
import SubjectCard from '../../components/SubjectCard';
import TaskRow from '../../components/TaskRow';
import { Button, Card, Empty, H2, Muted, Row } from '../../components/ui';
import { useData } from '../../lib/store';
import { useTheme } from '../../lib/theme';
import { fmt, SYSTEMS, STATUS_INFO } from '../../lib/calc';
import { subjectSummary, upcomingTasks } from '../../lib/summary';
import { toggleTask } from '../../lib/taskActions';

export default function Resumo() {
  const { data, update } = useData();
  const router = useRouter();
  const t = useTheme();
  const { settings, subjects } = data;
  const summaries = subjects.map((s) => subjectSummary(settings, s));
  const counts = { aprovado: 0, andamento: 0, recuperacao: 0, reprovado: 0 };
  summaries.forEach((s) => {
    if (counts[s.status] !== undefined) counts[s.status]++;
  });
  const withAvg = summaries.filter((s) => s.year.value !== null);
  const overall = withAvg.length ? withAvg.reduce((a, s) => a + s.year.value, 0) / withAvg.length : null;
  const next = upcomingTasks(data.tasks, 3);
  const subjectName = (id) => (subjects.find((s) => s.id === id) || {}).name;

  return (
    <Screen bannerScreen="resumo">
      <View style={{ backgroundColor: t.primary, borderRadius: 20, padding: 18, marginBottom: 14 }}>
        <Text style={{ color: '#E9E6FF', fontSize: 13, fontWeight: '600' }}>
          Ano letivo · {SYSTEMS[settings.system].plural} · Média mínima {fmt(settings.passing)}
        </Text>
        <Row style={{ marginTop: 8, alignItems: 'flex-end' }}>
          <Text style={{ color: '#fff', fontSize: 40, fontWeight: '800' }}>{overall === null ? '—' : fmt(overall, 1)}</Text>
          <Text style={{ color: '#E9E6FF', marginLeft: 8, marginBottom: 8 }}>média geral</Text>
        </Row>
        <Row style={{ marginTop: 10, flexWrap: 'wrap' }}>
          {Object.keys(counts).map((k) => (
            <View key={k} style={{ backgroundColor: 'rgba(255,255,255,0.16)', borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4, marginRight: 6, marginBottom: 6 }}>
              <Text style={{ color: '#fff', fontSize: 12, fontWeight: '700' }}>
                {counts[k]} {STATUS_INFO[k].label}
              </Text>
            </View>
          ))}
        </Row>
      </View>

      {subjects.length === 0 ? (
        <Card>
          <Empty icon="book-outline" title="Comece pelas suas matérias" text="Adicione as matérias do ano e lance as notas de cada bimestre, trimestre ou semestre.">
            <Button title="Adicionar matérias" icon="add" onPress={() => router.push('/materias')} style={{ marginTop: 16 }} />
          </Empty>
        </Card>
      ) : (
        <>
          <Row style={{ justifyContent: 'space-between', marginBottom: 8 }}>
            <H2>Matérias</H2>
            <Pressable onPress={() => router.push('/boletim')} hitSlop={8}>
              <Row>
                <Ionicons name="document-text-outline" size={16} color={t.primary} />
                <Text style={{ color: t.primary, fontWeight: '700', marginLeft: 4 }}>Boletim do ano</Text>
              </Row>
            </Pressable>
          </Row>
          {subjects.map((s) => (
            <SubjectCard key={s.id} subject={s} settings={settings} onPress={() => router.push(`/materia/${s.id}`)} />
          ))}
        </>
      )}

      <Card style={{ marginTop: 6 }}>
        <Row style={{ justifyContent: 'space-between', marginBottom: 4 }}>
          <H2>Próximos prazos</H2>
          <Pressable onPress={() => router.push('/prazos')} hitSlop={8}>
            <Text style={{ color: t.primary, fontWeight: '700' }}>Ver todos</Text>
          </Pressable>
        </Row>
        {next.length === 0 ? (
          <Muted style={{ marginVertical: 8 }}>Nenhum prazo pendente. Cadastre provas e trabalhos na aba Prazos.</Muted>
        ) : (
          next.map((task) => (
            <TaskRow
              key={task.id}
              task={task}
              subjectName={subjectName(task.subjectId)}
              onToggle={() => toggleTask(data, update, task)}
              onPress={() => router.push({ pathname: '/prazo-form', params: { id: task.id } })}
            />
          ))
        )}
        <Button title="Novo prazo" icon="add" variant="soft" small style={{ marginTop: 12 }} onPress={() => router.push('/prazo-form')} />
      </Card>
    </Screen>
  );
}

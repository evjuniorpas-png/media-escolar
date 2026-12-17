import React, { useState } from 'react';
import { Alert, Pressable, Text, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import Screen from '../../components/Screen';
import SubjectCard from '../../components/SubjectCard';
import { Button, Card, Chip, Empty, H2, Input, Muted, Row } from '../../components/ui';
import { useData } from '../../lib/store';
import { useTheme } from '../../lib/theme';
import { newSubject, SUBJECT_SUGGESTIONS } from '../../lib/schema';

export default function Materias() {
  const { data, update } = useData();
  const router = useRouter();
  const t = useTheme();
  const [name, setName] = useState('');
  const [error, setError] = useState('');
  const [editingId, setEditingId] = useState(null);
  const [editName, setEditName] = useState('');

  const exists = (n, exceptId) =>
    data.subjects.some((s) => s.id !== exceptId && s.name.trim().toLowerCase() === n.trim().toLowerCase());

  const add = (raw) => {
    const n = (raw || '').trim();
    if (!n) return setError('Digite o nome da matéria.');
    if (n.length > 40) return setError('Use no máximo 40 caracteres.');
    if (exists(n)) return setError('Essa matéria já existe.');
    update((d) => {
      d.subjects.push(newSubject(n, d.settings.system));
    });
    setName('');
    setError('');
    return null;
  };

  const saveRename = (id) => {
    const n = editName.trim();
    if (!n) return Alert.alert('Nome vazio', 'Digite um nome para a matéria.');
    if (exists(n, id)) return Alert.alert('Nome repetido', 'Já existe uma matéria com esse nome.');
    update((d) => {
      const s = d.subjects.find((x) => x.id === id);
      if (s) s.name = n.slice(0, 40);
    });
    setEditingId(null);
    return null;
  };

  const remove = (s) => {
    Alert.alert('Remover matéria', `Remover "${s.name}" e todas as notas dela? Esta ação não pode ser desfeita.`, [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Remover',
        style: 'destructive',
        onPress: () =>
          update((d) => {
            d.subjects = d.subjects.filter((x) => x.id !== s.id);
            d.tasks.forEach((tk) => {
              if (tk.subjectId === s.id) {
                tk.subjectId = null;
                tk.assessmentId = null;
              }
            });
          }),
      },
    ]);
  };

  const suggestions = SUBJECT_SUGGESTIONS.filter((s) => !exists(s));

  return (
    <Screen bannerScreen="materias">
      <Card>
        <H2 style={{ marginBottom: 10 }}>Adicionar matéria</H2>
        <Row style={{ alignItems: 'flex-start' }}>
          <Input
            style={{ flex: 1, marginRight: 8, marginBottom: 0 }}
            placeholder="Ex.: Química"
            value={name}
            onChangeText={(v) => {
              setName(v);
              if (error) setError('');
            }}
            onSubmitEditing={() => add(name)}
            returnKeyType="done"
            maxLength={40}
            error={error}
          />
          <Button title="Adicionar" onPress={() => add(name)} style={{ paddingVertical: 12 }} />
        </Row>
        {suggestions.length > 0 && (
          <>
            <Muted style={{ marginTop: 14, marginBottom: 8, fontSize: 13 }}>Adição rápida:</Muted>
            <Row style={{ flexWrap: 'wrap' }}>
              {suggestions.map((s) => (
                <Chip key={s} label={s} icon="add" onPress={() => add(s)} />
              ))}
            </Row>
          </>
        )}
      </Card>

      {data.subjects.length === 0 ? (
        <Empty icon="library-outline" title="Nenhuma matéria ainda" text="Use a adição rápida acima ou digite o nome de uma matéria." />
      ) : (
        <>
          <H2 style={{ marginVertical: 8 }}>Suas matérias ({data.subjects.length})</H2>
          {data.subjects.map((s) =>
            editingId === s.id ? (
              <Card key={s.id}>
                <TextInput
                  value={editName}
                  onChangeText={setEditName}
                  autoFocus
                  maxLength={40}
                  onSubmitEditing={() => saveRename(s.id)}
                  style={{ borderWidth: 1.5, borderColor: t.primary, borderRadius: 12, padding: 10, fontSize: 16, color: t.text }}
                />
                <Row style={{ marginTop: 10 }}>
                  <Button title="Salvar" small onPress={() => saveRename(s.id)} style={{ marginRight: 8 }} />
                  <Button title="Cancelar" small variant="ghost" onPress={() => setEditingId(null)} />
                </Row>
              </Card>
            ) : (
              <SubjectCard
                key={s.id}
                subject={s}
                settings={data.settings}
                onPress={() => router.push(`/materia/${s.id}`)}
                right={
                  <View style={{ flexDirection: 'row' }}>
                    <Pressable
                      hitSlop={8}
                      onPress={() => {
                        setEditingId(s.id);
                        setEditName(s.name);
                      }}
                      style={{ padding: 6 }}
                      accessibilityLabel={`Renomear ${s.name}`}
                    >
                      <Ionicons name="pencil" size={20} color={t.muted} />
                    </Pressable>
                    <Pressable hitSlop={8} onPress={() => remove(s)} style={{ padding: 6 }} accessibilityLabel={`Remover ${s.name}`}>
                      <Ionicons name="trash-outline" size={20} color={t.danger} />
                    </Pressable>
                  </View>
                }
              />
            ),
          )}
          <Text style={{ color: t.muted, fontSize: 12, textAlign: 'center', marginTop: 6 }}>
            Toque numa matéria para lançar as avaliações de cada período.
          </Text>
        </>
      )}
    </Screen>
  );
}

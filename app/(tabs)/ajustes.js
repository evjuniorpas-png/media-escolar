import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Linking, Pressable, Share, Switch, Text, View } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import Constants from 'expo-constants';
import { Ionicons } from '@expo/vector-icons';
import Screen from '../../components/Screen';
import { Button, Card, H2, Input, Label, Muted, NumInput, Row, Segmented } from '../../components/ui';
import { useData } from '../../lib/store';
import { THEMES, useTheme } from '../../lib/theme';
import { useAds } from '../../lib/useAds';
import { grantAdFree, grantThemes, showPrivacyOptions, showRewarded } from '../../lib/ads';
import { fmt, parseNum, periodCount, periodShort, SYSTEMS } from '../../lib/calc';
import { defaultData, exportJSON, lostOnResize, migrate, resizePeriods } from '../../lib/schema';
import { cancelAllReminders } from '../../lib/notifications';
import { CONTACT_EMAIL, PRIVACY_URL } from '../../lib/config';

function untilText(ts) {
  const d = new Date(ts);
  const p = (n) => String(n).padStart(2, '0');
  return `${p(d.getDate())}/${p(d.getMonth() + 1)} às ${p(d.getHours())}:${p(d.getMinutes())}`;
}

/** Campo numérico que só grava ao terminar de digitar (blur/OK). */
function CommitNum({ label, value, onCommit, min = 0, max = 10, style }) {
  const [text, setText] = useState(fmt(value));
  const [error, setError] = useState('');
  useEffect(() => setText(fmt(value)), [value]);
  const commit = () => {
    const n = parseNum(text);
    if (!Number.isFinite(n) || n < min || n > max) {
      setError(`Use um número entre ${fmt(min)} e ${fmt(max)}.`);
      return;
    }
    setError('');
    if (n !== value) onCommit(n);
  };
  return <NumInput label={label} value={text} onChangeText={setText} onEndEditing={commit} onSubmitEditing={commit} error={error} style={style} />;
}

export default function Ajustes() {
  const { data, update, replaceAll } = useData();
  const t = useTheme();
  const ads = useAds();
  const s = data.settings;
  const n = periodCount(s.system);
  const [busy, setBusy] = useState(null);
  const [importText, setImportText] = useState('');

  const setSetting = (k, v) =>
    update((d) => {
      d.settings[k] = v;
    });

  const changeSystem = (system) => {
    if (system === s.system) return;
    const newN = periodCount(system);
    const apply = () =>
      update((d) => {
        d.settings.system = system;
        d.settings.periodWeights = Array.from({ length: newN }, (_, i) => d.settings.periodWeights[i] || 1);
        d.subjects.forEach((sub) => {
          sub.periods = resizePeriods(sub.periods, newN);
        });
      });
    const lost = lostOnResize(data, newN);
    if (lost > 0) {
      Alert.alert(
        'Mudar sistema',
        `Ao mudar para ${SYSTEMS[system].plural.toLowerCase()}, ${lost} avaliação(ões) dos últimos períodos serão apagadas. Continuar?`,
        [
          { text: 'Cancelar', style: 'cancel' },
          { text: 'Mudar', style: 'destructive', onPress: apply },
        ],
      );
    } else apply();
  };

  const runReward = async (kind) => {
    setBusy(kind);
    const r = await showRewarded();
    setBusy(null);
    if (!r.granted) {
      Alert.alert('Recompensa não liberada', 'É preciso assistir o anúncio até o fim para ganhar a recompensa.');
      return false;
    }
    return true;
  };

  const rewardAdFree = async () => {
    if (await runReward('adfree')) {
      const until = await grantAdFree();
      Alert.alert('Pronto! 🎉', `Sem anúncios até ${untilText(until)}.`);
    }
  };

  const rewardThemes = async (themeKey) => {
    if (await runReward('themes')) {
      const until = await grantThemes();
      if (themeKey) setSetting('theme', themeKey);
      Alert.alert('Temas liberados! 🎨', `Todos os temas estão liberados até ${untilText(until)}.`);
    }
  };

  const pickTheme = (key) => {
    if (THEMES[key].premium && !ads.themesUnlocked) {
      Alert.alert('Tema extra', 'Assista a um anúncio curto para liberar todos os temas por 7 dias.', [
        { text: 'Agora não', style: 'cancel' },
        { text: 'Assistir anúncio', onPress: () => rewardThemes(key) },
      ]);
      return;
    }
    setSetting('theme', key);
  };

  const exportBackup = async () => {
    try {
      await Share.share({ message: exportJSON(data), title: 'Backup — Média Escolar' });
    } catch (e) {
      Alert.alert('Erro', 'Não foi possível compartilhar o backup.');
    }
  };
  const copyBackup = async () => {
    await Clipboard.setStringAsync(exportJSON(data));
    Alert.alert('Copiado', 'O backup foi copiado. Cole em um lugar seguro (e-mail, notas, WhatsApp para você mesmo).');
  };
  const pasteBackup = async () => {
    const txt = await Clipboard.getStringAsync();
    setImportText(txt || '');
  };
  const importBackup = () => {
    let next;
    try {
      next = migrate(importText.trim());
    } catch (e) {
      Alert.alert('Backup inválido', e.message);
      return;
    }
    Alert.alert(
      'Importar backup',
      `Substituir seus dados atuais por ${next.subjects.length} matéria(s) e ${next.tasks.length} prazo(s) do backup?`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Importar',
          style: 'destructive',
          onPress: async () => {
            await cancelAllReminders();
            replaceAll(next);
            setImportText('');
            Alert.alert('Importado', 'Dados restaurados. Lembretes antigos foram cancelados; edite um prazo para reagendar.');
          },
        },
      ],
    );
  };

  const clearAll = () => {
    Alert.alert('Apagar todos os dados', 'Matérias, notas e prazos serão apagados deste aparelho. Esta ação não pode ser desfeita.', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Apagar tudo',
        style: 'destructive',
        onPress: async () => {
          await cancelAllReminders();
          replaceAll(defaultData());
        },
      },
    ]);
  };

  return (
    <Screen>
      <Card>
        <H2 style={{ marginBottom: 10 }}>Ano letivo</H2>
        <Label>Sistema de períodos</Label>
        <Segmented
          options={Object.keys(SYSTEMS).map((k) => ({ value: k, label: SYSTEMS[k].label }))}
          value={s.system}
          onChange={changeSystem}
          style={{ marginBottom: 14 }}
        />
        <CommitNum label="Média mínima para aprovação" value={s.passing} onCommit={(v) => setSetting('passing', v)} />
        <Row style={{ justifyContent: 'space-between', marginBottom: 8 }}>
          <View style={{ flex: 1, paddingRight: 12 }}>
            <Text style={{ fontSize: 15, fontWeight: '700', color: t.text }}>Recuperação</Text>
            <Muted style={{ fontSize: 12 }}>Abaixo da média mínima, mas acima da nota de corte → Recuperação.</Muted>
          </View>
          <Switch value={s.recoveryEnabled} onValueChange={(v) => setSetting('recoveryEnabled', v)} trackColor={{ true: t.primary }} thumbColor="#fff" />
        </Row>
        {s.recoveryEnabled && (
          <CommitNum label="Nota de corte da recuperação" value={s.recoveryFloor} max={s.passing} onCommit={(v) => setSetting('recoveryFloor', v)} />
        )}
        <Label>Cálculo da média anual</Label>
        <Segmented
          options={[
            { value: 'simple', label: 'Média simples' },
            { value: 'weighted', label: 'Com pesos' },
          ]}
          value={s.yearMode}
          onChange={(v) => setSetting('yearMode', v)}
          style={{ marginBottom: 10 }}
        />
        {s.yearMode === 'weighted' && (
          <Row style={{ flexWrap: 'wrap' }}>
            {Array.from({ length: n }, (_, i) => (
              <CommitNum
                key={`${s.system}-${i}`}
                label={`Peso ${periodShort(s.system, i)}`}
                value={s.periodWeights[i] || 1}
                min={0.1}
                max={100}
                onCommit={(v) =>
                  update((d) => {
                    d.settings.periodWeights[i] = v;
                  })
                }
                style={{ width: '48%', marginRight: i % 2 === 0 ? '4%' : 0 }}
              />
            ))}
          </Row>
        )}
      </Card>

      <Card>
        <H2 style={{ marginBottom: 10 }}>Tema de cores</H2>
        <Row style={{ flexWrap: 'wrap' }}>
          {Object.keys(THEMES).map((k) => {
            const th = THEMES[k];
            const locked = th.premium && !ads.themesUnlocked;
            const active = t.key === k;
            return (
              <Pressable key={k} onPress={() => pickTheme(k)} style={{ alignItems: 'center', width: '25%', marginBottom: 12 }}>
                <View
                  style={{
                    width: 46,
                    height: 46,
                    borderRadius: 23,
                    backgroundColor: th.primary,
                    alignItems: 'center',
                    justifyContent: 'center',
                    borderWidth: active ? 3 : 0,
                    borderColor: th.accent,
                  }}
                >
                  {locked ? <Ionicons name="lock-closed" size={18} color="#fff" /> : active ? <Ionicons name="checkmark" size={22} color="#fff" /> : null}
                </View>
                <Text style={{ fontSize: 12, marginTop: 4, color: t.muted }}>{th.name}</Text>
              </Pressable>
            );
          })}
        </Row>
        {ads.themesUnlocked ? (
          <Muted style={{ fontSize: 12 }}>Temas extras liberados até {untilText(ads.themesUntil)}.</Muted>
        ) : (
          <Button title="Assistir anúncio para liberar temas (7 dias)" icon="color-palette-outline" variant="soft" small onPress={() => rewardThemes(null)} disabled={!!busy} />
        )}
      </Card>

      <Card>
        <H2 style={{ marginBottom: 6 }}>Sem anúncios</H2>
        {ads.adFree ? (
          <Row>
            <Ionicons name="checkmark-circle" size={20} color={t.success} />
            <Text style={{ marginLeft: 6, color: t.text, fontWeight: '600' }}>Sem anúncios até {untilText(ads.adFreeUntil)}</Text>
          </Row>
        ) : (
          <>
            <Muted style={{ fontSize: 13, marginBottom: 10 }}>Assista a um anúncio curto e use o app por 24 horas sem banners nem anúncios em tela cheia.</Muted>
            <Button title="Assistir anúncio para ficar 24h sem anúncios" icon="play-circle-outline" variant="accent" onPress={rewardAdFree} disabled={!!busy} />
          </>
        )}
        {busy && (
          <Row style={{ marginTop: 10 }}>
            <ActivityIndicator color={t.primary} />
            <Muted style={{ marginLeft: 8 }}>Carregando anúncio…</Muted>
          </Row>
        )}
        {ads.privacyOptionsRequired && (
          <Button title="Privacidade dos anúncios" icon="shield-checkmark-outline" variant="ghost" small onPress={showPrivacyOptions} style={{ marginTop: 10 }} />
        )}
      </Card>

      <Card>
        <H2 style={{ marginBottom: 6 }}>Backup</H2>
        <Muted style={{ fontSize: 13, marginBottom: 10 }}>Seus dados ficam só neste aparelho. Exporte um backup para trocar de celular ou não perder nada.</Muted>
        <Row>
          <Button title="Compartilhar" icon="share-outline" variant="soft" small onPress={exportBackup} style={{ flex: 1, marginRight: 8 }} />
          <Button title="Copiar" icon="copy-outline" variant="soft" small onPress={copyBackup} style={{ flex: 1 }} />
        </Row>
        <Input
          label="Restaurar backup (cole o texto abaixo)"
          value={importText}
          onChangeText={setImportText}
          multiline
          numberOfLines={4}
          placeholder='{"version":1, ...}'
          style={{ marginTop: 14 }}
          inputStyle={{ minHeight: 90, textAlignVertical: 'top', fontSize: 12 }}
          autoCorrect={false}
          autoCapitalize="none"
        />
        <Row>
          <Button title="Colar" icon="clipboard-outline" variant="ghost" small onPress={pasteBackup} style={{ flex: 1, marginRight: 8 }} />
          <Button title="Importar" icon="download-outline" small onPress={importBackup} disabled={!importText.trim()} style={{ flex: 1 }} />
        </Row>
      </Card>

      <Card>
        <H2 style={{ marginBottom: 10 }}>Dados</H2>
        <Button title="Apagar todos os dados" icon="trash-outline" variant="danger" onPress={clearAll} />
      </Card>

      <View style={{ alignItems: 'center', marginTop: 4 }}>
        <Pressable onPress={() => Linking.openURL(PRIVACY_URL)} hitSlop={8}>
          <Text style={{ color: t.primary, fontWeight: '600' }}>Política de privacidade</Text>
        </Pressable>
        <Pressable onPress={() => Linking.openURL(`mailto:${CONTACT_EMAIL}?subject=M%C3%A9dia%20Escolar`)} hitSlop={8} style={{ marginTop: 8 }}>
          <Text style={{ color: t.primary, fontWeight: '600' }}>Fale conosco</Text>
        </Pressable>
        <Muted style={{ fontSize: 12, marginTop: 8 }}>Média Escolar v{(Constants.expoConfig && Constants.expoConfig.version) || '1.0.0'}</Muted>
      </View>
    </Screen>
  );
}

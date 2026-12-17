import React, { useState } from 'react';
import { Keyboard, Text, View } from 'react-native';
import Screen from '../../components/Screen';
import { Button, Card, Chip, H2, Muted, NumInput, Row, Segmented } from '../../components/ui';
import { useTheme } from '../../lib/theme';
import { recordNaturalBreak } from '../../lib/ads';
import { fmt, parseNum, percent, ruleOfThree } from '../../lib/calc';

const PCT_MODES = [
  { value: 'de', label: 'X% de Y', a: 'Porcentagem (X%)', b: 'Valor (Y)', ph: ['15', '200'] },
  { value: 'aumento', label: 'Aumento', a: 'Aumento (%)', b: 'Valor inicial', ph: ['10', '50'] },
  { value: 'desconto', label: 'Desconto', a: 'Desconto (%)', b: 'Preço original', ph: ['20', '80'] },
  { value: 'variacao', label: 'Variação', a: 'Valor inicial (A)', b: 'Valor final (B)', ph: ['50', '75'] },
  { value: 'quanto', label: 'A é ?% de B', a: 'Parte (A)', b: 'Total (B)', ph: ['30', '120'] },
];

function ResultBox({ result }) {
  const t = useTheme();
  if (!result) return null;
  if (result.error) {
    return (
      <View style={{ backgroundColor: '#FEE2E2', borderRadius: 12, padding: 12, marginTop: 12 }}>
        <Text style={{ color: t.danger, fontWeight: '600' }}>{result.error}</Text>
      </View>
    );
  }
  return (
    <View style={{ backgroundColor: t.soft, borderRadius: 14, padding: 14, marginTop: 12 }}>
      <Text style={{ color: t.primaryDark, fontSize: 13, fontWeight: '700' }}>RESULTADO</Text>
      <Text style={{ color: t.text, fontSize: 26, fontWeight: '800', marginVertical: 4 }}>{result.headline}</Text>
      {result.steps.map((s, i) => (
        <Text key={i} style={{ color: t.muted, fontSize: 13, marginTop: 2 }}>
          {i + 1}. {s}
        </Text>
      ))}
    </View>
  );
}

function RegraDeTres() {
  const [inverse, setInverse] = useState(false);
  const [a, setA] = useState('');
  const [b, setB] = useState('');
  const [c, setC] = useState('');
  const [result, setResult] = useState(null);
  const clear = () => setResult(null);

  const calc = () => {
    Keyboard.dismiss();
    const r = ruleOfThree(parseNum(a), parseNum(b), parseNum(c), inverse);
    if (r.error) return setResult({ error: r.error });
    setResult({ headline: `x = ${fmt(r.x, 4)}`, steps: r.steps });
    recordNaturalBreak();
    return null;
  };

  return (
    <Card>
      <H2>Regra de três simples</H2>
      <Muted style={{ fontSize: 13, marginTop: 2, marginBottom: 10 }}>
        {inverse ? 'Inversa: quando uma grandeza aumenta, a outra diminui (ex.: velocidade × tempo).' : 'Direta: as duas grandezas aumentam juntas (ex.: quantidade × preço).'}
      </Muted>
      <Segmented
        options={[
          { value: false, label: 'Direta' },
          { value: true, label: 'Inversa' },
        ]}
        value={inverse}
        onChange={(v) => {
          setInverse(v);
          clear();
        }}
        style={{ marginBottom: 12 }}
      />
      <Row>
        <NumInput label="A" value={a} onChangeText={(v) => { setA(v); clear(); }} placeholder="2" style={{ flex: 1, marginRight: 8 }} />
        <Text style={{ marginHorizontal: 4, marginTop: 10, fontSize: 18 }}>→</Text>
        <NumInput label="B" value={b} onChangeText={(v) => { setB(v); clear(); }} placeholder="10" style={{ flex: 1, marginLeft: 8 }} />
      </Row>
      <Row>
        <NumInput label="C" value={c} onChangeText={(v) => { setC(v); clear(); }} placeholder="5" style={{ flex: 1, marginRight: 8 }} />
        <Text style={{ marginHorizontal: 4, marginTop: 10, fontSize: 18 }}>→</Text>
        <View style={{ flex: 1, marginLeft: 8, marginBottom: 12, justifyContent: 'flex-end' }}>
          <Text style={{ fontSize: 22, fontWeight: '800', textAlign: 'center', paddingVertical: 10 }}>x</Text>
        </View>
      </Row>
      <Button title="Calcular x" icon="calculator" onPress={calc} />
      <ResultBox result={result} />
    </Card>
  );
}

function Porcentagem() {
  const [mode, setMode] = useState('de');
  const [p, setP] = useState('');
  const [q, setQ] = useState('');
  const [result, setResult] = useState(null);
  const cfg = PCT_MODES.find((m) => m.value === mode);

  const calc = () => {
    Keyboard.dismiss();
    const r = percent(mode, parseNum(p), parseNum(q));
    if (r.error) return setResult({ error: r.error });
    setResult({ headline: r.text, steps: r.steps });
    recordNaturalBreak();
    return null;
  };

  return (
    <Card>
      <H2>Porcentagem</H2>
      <Row style={{ flexWrap: 'wrap', marginTop: 10 }}>
        {PCT_MODES.map((m) => (
          <Chip
            key={m.value}
            label={m.label}
            active={mode === m.value}
            onPress={() => {
              setMode(m.value);
              setResult(null);
            }}
          />
        ))}
      </Row>
      <Row style={{ marginTop: 6 }}>
        <NumInput label={cfg.a} value={p} onChangeText={(v) => { setP(v); setResult(null); }} placeholder={cfg.ph[0]} style={{ flex: 1, marginRight: 8 }} />
        <NumInput label={cfg.b} value={q} onChangeText={(v) => { setQ(v); setResult(null); }} placeholder={cfg.ph[1]} style={{ flex: 1 }} />
      </Row>
      <Button title="Calcular" icon="calculator" onPress={calc} />
      <ResultBox result={result} />
    </Card>
  );
}

export default function Ferramentas() {
  const [tool, setTool] = useState('r3');
  return (
    <Screen bannerScreen="ferramentas">
      <Segmented
        options={[
          { value: 'r3', label: 'Regra de três' },
          { value: 'pct', label: 'Porcentagem' },
        ]}
        value={tool}
        onChange={setTool}
        style={{ marginBottom: 12 }}
      />
      {tool === 'r3' ? <RegraDeTres /> : <Porcentagem />}
      <Muted style={{ textAlign: 'center', fontSize: 12 }}>Aceita vírgula ou ponto nos números.</Muted>
    </Screen>
  );
}

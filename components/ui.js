import React from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../lib/theme';
import { STATUS_INFO } from '../lib/calc';

export function Card({ children, style }) {
  const t = useTheme();
  return <View style={[styles.card, { backgroundColor: t.card, borderColor: t.border }, style]}>{children}</View>;
}

export function H1({ children, style }) {
  const t = useTheme();
  return <Text style={[styles.h1, { color: t.text }, style]}>{children}</Text>;
}

export function H2({ children, style }) {
  const t = useTheme();
  return <Text style={[styles.h2, { color: t.text }, style]}>{children}</Text>;
}

export function Muted({ children, style, numberOfLines }) {
  const t = useTheme();
  return (
    <Text numberOfLines={numberOfLines} style={[styles.muted, { color: t.muted }, style]}>
      {children}
    </Text>
  );
}

export function Label({ children }) {
  const t = useTheme();
  return <Text style={[styles.label, { color: t.muted }]}>{children}</Text>;
}

export function Input({ label, style, inputStyle, error, ...props }) {
  const t = useTheme();
  return (
    <View style={[{ marginBottom: 12 }, style]}>
      {label ? <Label>{label}</Label> : null}
      <TextInput
        placeholderTextColor="#94A3B8"
        {...props}
        style={[
          styles.input,
          { borderColor: error ? t.danger : t.border, color: t.text, backgroundColor: '#FBFCFE' },
          inputStyle,
        ]}
      />
      {error ? <Text style={[styles.error, { color: t.danger }]}>{error}</Text> : null}
    </View>
  );
}

/** Campo numérico: aceita vírgula ou ponto. */
export function NumInput(props) {
  return <Input keyboardType="decimal-pad" inputMode="decimal" maxLength={12} {...props} />;
}

export function Button({ title, onPress, variant = 'primary', icon, disabled, style, small }) {
  const t = useTheme();
  const bg = {
    primary: t.primary,
    soft: t.soft,
    danger: '#FEE2E2',
    ghost: 'transparent',
    accent: t.accent,
  }[variant];
  const fg = {
    primary: '#FFFFFF',
    soft: t.primaryDark,
    danger: t.danger,
    ghost: t.primary,
    accent: '#1F1300',
  }[variant];
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      style={({ pressed }) => [
        styles.btn,
        small && styles.btnSmall,
        { backgroundColor: bg, opacity: disabled ? 0.5 : pressed ? 0.85 : 1 },
        variant === 'ghost' && { borderWidth: 1, borderColor: t.border },
        style,
      ]}
    >
      {icon ? <Ionicons name={icon} size={small ? 16 : 18} color={fg} style={{ marginRight: 8 }} /> : null}
      <Text style={[styles.btnText, small && { fontSize: 14 }, { color: fg }]}>{title}</Text>
    </Pressable>
  );
}

export function Segmented({ options, value, onChange, style }) {
  const t = useTheme();
  return (
    <View style={[styles.seg, { backgroundColor: '#EEF1F6' }, style]}>
      {options.map((o) => {
        const active = o.value === value;
        return (
          <Pressable
            key={String(o.value)}
            onPress={() => onChange(o.value)}
            style={[styles.segItem, active && { backgroundColor: t.card, elevation: 2 }]}
            accessibilityRole="button"
            accessibilityState={{ selected: active }}
          >
            <Text numberOfLines={1} style={[styles.segText, { color: active ? t.primary : t.muted }]}>
              {o.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function Chip({ label, onPress, active, icon, style }) {
  const t = useTheme();
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.chip,
        { backgroundColor: active ? t.primary : t.soft, opacity: pressed ? 0.8 : 1 },
        style,
      ]}
    >
      {icon ? <Ionicons name={icon} size={14} color={active ? '#fff' : t.primaryDark} style={{ marginRight: 4 }} /> : null}
      <Text style={{ color: active ? '#fff' : t.primaryDark, fontWeight: '600', fontSize: 13 }}>{label}</Text>
    </Pressable>
  );
}

export function StatusBadge({ status, style }) {
  const info = STATUS_INFO[status] || STATUS_INFO['sem-notas'];
  return (
    <View style={[styles.badge, { backgroundColor: info.bg }, style]}>
      <Text style={{ color: info.color, fontWeight: '700', fontSize: 12 }}>{info.label}</Text>
    </View>
  );
}

export function Row({ children, style }) {
  return <View style={[{ flexDirection: 'row', alignItems: 'center' }, style]}>{children}</View>;
}

export function Empty({ icon = 'sparkles-outline', title, text, children }) {
  const t = useTheme();
  return (
    <View style={{ alignItems: 'center', paddingVertical: 28, paddingHorizontal: 16 }}>
      <View style={[styles.emptyIcon, { backgroundColor: t.soft }]}>
        <Ionicons name={icon} size={30} color={t.primary} />
      </View>
      <Text style={[styles.h2, { color: t.text, textAlign: 'center', marginTop: 12 }]}>{title}</Text>
      {text ? <Muted style={{ textAlign: 'center', marginTop: 4 }}>{text}</Muted> : null}
      {children}
    </View>
  );
}

/** Grande número de média com cor da situação. */
export function BigNumber({ value, label, color }) {
  const t = useTheme();
  return (
    <View style={{ alignItems: 'center', flex: 1 }}>
      <Text style={{ fontSize: 30, fontWeight: '800', color: color || t.text }}>{value}</Text>
      <Muted style={{ fontSize: 12 }}>{label}</Muted>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 16, padding: 16, marginBottom: 12, borderWidth: 1 },
  h1: { fontSize: 24, fontWeight: '800' },
  h2: { fontSize: 17, fontWeight: '700' },
  muted: { fontSize: 14 },
  label: { fontSize: 13, fontWeight: '600', marginBottom: 6 },
  input: { borderWidth: 1.5, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 11, fontSize: 16 },
  error: { fontSize: 12, marginTop: 4 },
  btn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', borderRadius: 14, paddingVertical: 13, paddingHorizontal: 18 },
  btnSmall: { paddingVertical: 8, paddingHorizontal: 12, borderRadius: 10 },
  btnText: { fontSize: 16, fontWeight: '700' },
  seg: { flexDirection: 'row', borderRadius: 12, padding: 4 },
  segItem: { flex: 1, paddingVertical: 8, borderRadius: 9, alignItems: 'center', paddingHorizontal: 4 },
  segText: { fontWeight: '700', fontSize: 13 },
  chip: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 7, borderRadius: 999, marginRight: 8, marginBottom: 8 },
  badge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, alignSelf: 'flex-start' },
  emptyIcon: { width: 64, height: 64, borderRadius: 32, alignItems: 'center', justifyContent: 'center' },
});

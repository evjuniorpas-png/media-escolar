import React from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, View } from 'react-native';
import { useTheme } from '../lib/theme';
import AdBanner from './AdBanner';

/**
 * Tela padrão: conteúdo rolável + (opcional) banner fixo no rodapé.
 * bannerScreen: nome da tela em AD_CONFIG.banner.screens; omita em formulários.
 */
export default function Screen({ children, bannerScreen, scroll = true, contentStyle, footer }) {
  const t = useTheme();
  const body = scroll ? (
    <ScrollView
      contentContainerStyle={[{ padding: 16, paddingBottom: 32 }, contentStyle]}
      keyboardShouldPersistTaps="handled"
    >
      {children}
    </ScrollView>
  ) : (
    <View style={[{ flex: 1 }, contentStyle]}>{children}</View>
  );
  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: t.bg }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <View style={{ flex: 1 }}>{body}</View>
      {footer}
      {bannerScreen ? <AdBanner screen={bannerScreen} /> : null}
    </KeyboardAvoidingView>
  );
}

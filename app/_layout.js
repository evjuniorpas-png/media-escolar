import React, { useEffect } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { DataProvider, useData } from '../lib/store';
import { ThemeProvider, useTheme } from '../lib/theme';
import { initAds } from '../lib/ads';
import { initNotifications } from '../lib/notifications';

function AppStack() {
  const { data } = useData();
  const t = useTheme();
  if (!data) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#5B4BDB' }}>
        <ActivityIndicator color="#fff" size="large" />
      </View>
    );
  }
  return (
    <>
      <StatusBar style="light" />
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: t.primary },
          headerTintColor: '#fff',
          headerTitleStyle: { fontWeight: '700' },
          contentStyle: { backgroundColor: t.bg },
        }}
      >
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="materia/[id]" options={{ title: 'Matéria' }} />
        <Stack.Screen name="prazo-form" options={{ title: 'Prazo', presentation: 'modal' }} />
        <Stack.Screen name="boletim" options={{ title: 'Boletim do ano' }} />
      </Stack>
    </>
  );
}

export default function RootLayout() {
  useEffect(() => {
    initAds().catch(() => {});
    initNotifications().catch(() => {});
  }, []);
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <DataProvider>
          <ThemeProvider>
            <AppStack />
          </ThemeProvider>
        </DataProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

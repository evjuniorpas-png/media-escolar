import React from 'react';
import { Tabs } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../lib/theme';

const TABS = [
  { name: 'index', title: 'Resumo', icon: 'home' },
  { name: 'materias', title: 'Matérias', icon: 'book' },
  { name: 'prazos', title: 'Prazos', icon: 'calendar' },
  { name: 'ferramentas', title: 'Ferramentas', icon: 'calculator' },
  { name: 'ajustes', title: 'Ajustes', icon: 'settings' },
];

export default function TabsLayout() {
  const t = useTheme();
  return (
    <Tabs
      screenOptions={{
        headerStyle: { backgroundColor: t.primary },
        headerTintColor: '#fff',
        headerTitleStyle: { fontWeight: '700' },
        tabBarActiveTintColor: t.primary,
        tabBarInactiveTintColor: '#94A3B8',
        tabBarHideOnKeyboard: true,
        tabBarStyle: { height: 62, paddingBottom: 8, paddingTop: 6 },
        tabBarLabelStyle: { fontSize: 11, fontWeight: '600' },
      }}
    >
      {TABS.map((tab) => (
        <Tabs.Screen
          key={tab.name}
          name={tab.name}
          options={{
            title: tab.name === 'index' ? 'Média Escolar' : tab.title,
            tabBarLabel: tab.title,
            tabBarIcon: ({ color, focused }) => (
              <Ionicons name={focused ? tab.icon : `${tab.icon}-outline`} size={22} color={color} />
            ),
          }}
        />
      ))}
    </Tabs>
  );
}

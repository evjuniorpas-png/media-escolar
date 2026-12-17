import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../lib/theme';
import { daysUntil, formatShort, relativeLabel } from '../lib/dates';

export default function TaskRow({ task, subjectName, onToggle, onPress }) {
  const t = useTheme();
  const n = daysUntil(task.due);
  const overdue = !task.done && n < 0;
  const soon = !task.done && n >= 0 && n <= 1;
  const tagColor = task.done ? t.muted : overdue ? t.danger : soon ? t.warning : t.primary;
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: 12,
        borderBottomWidth: 1,
        borderBottomColor: t.border,
        opacity: pressed ? 0.7 : 1,
      })}
    >
      <Pressable
        onPress={onToggle}
        hitSlop={12}
        accessibilityRole="checkbox"
        accessibilityState={{ checked: task.done }}
        style={{ marginRight: 12 }}
      >
        <Ionicons name={task.done ? 'checkbox' : 'square-outline'} size={26} color={task.done ? t.success : t.muted} />
      </Pressable>
      <View style={{ flex: 1 }}>
        <Text
          numberOfLines={1}
          style={{
            fontSize: 16,
            fontWeight: '600',
            color: task.done ? t.muted : t.text,
            textDecorationLine: task.done ? 'line-through' : 'none',
          }}
        >
          {task.title}
        </Text>
        <Text numberOfLines={1} style={{ color: t.muted, fontSize: 13, marginTop: 2 }}>
          {subjectName || 'Geral'} · {formatShort(task.due)}
          {task.remind && !task.done ? '  🔔' : ''}
        </Text>
      </View>
      <Text style={{ color: tagColor, fontWeight: '700', fontSize: 12, marginLeft: 8 }}>
        {task.done ? 'Feito' : relativeLabel(task.due)}
      </Text>
    </Pressable>
  );
}

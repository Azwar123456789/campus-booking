import type { Page, StudentRow } from '@campus-booking/shared';
import { router } from 'expo-router';
import { useState } from 'react';
import {
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { EmptyState, ErrorState, Loading } from '@/components/screen-state';
import { screenContent, scrollProps } from '@/constants/layout';
import { colors, spacing } from '@/constants/theme';
import { useApi } from '@/lib/use-api';

/**
 * Staff: find a student by name, e-mail or phone (GET /students, searched in the database). Without a
 * search the instructor's own students are shown ("Mine elever").
 */
export default function StudentsScreen() {
  const [search, setSearch] = useState('');
  const term = search.trim();
  const query = new URLSearchParams(
    term.length >= 2
      ? { search: term, limit: '30' }
      : { mine: 'true', limit: '30' },
  ).toString();
  const students = useApi<Page<StudentRow>>(`/students?${query}`);

  const header = (
    <View style={styles.header}>
      <TextInput
        style={styles.input}
        value={search}
        onChangeText={setSearch}
        placeholder="Søg navn, e-mail eller telefon"
        autoCapitalize="none"
        autoCorrect={false}
        clearButtonMode="while-editing"
        accessibilityLabel="Søg elev"
      />
      <Text style={styles.hint}>
        {term.length >= 2 ? 'Søgeresultater' : 'Mine elever'}
      </Text>
    </View>
  );

  if (students.state.status === 'loading') return <Loading />;
  if (students.state.status === 'error')
    return (
      <ErrorState message={students.state.message} onRetry={students.retry} />
    );

  return (
    <FlatList
      {...scrollProps}
      style={styles.list}
      contentContainerStyle={styles.content}
      data={students.state.data.items}
      keyExtractor={(s) => s.id}
      keyboardShouldPersistTaps="handled"
      ListHeaderComponent={header}
      refreshing={students.refreshing}
      onRefresh={students.refresh}
      renderItem={({ item }) => (
        <Pressable
          accessibilityRole="button"
          style={styles.item}
          onPress={() =>
            router.push({ pathname: '/elever/[id]', params: { id: item.id } })
          }
        >
          <Text style={styles.name}>
            {item.firstName} {item.lastName}
            {!item.isActive ? ' (stoppet)' : ''}
          </Text>
          <Text style={styles.muted}>
            {item.email}
            {item.phone ? ` · ${item.phone}` : ''}
          </Text>
          <Text style={styles.muted}>
            Kørsel {item.drivingCompleted}/{item.drivingGoal} · Teori{' '}
            {item.theoryCompleted}/{item.theoryGoal} · {item.upcoming} kommende
          </Text>
        </Pressable>
      )}
      ListEmptyComponent={
        <EmptyState
          title="Ingen elever"
          text={
            term.length >= 2
              ? 'Ingen elever matcher søgningen.'
              : 'Du har endnu ingen elever med lektioner hos dig. Søg for at finde andre.'
          }
        />
      }
    />
  );
}

const styles = StyleSheet.create({
  list: { backgroundColor: colors.surface },
  content: { ...screenContent, gap: spacing.sm },
  header: { gap: spacing.sm, marginBottom: spacing.sm },
  input: {
    backgroundColor: colors.card,
    borderColor: colors.line,
    borderWidth: 1,
    borderRadius: 10,
    padding: 14,
    fontSize: 16,
    color: colors.text,
  },
  hint: { color: colors.muted, fontWeight: '600' },
  item: {
    backgroundColor: colors.card,
    borderColor: colors.line,
    borderWidth: 1,
    borderRadius: 12,
    padding: spacing.md,
    gap: 2,
    minHeight: 44,
  },
  name: { color: colors.text, fontSize: 16, fontWeight: '700' },
  muted: { color: colors.muted, fontSize: 14 },
});

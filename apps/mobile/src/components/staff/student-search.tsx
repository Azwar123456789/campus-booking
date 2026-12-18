import type { Page, StudentRow } from '@campus-booking/shared';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { MIN_TOUCH } from '@/constants/layout';
import { colors, spacing } from '@/constants/theme';
import { useApi } from '@/lib/use-api';

export type PickedStudent = Pick<
  StudentRow,
  'id' | 'firstName' | 'lastName' | 'email'
>;

/**
 * Optional student picker for staff: search by name, e-mail or phone (GET /students, searched in the
 * database). Nothing is loaded before two characters; at most 6 matches.
 */
export function StudentSearch({
  value,
  onChange,
}: {
  value: PickedStudent | null;
  onChange: (student: PickedStudent | null) => void;
}) {
  const [search, setSearch] = useState('');
  const term = search.trim();

  if (value)
    return (
      <View style={styles.picked}>
        <View style={styles.flex}>
          <Text style={styles.name}>
            {value.firstName} {value.lastName}
          </Text>
          <Text style={styles.muted}>{value.email}</Text>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Fjern elev"
          onPress={() => onChange(null)}
          style={styles.remove}
        >
          <Text style={styles.removeText}>×</Text>
        </Pressable>
      </View>
    );

  return (
    <View style={styles.wrap}>
      <TextInput
        style={styles.input}
        value={search}
        onChangeText={setSearch}
        placeholder="Søg navn, e-mail eller telefon"
        autoCapitalize="none"
        autoCorrect={false}
        accessibilityLabel="Søg elev"
      />
      {term.length >= 2 && (
        <Results
          term={term}
          onPick={(student) => {
            onChange(student);
            setSearch('');
          }}
        />
      )}
    </View>
  );
}

/** Only mounted while there is a search, so no request is made for an empty field. */
function Results({
  term,
  onPick,
}: {
  term: string;
  onPick: (student: StudentRow) => void;
}) {
  const results = useApi<Page<StudentRow>>(
    `/students?${new URLSearchParams({ search: term, limit: '6' }).toString()}`,
  );
  if (results.state.status !== 'ready')
    return (
      <Text style={styles.muted}>
        {results.state.status === 'error' ? results.state.message : 'Søger …'}
      </Text>
    );
  if (results.state.data.items.length === 0)
    return <Text style={styles.muted}>Ingen elever fundet.</Text>;
  return (
    <>
      {results.state.data.items.map((s) => (
        <Pressable
          key={s.id}
          accessibilityRole="button"
          onPress={() => onPick(s)}
          style={styles.result}
        >
          <Text style={styles.name}>
            {s.firstName} {s.lastName}
          </Text>
          <Text style={styles.muted}>
            {s.email}
            {s.phone ? ` · ${s.phone}` : ''}
          </Text>
        </Pressable>
      ))}
    </>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.xs },
  flex: { flex: 1 },
  input: {
    backgroundColor: colors.card,
    borderColor: colors.line,
    borderWidth: 1,
    borderRadius: 10,
    padding: 14,
    fontSize: 16,
    color: colors.text,
  },
  result: {
    minHeight: MIN_TOUCH,
    justifyContent: 'center',
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.sm,
    borderBottomColor: colors.line,
    borderBottomWidth: 1,
  },
  picked: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.brandLight,
    borderRadius: 10,
    padding: spacing.md,
  },
  name: { color: colors.text, fontWeight: '700', fontSize: 15 },
  muted: { color: colors.muted, fontSize: 14 },
  remove: {
    minWidth: MIN_TOUCH,
    minHeight: MIN_TOUCH,
    alignItems: 'center',
    justifyContent: 'center',
  },
  removeText: { color: colors.muted, fontSize: 24 },
});

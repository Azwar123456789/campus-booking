import { ScrollView, StyleSheet, Text } from 'react-native';
import { Button } from '@/components/button';
import { Card, InfoRow } from '@/components/card';
import { screenContent, scrollProps } from '@/constants/layout';
import { colors } from '@/constants/theme';
import { useSession } from '@/lib/session';

/**
 * The profile (students and staff): name and e-mail from the session (the API returns them at login, so no extra
 * request is needed), and log out. The root layout's guard shows the login screen when the session ends.
 */
export default function ProfileScreen() {
  const { session, signOut } = useSession();
  const user = session?.user;

  return (
    <ScrollView
      {...scrollProps}
      style={styles.screen}
      contentContainerStyle={screenContent}
    >
      <Text style={styles.title}>
        {user ? `${user.firstName} ${user.lastName}` : 'Profil'}
      </Text>
      <Card title="Konto">
        <InfoRow
          label="Navn"
          value={user ? `${user.firstName} ${user.lastName}` : ''}
        />
        <InfoRow label="E-mail" value={user?.email ?? ''} />
        <InfoRow
          label="Rolle"
          value={
            user?.role === 'admin'
              ? 'Administrator'
              : user?.role === 'instructor'
                ? 'Kørelærer'
                : 'Elev'
          }
        />
      </Card>
      <Card>
        <Text style={styles.note}>
          Kontakt køreskolen, hvis dine oplysninger skal ændres.
        </Text>
        <Button title="Log ud" variant="secondary" onPress={() => signOut()} />
      </Card>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { backgroundColor: colors.surface },
  title: { color: colors.text, fontSize: 26, fontWeight: '800' },
  note: { color: colors.muted, fontSize: 15 },
});

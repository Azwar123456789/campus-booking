import * as SecureStore from 'expo-secure-store';

/**
 * iOS and Android: the session (JWT and user) is kept in the phone's encrypted store, the iOS
 * Keychain or Android Keystore, and survives an app restart. The web build uses
 * token-storage.web.ts instead: Metro picks the file that matches the platform.
 */
const KEY = 'campus-booking.session';

export const tokenStorage = {
  get: (): Promise<string | null> => SecureStore.getItemAsync(KEY),
  set: (value: string): Promise<void> => SecureStore.setItemAsync(KEY, value),
  remove: (): Promise<void> => SecureStore.deleteItemAsync(KEY),
};

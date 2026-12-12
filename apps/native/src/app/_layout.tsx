import { ConvexAuthProvider, type TokenStorage } from "@convex-dev/auth/react";
import { ConvexReactClient } from "convex/react";
import { Stack } from "expo-router";
import * as SecureStore from "expo-secure-store";
import { StatusBar } from "expo-status-bar";

import { api } from "@/convex/_generated/api";

const convex = new ConvexReactClient(process.env.EXPO_PUBLIC_CONVEX_URL!, {
  unsavedChangesWarning: false,
});

/**
 * Convex Auth persists a refresh token, so it belongs in the keychain rather
 * than plain AsyncStorage.
 */
const secureStorage: TokenStorage = {
  getItem: (key) => SecureStore.getItemAsync(key),
  setItem: (key, value) => SecureStore.setItemAsync(key, value),
  removeItem: (key) => SecureStore.deleteItemAsync(key),
};

export default function RootLayout() {
  return (
    <ConvexAuthProvider
      client={convex}
      storage={secureStorage}
      api={{
        refreshSession: api.auth.refreshSession,
        signOut: api.auth.signOut,
        isAuthenticated: api.auth.isAuthenticated,
      }}
    >
      <StatusBar style="dark" />
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="signin" options={{ presentation: "modal" }} />
        <Stack.Screen name="nearby" options={{ headerShown: true, title: "Nearby" }} />
        <Stack.Screen name="events" options={{ headerShown: true, title: "Events" }} />
        <Stack.Screen name="settings" options={{ headerShown: true, title: "Settings" }} />
        <Stack.Screen name="search" options={{ headerShown: true, title: "Search" }} />
        <Stack.Screen name="notifications" options={{ headerShown: false }} />
        <Stack.Screen name="post/new" options={{ headerShown: true, title: "New post" }} />
        <Stack.Screen name="case/new" options={{ headerShown: true, title: "Report a case" }} />
        <Stack.Screen name="case/[id]" options={{ headerShown: true, title: "Case" }} />
      </Stack>
    </ConvexAuthProvider>
  );
}

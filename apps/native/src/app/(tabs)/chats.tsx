import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { colors, radius, spacing, typography } from "@karuna/ui";

export default function ChatsScreen() {
  const router = useRouter();

  return (
    <View style={styles.screen}>
      <View style={styles.iconCircle}>
        <Ionicons name="chatbubbles-outline" size={32} color={colors.brand.primary} />
      </View>
      <Text style={styles.eyebrow}>CHATS</Text>
      <Text style={styles.title}>Rescue conversations</Text>
      <Text style={styles.body}>
        Direct chats with reporters, responders and shelters are coming next. For now,
        use case comments to coordinate.
      </Text>
      <Pressable style={styles.button} onPress={() => router.push("/nearby" as never)}>
        <Text style={styles.buttonText}>Browse nearby cases</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.brand.subtle,
    padding: spacing.lg,
    justifyContent: "center",
    alignItems: "center",
    gap: spacing.sm,
  },
  iconCircle: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: colors.surface.base,
    borderWidth: 1,
    borderColor: colors.surface.border,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: spacing.sm,
  },
  eyebrow: {
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 1.5,
    color: colors.brand.accent,
  },
  title: { ...typography.title, color: colors.brand.primary, textAlign: "center" },
  body: {
    ...typography.body,
    color: colors.text.secondary,
    textAlign: "center",
    maxWidth: 300,
  },
  button: {
    marginTop: spacing.md,
    backgroundColor: colors.brand.primary,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md - 2,
  },
  buttonText: { color: "#fff", fontWeight: "700" },
});

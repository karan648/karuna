import { useMutation, useQuery } from "convex/react";
import { useRouter } from "expo-router";
import { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

import { api } from "@/convex/_generated/api";
import {
  POST_CATEGORIES,
  POST_CATEGORY_META,
  type PostCategory,
} from "@karuna/shared";
import { colors, radius, spacing, typography } from "@karuna/ui";

export default function NewPostScreen() {
  const router = useRouter();
  const me = useQuery(api.users.me);
  const createPost = useMutation(api.community.createPost);

  const [category, setCategory] = useState<PostCategory>("community_discussion");
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);

  async function publish() {
    if (body.trim().length < 2) {
      Alert.alert("Write something first", "Add a short update before publishing.");
      return;
    }

    setBusy(true);
    try {
      await createPost({
        kind: "community",
        category,
        body,
        areaId: me?.homeAreaId,
      });
      router.back();
    } catch (error) {
      Alert.alert(
        "Could not publish",
        error instanceof Error ? error.message : "Please try again.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <ScrollView
      style={{ backgroundColor: colors.brand.subtle }}
      contentContainerStyle={styles.screen}
      keyboardShouldPersistTaps="handled"
    >
      <Text style={styles.eyebrow}>NEW POST</Text>
      <Text style={styles.title}>Share with your neighbours</Text>
      <Text style={styles.subtitle}>
        {me?.homeAreaId ? "Your area feed" : "The wider community feed"}
      </Text>

      <Text style={styles.label}>Topic</Text>
      <View style={styles.chipRow}>
        {POST_CATEGORIES.map((option) => (
          <Pressable
            key={option}
            onPress={() => setCategory(option)}
            style={[styles.chip, category === option && styles.chipActive]}
          >
            <Text style={[styles.chipText, category === option && styles.chipTextActive]}>
              {POST_CATEGORY_META[option].label}
            </Text>
          </Pressable>
        ))}
      </View>

      <Text style={styles.label}>Post</Text>
      <TextInput
        value={body}
        onChangeText={setBody}
        placeholder="Share a first-aid tip, a shelter update, or a community notice…"
        placeholderTextColor="#A8A49A"
        multiline
        style={styles.input}
      />

      <Text style={styles.help}>
        Keep it local and constructive. Photos and linked cases are coming next.
      </Text>

      <Pressable
        onPress={() => void publish()}
        disabled={busy}
        style={[styles.publish, busy && { opacity: 0.6 }]}
      >
        {busy ? (
          <ActivityIndicator color="#fff" />
        ) : (
          <Text style={styles.publishText}>Publish to community feed</Text>
        )}
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: {
    padding: spacing.md,
    gap: spacing.sm,
  },
  eyebrow: {
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 1.5,
    color: colors.brand.accent,
  },
  title: { ...typography.title, color: colors.brand.primary },
  subtitle: { ...typography.caption, color: colors.text.secondary },
  label: {
    ...typography.body,
    fontWeight: "700",
    color: colors.text.primary,
    marginTop: spacing.md,
  },
  chipRow: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  chip: {
    borderWidth: 1,
    borderColor: colors.surface.border,
    backgroundColor: colors.surface.base,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  chipActive: {
    backgroundColor: colors.brand.primary,
    borderColor: colors.brand.primary,
  },
  chipText: { ...typography.caption, color: colors.text.primary, fontWeight: "600" },
  chipTextActive: { color: "#fff" },
  input: {
    backgroundColor: colors.surface.base,
    borderWidth: 1,
    borderColor: colors.surface.border,
    borderRadius: radius.md,
    padding: spacing.md,
    minHeight: 160,
    textAlignVertical: "top",
    ...typography.body,
    color: colors.text.primary,
  },
  help: { ...typography.caption, color: colors.text.secondary, marginTop: spacing.xs },
  publish: {
    marginTop: spacing.lg,
    backgroundColor: colors.brand.primary,
    borderRadius: radius.pill,
    paddingVertical: spacing.md,
    alignItems: "center",
  },
  publishText: { color: "#fff", fontWeight: "700", fontSize: 15 },
});

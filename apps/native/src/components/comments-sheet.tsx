import { useMutation, useQuery } from "convex/react";
import { Ionicons } from "@expo/vector-icons";
import { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

import { api } from "@/convex/_generated/api";
import { colors, radius, spacing, typography } from "@karuna/ui";

type TargetType = "case" | "post";

export function CommentsSheet({
  visible,
  targetType,
  targetId,
  onClose,
}: {
  visible: boolean;
  targetType: TargetType;
  targetId: string;
  onClose: () => void;
}) {
  const comments = useQuery(
    api.community.listComments,
    visible ? { targetType, targetId } : "skip",
  );
  const addComment = useMutation(api.community.addComment);
  const toggleReaction = useMutation(api.community.toggleReaction);
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);

  async function send() {
    if (body.trim().length === 0) return;
    setBusy(true);
    try {
      await addComment({ targetType, targetId, body });
      setBody("");
    } catch {
      Alert.alert("Could not add the comment", "Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : undefined}
          style={styles.sheet}
        >
          <View style={styles.header}>
            <Text style={styles.title}>Comments</Text>
            <Pressable onPress={onClose} accessibilityLabel="Close comments">
              <Ionicons name="close" size={22} color={colors.text.secondary} />
            </Pressable>
          </View>

          {comments === undefined ? (
            <ActivityIndicator color={colors.brand.primary} style={{ marginTop: spacing.lg }} />
          ) : (
            <FlatList
              data={comments}
              keyExtractor={(item) => item._id}
              style={{ flex: 1 }}
              contentContainerStyle={{ gap: spacing.md, paddingVertical: spacing.md }}
              ListEmptyComponent={
                <Text style={styles.muted}>No comments yet. Add the first one.</Text>
              }
              renderItem={({ item }) => (
                <View style={styles.comment}>
                  <Text style={styles.author}>{item.author?.name ?? "Neighbour"}</Text>
                  <Text style={styles.body}>{item.body}</Text>
                  <Pressable
                    style={styles.likeRow}
                    onPress={() =>
                      void toggleReaction({ targetType: "comment", targetId: item._id })
                    }
                  >
                    <Ionicons
                      name={item.likedByMe ? "heart" : "heart-outline"}
                      size={14}
                      color={item.likedByMe ? colors.urgency.critical : colors.text.secondary}
                    />
                    <Text style={styles.muted}>{item.likeCount ?? 0}</Text>
                  </Pressable>
                </View>
              )}
            />
          )}

          <View style={styles.composer}>
            <TextInput
              value={body}
              onChangeText={setBody}
              placeholder="Add a comment…"
              placeholderTextColor="#A8A49A"
              style={styles.input}
              multiline
            />
            <Pressable
              onPress={() => void send()}
              disabled={busy}
              style={[styles.sendButton, busy && { opacity: 0.5 }]}
              accessibilityLabel="Send comment"
            >
              <Ionicons name="send" size={18} color="#fff" />
            </Pressable>
          </View>
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(26, 26, 24, 0.35)",
    justifyContent: "flex-end",
  },
  sheet: {
    maxHeight: "82%",
    backgroundColor: colors.surface.base,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    padding: spacing.md,
    paddingBottom: spacing.lg,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: spacing.sm,
  },
  title: { ...typography.heading, color: colors.brand.primary },
  comment: {
    borderBottomWidth: 1,
    borderBottomColor: colors.surface.border,
    paddingBottom: spacing.sm,
    gap: spacing.xs,
  },
  author: { ...typography.caption, fontWeight: "700", color: colors.text.primary },
  body: { ...typography.body, color: colors.text.primary },
  likeRow: { flexDirection: "row", alignItems: "center", gap: spacing.xs },
  muted: { ...typography.caption, color: colors.text.secondary },
  composer: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: spacing.sm,
    paddingTop: spacing.sm,
  },
  input: {
    flex: 1,
    backgroundColor: colors.surface.sunken,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    ...typography.body,
    color: colors.text.primary,
    maxHeight: 96,
  },
  sendButton: {
    backgroundColor: colors.brand.primary,
    borderRadius: radius.pill,
    padding: spacing.sm + 2,
  },
});

import { useMutation, useQuery } from "convex/react";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { api } from "@/convex/_generated/api";
import type { Doc } from "@/convex/_generated/dataModel";
import {
  NOTIFICATION_CATEGORIES,
  NOTIFICATION_CATEGORY_META,
  type NotificationCategory,
} from "@karuna/shared";
import { colors, radius, spacing, typography } from "@karuna/ui";

type Filter = "all" | NotificationCategory;

const FILTERS: { key: Filter; label: string }[] = [
  { key: "all", label: "All alerts" },
  ...NOTIFICATION_CATEGORIES.map((category) => ({
    key: category,
    label: NOTIFICATION_CATEGORY_META[category].label,
  })),
];

const ICONS: Record<NotificationCategory, keyof typeof Ionicons.glyphMap> = {
  my_case: "paw-outline",
  rescue: "alert-circle-outline",
  system: "settings-outline",
};

export default function NotificationsScreen() {
  const router = useRouter();
  const [filter, setFilter] = useState<Filter>("all");
  const category = filter === "all" ? undefined : filter;

  const inbox = useQuery(api.alerts.inbox, { category, limit: 50 });
  const unread = useQuery(api.alerts.unreadCount, { category });
  const markRead = useMutation(api.alerts.markRead);
  const markAllRead = useMutation(api.alerts.markAllRead);

  async function open(notification: Doc<"notifications">) {
    if (notification.readAt === undefined) {
      await markRead({ notificationId: notification._id });
    }
    if (notification.link?.startsWith("/cases/")) {
      router.push(notification.link as never);
    } else if (notification.link === "/feed") {
      router.push("/" as never);
    }
  }

  return (
    <SafeAreaView style={styles.screen} edges={["top"]}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} style={styles.iconButton}>
          <Ionicons name="arrow-back" size={20} color={colors.brand.primary} />
        </Pressable>
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>Notifications</Text>
          <Text style={styles.subtitle}>
            {unread === undefined ? "Loading…" : `${unread} unread`}
          </Text>
        </View>
        <Pressable
          onPress={() => void markAllRead({ category })}
          disabled={(unread ?? 0) === 0}
          style={[styles.markAll, (unread ?? 0) === 0 && { opacity: 0.4 }]}
        >
          <Text style={styles.markAllText}>Mark all read</Text>
        </Pressable>
      </View>

      <View style={styles.filterRow}>
        {FILTERS.map((item) => (
          <Pressable
            key={item.key}
            onPress={() => setFilter(item.key)}
            style={[styles.filterChip, filter === item.key && styles.filterChipActive]}
          >
            <Text
              style={[styles.filterText, filter === item.key && styles.filterTextActive]}
            >
              {item.label}
            </Text>
          </Pressable>
        ))}
      </View>

      {inbox === undefined ? (
        <ActivityIndicator color={colors.brand.primary} style={{ marginTop: spacing.xl }} />
      ) : (
        <ScrollView contentContainerStyle={{ gap: spacing.sm, paddingBottom: spacing.xxl }}>
          {inbox.length === 0 && (
            <Text style={styles.empty}>
              Nothing here yet. Alerts about your cases and nearby rescues will land here.
            </Text>
          )}
          {inbox.map((item) => {
            const isUnread = item.readAt === undefined;
            return (
              <Pressable
                key={item._id}
                onPress={() => void open(item)}
                style={[styles.row, isUnread && styles.rowUnread]}
              >
                <View style={styles.rowIcon}>
                  <Ionicons
                    name={ICONS[item.category]}
                    size={18}
                    color={colors.brand.primary}
                  />
                </View>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={styles.rowTitle}>{item.title}</Text>
                  <Text style={styles.rowBody} numberOfLines={2}>
                    {item.body}
                  </Text>
                  <Text style={styles.rowMeta}>{timeAgo(item._creationTime)}</Text>
                </View>
                {isUnread && <View style={styles.unreadDot} />}
                <Ionicons name="chevron-forward" size={16} color={colors.text.secondary} />
              </Pressable>
            );
          })}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

function timeAgo(timestamp: number): string {
  const minutes = Math.floor((Date.now() - timestamp) / 60_000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  return new Date(timestamp).toLocaleDateString();
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.brand.subtle,
    paddingHorizontal: spacing.md,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    paddingVertical: spacing.md,
  },
  iconButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.surface.base,
    borderWidth: 1,
    borderColor: colors.surface.border,
  },
  title: { ...typography.heading, color: colors.brand.primary },
  subtitle: { ...typography.caption, color: colors.text.secondary },
  markAll: { paddingHorizontal: spacing.sm, paddingVertical: 4 },
  markAllText: { ...typography.caption, color: colors.brand.primary, fontWeight: "700" },
  filterRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.sm,
    paddingBottom: spacing.md,
  },
  filterChip: {
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.surface.border,
    backgroundColor: colors.surface.base,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm - 2,
  },
  filterChipActive: {
    backgroundColor: colors.brand.primary,
    borderColor: colors.brand.primary,
  },
  filterText: { ...typography.caption, color: colors.text.primary, fontWeight: "600" },
  filterTextActive: { color: "#fff" },
  empty: {
    ...typography.body,
    color: colors.text.secondary,
    textAlign: "center",
    marginTop: spacing.xl,
    paddingHorizontal: spacing.lg,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    backgroundColor: colors.surface.base,
    borderWidth: 1,
    borderColor: colors.surface.border,
    borderRadius: radius.md,
    padding: spacing.md,
  },
  rowUnread: { borderColor: colors.brand.accent },
  rowIcon: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: colors.brand.subtle,
    alignItems: "center",
    justifyContent: "center",
  },
  rowTitle: { ...typography.body, fontWeight: "700", color: colors.text.primary },
  rowBody: { ...typography.caption, color: colors.text.secondary },
  rowMeta: { ...typography.caption, color: "#8A877E", fontSize: 11 },
  unreadDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.brand.accent,
  },
});

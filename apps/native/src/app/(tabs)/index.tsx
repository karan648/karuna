import { useMutation, useQuery } from "convex/react";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Image,
  Pressable,
  Share,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { CommentsSheet } from "@/components/comments-sheet";
import {
  CASE_STATUS_META,
  POST_CATEGORY_META,
  POST_KIND_META,
  URGENCY_META,
} from "@karuna/shared";
import {
  colors,
  radius,
  spacing,
  statusColor,
  typography,
  urgencyColor,
} from "@karuna/ui";

type FeedFilter = "all" | "critical" | "resolutions" | "community";

const FILTERS: { key: FeedFilter; label: string }[] = [
  { key: "all", label: "All posts" },
  { key: "critical", label: "Critical" },
  { key: "resolutions", label: "Resolved" },
  { key: "community", label: "Community" },
];

export default function FeedScreen() {
  const router = useRouter();
  const me = useQuery(api.users.me);
  const areas = useQuery(api.areas.list, {});
  const area = areas?.find((row) => row._id === me?.homeAreaId);

  const activeCases = useQuery(
    api.cases.nearby,
    area
      ? { center: area.center, radiusKm: area.radiusKm, areaId: area._id, limit: 50 }
      : "skip",
  );

  const [filter, setFilter] = useState<FeedFilter>("all");
  const [commentTarget, setCommentTarget] = useState<{
    targetType: "post" | "case";
    targetId: string;
  } | null>(null);

  const feed = useQuery(api.community.feed, {
    areaId: area?._id,
    filter,
    limit: 30,
  });
  const unread = useQuery(api.alerts.unreadCount, {});
  const toggleReaction = useMutation(api.community.toggleReaction);

  return (
    <SafeAreaView style={styles.screen} edges={["top"]}>
      <View style={styles.header}>
        <View style={{ flex: 1 }}>
          <Text style={styles.eyebrow}>COMMUNITY FEED</Text>
          <Text style={styles.title}>{area?.name ?? "Your neighbourhood"}</Text>
          <Text style={styles.subtitle}>
            {activeCases !== undefined
              ? `${activeCases.length} active rescue${activeCases.length === 1 ? "" : "s"} nearby`
              : area
                ? "Loading activity…"
                : "Set your area in Profile"}
          </Text>
        </View>
        <Pressable
          onPress={() => router.push("/search" as never)}
          style={styles.iconButton}
          accessibilityLabel="Search"
        >
          <Ionicons name="search" size={20} color={colors.brand.primary} />
        </Pressable>
        <Pressable
          onPress={() => router.push("/notifications" as never)}
          style={styles.iconButton}
          accessibilityLabel="Notifications"
        >
          <Ionicons name="notifications-outline" size={22} color={colors.brand.primary} />
          {(unread ?? 0) > 0 && (
            <View style={styles.unreadBadge}>
              <Text style={styles.unreadText}>{unread}</Text>
            </View>
          )}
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

      {feed === undefined ? (
        <ActivityIndicator color={colors.brand.primary} style={{ marginTop: spacing.xl }} />
      ) : (
        <FlatList
          data={feed}
          keyExtractor={(item) => item._id}
          contentContainerStyle={{ gap: spacing.md, paddingBottom: 128 }}
          ListEmptyComponent={
            <Text style={styles.empty}>
              Nothing here yet. Report a case or start the first community post.
            </Text>
          }
          renderItem={({ item }) => {
            const caseStatus = item.case ? CASE_STATUS_META[item.case.status] : null;
            return (
              <View style={styles.card}>
                <View style={styles.cardHeader}>
                  <View style={styles.avatar}>
                    <Text style={styles.avatarText}>
                      {(item.org?.name ?? item.author?.name ?? "K").slice(0, 1).toUpperCase()}
                    </Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.author}>
                      {item.org?.name ?? item.author?.name ?? "Community member"}
                    </Text>
                    <Text style={styles.meta}>
                      {timeAgo(item._creationTime)}
                      {item.org ? " · Organisation" : ""}
                    </Text>
                  </View>
                  {item.org?.verified && (
                    <View style={styles.verifiedPill}>
                      <Text style={styles.verifiedText}>Verified</Text>
                    </View>
                  )}
                </View>

                <View style={styles.badgeRow}>
                  <View style={styles.kindPill}>
                    <Text style={styles.kindText}>{POST_KIND_META[item.kind].label}</Text>
                  </View>
                  {item.category && (
                    <View style={styles.categoryPill}>
                      <Text style={styles.categoryText}>
                        {POST_CATEGORY_META[item.category].label}
                      </Text>
                    </View>
                  )}
                  {item.case && (
                    <View
                      style={[
                        styles.statusPill,
                        { backgroundColor: statusColor(item.case.status) },
                      ]}
                    >
                      <Text style={styles.statusText}>{caseStatus?.label}</Text>
                    </View>
                  )}
                  {item.case && (
                    <View
                      style={[
                        styles.statusPill,
                        { backgroundColor: urgencyColor(item.case.urgency) },
                      ]}
                    >
                      <Text style={styles.statusText}>
                        {URGENCY_META[item.case.urgency].label}
                      </Text>
                    </View>
                  )}
                </View>

                <Text style={styles.body}>{item.body}</Text>
                {item.photoIds?.[0] && <PostPhoto storageId={item.photoIds[0]} />}

                <View style={styles.footer}>
                  <Pressable
                    style={styles.footerButton}
                    onPress={() =>
                      void toggleReaction({ targetType: "post", targetId: item._id })
                    }
                  >
                    <Ionicons
                      name={item.likedByMe ? "heart" : "heart-outline"}
                      size={17}
                      color={item.likedByMe ? colors.urgency.critical : colors.text.secondary}
                    />
                    <Text style={styles.footerText}>{item.likeCount ?? 0}</Text>
                  </Pressable>
                  <Pressable
                    style={styles.footerButton}
                    onPress={() =>
                      setCommentTarget({ targetType: "post", targetId: item._id })
                    }
                  >
                    <Ionicons
                      name="chatbubble-outline"
                      size={17}
                      color={colors.text.secondary}
                    />
                    <Text style={styles.footerText}>{item.commentCount ?? 0}</Text>
                  </Pressable>
                  <Pressable
                    style={styles.footerButton}
                    onPress={() => void Share.share({ message: `${item.body}\n\n— Karuna` })}
                  >
                    <Ionicons name="share-outline" size={17} color={colors.text.secondary} />
                    <Text style={styles.footerText}>Share</Text>
                  </Pressable>
                  {item.case && (
                    <Pressable
                      style={styles.caseLink}
                      onPress={() => router.push(`/case/${item.case!._id}`)}
                    >
                      <Text style={styles.caseLinkText}>{item.case.caseCode} ›</Text>
                    </Pressable>
                  )}
                </View>
              </View>
            );
          }}
        />
      )}

      <View style={styles.fabRow}>
        <Pressable style={styles.secondaryFab} onPress={() => router.push("/post/new" as never)}>
          <Ionicons name="create-outline" size={18} color={colors.brand.primary} />
          <Text style={styles.secondaryFabText}>New post</Text>
        </Pressable>
        <Pressable style={styles.fab} onPress={() => router.push("/case/new")}>
          <Ionicons name="add" size={20} color="#fff" />
          <Text style={styles.fabText}>Report</Text>
        </Pressable>
      </View>

      <CommentsSheet
        visible={commentTarget !== null}
        targetType={commentTarget?.targetType ?? "post"}
        targetId={commentTarget?.targetId ?? ""}
        onClose={() => setCommentTarget(null)}
      />
    </SafeAreaView>
  );
}

function PostPhoto({ storageId }: { storageId: Id<"_storage"> }) {
  const url = useQuery(api.community.photoUrl, { storageId });
  if (!url) return null;
  return <Image source={{ uri: url }} style={styles.photo} />;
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
    alignItems: "flex-start",
    gap: spacing.sm,
    paddingTop: spacing.md,
    paddingBottom: spacing.md,
  },
  eyebrow: {
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 1.5,
    color: colors.brand.accent,
  },
  title: { ...typography.title, color: colors.brand.primary, marginTop: spacing.xs },
  subtitle: { ...typography.caption, color: colors.text.secondary, marginTop: 2 },
  iconButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.surface.base,
    borderWidth: 1,
    borderColor: colors.surface.border,
  },
  unreadBadge: {
    position: "absolute",
    top: -3,
    right: -3,
    minWidth: 17,
    height: 17,
    borderRadius: 9,
    backgroundColor: colors.urgency.critical,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 3,
  },
  unreadText: { color: "#fff", fontSize: 9, fontWeight: "700" },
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
  card: {
    backgroundColor: colors.surface.base,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.surface.border,
    padding: spacing.md,
    gap: spacing.sm,
  },
  cardHeader: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  avatar: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: colors.brand.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: { color: "#fff", fontWeight: "700", fontSize: 16 },
  author: { ...typography.body, fontWeight: "700", color: colors.text.primary },
  meta: { ...typography.caption, color: colors.text.secondary, fontSize: 12 },
  verifiedPill: {
    backgroundColor: colors.surface.sunken,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
  },
  verifiedText: { ...typography.caption, fontSize: 10, fontWeight: "700" },
  badgeRow: { flexDirection: "row", flexWrap: "wrap", gap: spacing.xs },
  kindPill: {
    backgroundColor: colors.surface.sunken,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
  },
  kindText: { ...typography.caption, fontSize: 11, fontWeight: "700" },
  categoryPill: {
    backgroundColor: colors.brand.subtle,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
  },
  categoryText: { ...typography.caption, fontSize: 11, color: colors.text.secondary },
  statusPill: {
    borderRadius: radius.pill,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
  },
  statusText: { color: "#fff", fontSize: 11, fontWeight: "700" },
  body: { ...typography.body, color: colors.text.primary },
  photo: {
    width: "100%",
    height: 180,
    borderRadius: radius.md,
    backgroundColor: colors.surface.sunken,
  },
  footer: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.surface.border,
    paddingTop: spacing.sm,
    marginTop: spacing.xs,
  },
  footerButton: { flexDirection: "row", alignItems: "center", gap: spacing.xs },
  footerText: { ...typography.caption, color: colors.text.secondary },
  caseLink: { marginLeft: "auto" },
  caseLinkText: { ...typography.caption, color: colors.brand.primary, fontWeight: "700" },
  fabRow: {
    position: "absolute",
    right: spacing.md,
    bottom: spacing.md,
    flexDirection: "row",
    gap: spacing.sm,
  },
  secondaryFab: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
    backgroundColor: colors.surface.base,
    borderWidth: 1,
    borderColor: colors.brand.primary,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 2,
  },
  secondaryFabText: { color: colors.brand.primary, fontWeight: "700", fontSize: 13 },
  fab: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
    backgroundColor: colors.brand.primary,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 2,
  },
  fabText: { color: "#fff", fontWeight: "700", fontSize: 13 },
});

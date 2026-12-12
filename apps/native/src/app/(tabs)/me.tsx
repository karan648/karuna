import { useAuthActions } from "@convex-dev/auth/react";
import { useConvexAuth, useQuery } from "convex/react";
import { useRouter } from "expo-router";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import { api } from "@/convex/_generated/api";
import { colors, radius, spacing, typography } from "@karuna/ui";

export default function MeScreen() {
  const router = useRouter();
  const { isAuthenticated, isLoading } = useConvexAuth();
  const { signOut } = useAuthActions();
  const me = useQuery(api.users.me);
  const myCases = useQuery(api.cases.mine);
  const areas = useQuery(api.areas.list, {});
  const area = areas?.find((row) => row._id === me?.homeAreaId);

  if (isLoading) {
    return (
      <View style={styles.screen}>
        <Text style={styles.secondary}>Loading…</Text>
      </View>
    );
  }

  if (!isAuthenticated) {
    return (
      <View style={styles.screen}>
        <Text style={styles.title}>You are not signed in</Text>
        <Text style={styles.secondary}>
          Sign in to report an animal, follow a case, or offer to help.
        </Text>
        <Pressable style={styles.primaryButton} onPress={() => router.push("/signin")}>
          <Text style={styles.primaryButtonText}>Sign in</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <ScrollView
      style={{ backgroundColor: colors.brand.subtle }}
      contentContainerStyle={styles.screen}
    >
      <View style={styles.profileCard}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>
            {(me?.name ?? me?.handle ?? "K").slice(0, 1).toUpperCase()}
          </Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>{me?.name ?? "Community member"}</Text>
          {me?.handle ? <Text style={styles.secondary}>@{me.handle}</Text> : null}
          {area ? <Text style={styles.secondary}>{area.name}</Text> : null}
          {me?.accountType ? (
            <Text style={styles.secondary}>
              {me.accountType === "organization" ? "NGO or shelter" : "Community rescuer"}
            </Text>
          ) : null}
          {me?.phone ? <Text style={styles.secondary}>{me.phone}</Text> : null}
        </View>
      </View>

      <View style={styles.actionRow}>
        <Pressable
          style={styles.actionButton}
          onPress={() => router.push("/notifications" as never)}
        >
          <Text style={styles.actionText}>Notifications</Text>
        </Pressable>
        <Pressable style={styles.actionButton} onPress={() => router.push("/nearby" as never)}>
          <Text style={styles.actionText}>Nearby list</Text>
        </Pressable>
        <Pressable style={styles.actionButton} onPress={() => router.push("/settings" as never)}>
          <Text style={styles.actionText}>Settings</Text>
        </Pressable>
      </View>

      <View style={styles.statsRow}>
        <View style={styles.stat}>
          <Text style={styles.statValue}>{myCases?.length ?? 0}</Text>
          <Text style={styles.statLabel}>Reports</Text>
        </View>
        <View style={styles.stat}>
          <Text style={styles.statValue}>{me?.carePoints ?? 0}</Text>
          <Text style={styles.statLabel}>Care points</Text>
        </View>
      </View>

      <Text style={styles.sectionTitle}>My reports</Text>
      {(myCases ?? []).length === 0 ? (
        <Text style={styles.secondary}>You have not reported anything yet.</Text>
      ) : (
        (myCases ?? []).map((caseItem) => (
          <Pressable
            key={caseItem._id}
            style={styles.row}
            onPress={() => router.push(`/case/${caseItem._id}`)}
          >
            <Text style={styles.rowTitle} numberOfLines={1}>
              {caseItem.title}
            </Text>
            <Text style={styles.rowMeta}>{caseItem.status.replace(/_/g, " ")}</Text>
          </Pressable>
        ))
      )}

      <Pressable
        style={styles.outlineButton}
        onPress={async () => {
          await signOut();
        }}
      >
        <Text style={styles.outlineButtonText}>Sign out</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: {
    padding: spacing.md,
    paddingTop: spacing.xl + spacing.md,
    gap: spacing.md,
    minHeight: "100%",
  },
  profileCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    backgroundColor: colors.surface.base,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.surface.border,
    padding: spacing.md,
  },
  avatar: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: colors.brand.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: { color: "#fff", fontWeight: "700", fontSize: 22 },
  title: { ...typography.title, color: colors.brand.primary },
  secondary: { ...typography.caption, color: colors.text.secondary },
  statsRow: { flexDirection: "row", gap: spacing.sm },
  actionRow: { flexDirection: "row", gap: spacing.sm },
  actionButton: {
    flex: 1,
    backgroundColor: colors.surface.base,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.surface.border,
    padding: spacing.md,
    alignItems: "center",
  },
  actionText: { ...typography.caption, color: colors.brand.primary, fontWeight: "700" },
  stat: {
    flex: 1,
    backgroundColor: colors.surface.base,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.surface.border,
    padding: spacing.md,
  },
  statValue: { ...typography.title, color: colors.brand.primary },
  statLabel: { ...typography.caption, color: colors.text.secondary },
  sectionTitle: {
    ...typography.heading,
    color: colors.brand.primary,
    marginTop: spacing.sm,
  },
  row: {
    backgroundColor: colors.surface.base,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.surface.border,
    padding: spacing.md,
  },
  rowTitle: { ...typography.body, color: colors.text.primary, fontWeight: "600" },
  rowMeta: {
    ...typography.caption,
    color: colors.text.secondary,
    textTransform: "capitalize",
  },
  primaryButton: {
    backgroundColor: colors.brand.primary,
    borderRadius: radius.pill,
    paddingVertical: spacing.md,
    alignItems: "center",
  },
  primaryButtonText: { color: "#fff", fontWeight: "700", fontSize: 15 },
  outlineButton: {
    borderWidth: 1,
    borderColor: colors.brand.primary,
    borderRadius: radius.pill,
    paddingVertical: spacing.md,
    alignItems: "center",
    marginTop: spacing.lg,
  },
  outlineButtonText: { color: colors.brand.primary, fontWeight: "700", fontSize: 15 },
});

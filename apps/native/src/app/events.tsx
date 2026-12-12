import { useQuery } from "convex/react";
import { Ionicons } from "@expo/vector-icons";
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from "react-native";

import { api } from "@/convex/_generated/api";
import { EVENT_KIND_META } from "@karuna/shared";
import { colors, radius, spacing, typography } from "@karuna/ui";

export default function EventsScreen() {
  const me = useQuery(api.users.me);
  const areas = useQuery(api.areas.list, {});
  const area = areas?.find((row) => row._id === me?.homeAreaId);
  const events = useQuery(api.events.list, { areaId: area?._id, limit: 30 });

  return (
    <ScrollView
      style={{ backgroundColor: colors.brand.subtle }}
      contentContainerStyle={styles.screen}
    >
      <Text style={styles.eyebrow}>EVENTS</Text>
      <Text style={styles.title}>{area?.name ?? "Community events"}</Text>
      <Text style={styles.subtitle}>
        Vaccination drives, adoption days and neighbourhood meetups.
      </Text>

      {events === undefined ? (
        <ActivityIndicator color={colors.brand.primary} style={{ marginTop: spacing.xl }} />
      ) : events.length === 0 ? (
        <Text style={styles.empty}>No upcoming events in this area yet.</Text>
      ) : (
        events.map((event) => (
          <View key={event._id} style={styles.card}>
            <View style={styles.badgeRow}>
              <View style={styles.kindPill}>
                <Text style={styles.kindText}>{EVENT_KIND_META[event.kind].label}</Text>
              </View>
              {event.org && <Text style={styles.org}>{event.org.name}</Text>}
            </View>
            <Text style={styles.cardTitle}>{event.title}</Text>
            <Text style={styles.body}>{event.description}</Text>
            <View style={styles.metaRow}>
              <Ionicons name="location-outline" size={15} color={colors.text.secondary} />
              <Text style={styles.meta}>{event.venue}</Text>
            </View>
            <View style={styles.metaRow}>
              <Ionicons name="calendar-outline" size={15} color={colors.text.secondary} />
              <Text style={styles.meta}>{new Date(event.startsAt).toLocaleString()}</Text>
            </View>
          </View>
        ))
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { padding: spacing.md, gap: spacing.sm, paddingBottom: spacing.xxl },
  eyebrow: {
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 1.5,
    color: colors.brand.accent,
  },
  title: { ...typography.title, color: colors.brand.primary },
  subtitle: { ...typography.caption, color: colors.text.secondary, marginBottom: spacing.sm },
  empty: {
    ...typography.body,
    color: colors.text.secondary,
    textAlign: "center",
    marginTop: spacing.xl,
    paddingHorizontal: spacing.lg,
  },
  card: {
    backgroundColor: colors.surface.base,
    borderWidth: 1,
    borderColor: colors.surface.border,
    borderRadius: radius.lg,
    padding: spacing.md,
    gap: spacing.xs,
  },
  badgeRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  kindPill: {
    backgroundColor: colors.surface.sunken,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
  },
  kindText: { ...typography.caption, fontSize: 11, fontWeight: "700" },
  org: { ...typography.caption, color: colors.text.secondary },
  cardTitle: { ...typography.heading, color: colors.brand.primary, marginTop: spacing.xs },
  body: { ...typography.body, color: colors.text.primary },
  metaRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
    marginTop: spacing.xs,
  },
  meta: { ...typography.caption, color: colors.text.secondary, flex: 1 },
});

import { useQuery } from "convex/react";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import * as Location from "expo-location";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from "react-native";

import { api } from "@/convex/_generated/api";
import { CONDITION_META, SPECIES_META, URGENCY_META, URGENCY_ORDER } from "@karuna/shared";
import { colors, radius, spacing, typography, urgencyColor } from "@karuna/ui";

const FALLBACK_CENTER = { lat: 12.9716, lng: 77.5946 };

export default function NearbyScreen() {
  const router = useRouter();
  const [center, setCenter] = useState(FALLBACK_CENTER);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== "granted") return;
      const position = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      if (cancelled) return;
      setCenter({
        lat: position.coords.latitude,
        lng: position.coords.longitude,
      });
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const cases = useQuery(api.cases.nearby, {
    center,
    radiusKm: 15,
    limit: 50,
  });

  const sorted = [...(cases ?? [])].sort(
    (a, b) => URGENCY_ORDER[a.urgency] - URGENCY_ORDER[b.urgency],
  );

  return (
    <View style={styles.screen}>
      <View style={styles.header}>
        <Text style={styles.eyebrow}>NEARBY</Text>
        <Text style={styles.title}>Animals that need help</Text>
        <Text style={styles.subtitle}>Within 15 km of you</Text>
      </View>

      {cases === undefined ? (
        <ActivityIndicator color={colors.brand.primary} style={{ marginTop: spacing.xl }} />
      ) : (
        <FlatList
          data={sorted}
          keyExtractor={(item) => item._id}
          contentContainerStyle={{ gap: spacing.sm + 4, paddingBottom: 96 }}
          refreshControl={<RefreshControl refreshing={false} onRefresh={() => {}} />}
          ListEmptyComponent={
            <Text style={styles.empty}>
              Nothing reported near you right now. If you spot an animal in distress,
              post the first report.
            </Text>
          }
          renderItem={({ item }) => {
            const species = SPECIES_META[item.species];
            const condition = CONDITION_META[item.condition];
            const urgency = URGENCY_META[item.urgency];
            return (
              <Pressable
                onPress={() => router.push(`/case/${item._id}`)}
                style={({ pressed }) => [styles.card, pressed && { opacity: 0.85 }]}
              >
                <View style={styles.cardTop}>
                  <Text style={styles.cardTitle} numberOfLines={2}>
                    {item.title}
                  </Text>
                  <View
                    style={[
                      styles.urgencyPill,
                      { backgroundColor: urgencyColor(item.urgency) },
                    ]}
                  >
                    <Text style={styles.urgencyText}>{urgency.label}</Text>
                  </View>
                </View>
                <Text style={styles.cardBody} numberOfLines={2}>
                  {item.description}
                </Text>
                <Text style={styles.cardMeta}>
                  {species.label} · {condition.label} · {item.landmark ?? item.address}
                </Text>
              </Pressable>
            );
          }}
        />
      )}

      <Pressable
        onPress={() => router.push("/case/new")}
        style={({ pressed }) => [styles.fab, pressed && { opacity: 0.9 }]}
        accessibilityRole="button"
        accessibilityLabel="Report an animal in distress"
      >
        <Ionicons name="add" size={22} color="#fff" />
        <Text style={styles.fabText}>Report</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.brand.subtle,
    paddingHorizontal: spacing.md,
    paddingTop: spacing.xl + spacing.md,
  },
  header: { marginBottom: spacing.md },
  eyebrow: {
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 1.5,
    color: colors.brand.accent,
  },
  title: { ...typography.title, color: colors.brand.primary, marginTop: spacing.xs },
  subtitle: { ...typography.caption, color: colors.text.secondary, marginTop: 2 },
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
  },
  cardTop: { flexDirection: "row", gap: spacing.sm, alignItems: "flex-start" },
  cardTitle: {
    ...typography.body,
    fontWeight: "600",
    color: colors.text.primary,
    flex: 1,
  },
  urgencyPill: {
    borderRadius: radius.pill,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
  },
  urgencyText: { color: "#fff", fontSize: 11, fontWeight: "700" },
  cardBody: {
    ...typography.caption,
    color: colors.text.secondary,
    marginTop: spacing.xs,
  },
  cardMeta: {
    ...typography.caption,
    color: "#8A877E",
    marginTop: spacing.sm,
    fontSize: 12,
  },
  fab: {
    position: "absolute",
    right: spacing.md,
    bottom: spacing.lg,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
    backgroundColor: colors.brand.primary,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md - 2,
    borderRadius: radius.pill,
  },
  fabText: { color: "#fff", fontWeight: "700", fontSize: 15 },
});

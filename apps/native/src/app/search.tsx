import { useQuery } from "convex/react";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

import { api } from "@/convex/_generated/api";
import { CASE_STATUS_META } from "@karuna/shared";
import { colors, radius, spacing, typography } from "@karuna/ui";

export default function SearchScreen() {
  const router = useRouter();
  const [term, setTerm] = useState("");
  const query = term.trim();
  const results = useQuery(
    api.search.global,
    query.length >= 2 ? { term: query, limit: 10 } : "skip",
  );

  const hasResults =
    results !== undefined &&
    (results.cases.length > 0 ||
      results.posts.length > 0 ||
      results.organizations.length > 0);

  return (
    <ScrollView
      style={{ backgroundColor: colors.brand.subtle }}
      contentContainerStyle={styles.screen}
      keyboardShouldPersistTaps="handled"
    >
      <View style={styles.searchBar}>
        <Ionicons name="search" size={18} color={colors.text.secondary} />
        <TextInput
          value={term}
          onChangeText={setTerm}
          autoFocus
          placeholder="Search cases, posts or shelters"
          placeholderTextColor="#A8A49A"
          style={styles.input}
          returnKeyType="search"
        />
      </View>

      {query.length < 2 && (
        <Text style={styles.empty}>
          Type at least two characters to search the community.
        </Text>
      )}

      {results === undefined && query.length >= 2 && (
        <ActivityIndicator color={colors.brand.primary} style={{ marginTop: spacing.xl }} />
      )}

      {results !== undefined && !hasResults && (
        <Text style={styles.empty}>No matches for “{query}”.</Text>
      )}

      {results !== undefined && results.cases.length > 0 && (
        <>
          <Text style={styles.sectionTitle}>Cases</Text>
          {results.cases.map((caseItem) => (
            <Pressable
              key={caseItem._id}
              style={styles.row}
              onPress={() => router.push(`/case/${caseItem._id}`)}
            >
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={styles.rowTitle}>{caseItem.title}</Text>
                <Text style={styles.meta}>
                  {caseItem.caseCode} · {CASE_STATUS_META[caseItem.status].label}
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={16} color={colors.text.secondary} />
            </Pressable>
          ))}
        </>
      )}

      {results !== undefined && results.posts.length > 0 && (
        <>
          <Text style={styles.sectionTitle}>Posts</Text>
          {results.posts.map((post) => (
            <View key={post._id} style={styles.row}>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={styles.rowTitle}>{post.author?.name ?? "Neighbour"}</Text>
                <Text style={styles.meta} numberOfLines={3}>
                  {post.body}
                </Text>
              </View>
            </View>
          ))}
        </>
      )}

      {results !== undefined && results.organizations.length > 0 && (
        <>
          <Text style={styles.sectionTitle}>Shelters and organisations</Text>
          {results.organizations.map((org) => (
            <View key={org._id} style={styles.row}>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={styles.rowTitle}>{org.name}</Text>
                <Text style={styles.meta}>
                  {org.kind}
                  {org.verified ? " · Verified" : ""}
                </Text>
              </View>
            </View>
          ))}
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { padding: spacing.md, gap: spacing.sm, paddingBottom: spacing.xxl },
  searchBar: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    backgroundColor: colors.surface.base,
    borderWidth: 1,
    borderColor: colors.surface.border,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  input: { flex: 1, ...typography.body, color: colors.text.primary },
  empty: {
    ...typography.body,
    color: colors.text.secondary,
    textAlign: "center",
    marginTop: spacing.xl,
    paddingHorizontal: spacing.lg,
  },
  sectionTitle: {
    ...typography.heading,
    color: colors.brand.primary,
    marginTop: spacing.md,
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
  rowTitle: { ...typography.body, fontWeight: "700", color: colors.text.primary },
  meta: { ...typography.caption, color: colors.text.secondary },
});

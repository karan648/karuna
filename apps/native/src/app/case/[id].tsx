import { useMutation, useQuery } from "convex/react";
import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import {
  CASE_CONTACT_KIND_META,
  CASE_STATUS_META,
  COMMITMENT_META,
  CONDITION_META,
  SPECIES_META,
  TERMINAL_CASE_STATUSES,
  URGENCY_META,
  formatDistance,
  type CommitmentKind,
} from "@karuna/shared";
import {
  colors,
  radius,
  spacing,
  statusColor,
  typography,
  urgencyColor,
} from "@karuna/ui";

const HELPLINE = "tel:1962";

const STAGES = ["on_site_care", "in_transit", "admitted", "resolved"] as const;

const STATUS_OPTIONS = [
  "dispatching",
  "on_site_care",
  "in_transit",
  "admitted",
  "resolved",
  "unable_to_locate",
  "duplicate_report",
  "foster_care",
  "deceased",
] as const;

export default function CaseDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const caseId = id as Id<"cases">;

  const caseData = useQuery(api.cases.getById, { caseId });
  const shelters = useQuery(
    api.organizations.nearbyShelters,
    caseData ? { geo: caseData.geo, limit: 3 } : "skip",
  );
  const commitments = useQuery(api.caseCommitments.listForCase, { caseId });
  const updates = useQuery(api.caseUpdates.listForCase, { caseId });

  const offer = useMutation(api.caseCommitments.offer);
  const setStatus = useMutation(api.cases.setStatus);
  const toggleBookmark = useMutation(api.caseBookmarks.toggle);
  const addComment = useMutation(api.community.addComment);
  const toggleReaction = useMutation(api.community.toggleReaction);
  const createPledge = useMutation(api.pledges.create);

  const [busy, setBusy] = useState(false);
  const [comment, setComment] = useState("");

  if (caseData === undefined) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={colors.brand.primary} />
      </View>
    );
  }

  if (caseData === null) {
    return (
      <View style={styles.center}>
        <Text style={styles.title}>Case not found</Text>
        <Pressable onPress={() => router.back()}>
          <Text style={styles.link}>Go back</Text>
        </Pressable>
      </View>
    );
  }

  const canManageStatus = caseData.canManage;
  const closed = (TERMINAL_CASE_STATUSES as readonly string[]).includes(caseData.status);
  const stageIndex = STAGES.indexOf(caseData.status as (typeof STAGES)[number]);

  async function commit(kind: CommitmentKind) {
    setBusy(true);
    try {
      await offer({ caseId, kind });
    } catch {
      Alert.alert(
        "Could not record your offer",
        "Sign in first, or you may already have offered to help with this case.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function updateStatus(next: (typeof STATUS_OPTIONS)[number]) {
    try {
      await setStatus({ caseId, status: next });
    } catch {
      Alert.alert("Could not update", "You may not have rights to change this case.");
    }
  }

  async function bookmark() {
    try {
      await toggleBookmark({ caseId });
    } catch {
      Alert.alert("Could not bookmark", "Sign in to save this case.");
    }
  }

  async function sendComment() {
    if (comment.trim().length === 0) return;
    setBusy(true);
    try {
      await addComment({ targetType: "case", targetId: caseId, body: comment });
      setComment("");
    } catch {
      Alert.alert("Could not post the comment", "Please try again.");
    } finally {
      setBusy(false);
    }
  }

  async function pledge(amountMinor: number) {
    try {
      await createPledge({ caseId, amountMinor });
      Alert.alert("Pledge recorded", "No money moves yet — this records your intent.");
    } catch (error) {
      Alert.alert(
        "Could not record the pledge",
        error instanceof Error ? error.message : "Please try again.",
      );
    }
  }

  return (
    <ScrollView
      style={{ backgroundColor: colors.brand.subtle }}
      contentContainerStyle={styles.screen}
    >
      <View style={styles.badgeRow}>
        <View style={[styles.pill, { backgroundColor: urgencyColor(caseData.urgency) }]}>
          <Text style={styles.pillText}>{URGENCY_META[caseData.urgency].label}</Text>
        </View>
        <View style={[styles.pill, { backgroundColor: statusColor(caseData.status) }]}>
          <Text style={styles.pillText}>{CASE_STATUS_META[caseData.status].label}</Text>
        </View>
        {!caseData.exactLocation && (
          <View style={[styles.pill, { backgroundColor: colors.surface.sunken }]}>
            <Text style={[styles.pillText, { color: colors.text.secondary }]}>
              Approximate
            </Text>
          </View>
        )}
      </View>

      <View style={styles.titleRow}>
        <Text style={styles.title}>{caseData.title}</Text>
        <Pressable
          onPress={() => void bookmark()}
          style={styles.bookmarkButton}
          accessibilityLabel={caseData.bookmarked ? "Remove bookmark" : "Bookmark case"}
        >
          <Ionicons
            name={caseData.bookmarked ? "bookmark" : "bookmark-outline"}
            size={22}
            color={colors.brand.primary}
          />
        </Pressable>
      </View>

      <Text style={styles.meta}>
        {caseData.caseCode} · {SPECIES_META[caseData.species].label} ·{" "}
        {CONDITION_META[caseData.condition].label} ·{" "}
        {caseData.landmark ?? caseData.address}
      </Text>
      <Text style={styles.body}>{caseData.description}</Text>

      {closed ? (
        <View style={styles.outcomeBanner}>
          <Text style={styles.outcomeText}>
            Closed · {CASE_STATUS_META[caseData.status].label}
            {caseData.customStatus ? ` — ${caseData.customStatus}` : ""}
          </Text>
        </View>
      ) : (
        <View style={styles.progressCard}>
          <View style={styles.progressRow}>
            {STAGES.map((stage, index) => (
              <View
                key={stage}
                style={[
                  styles.progressSegment,
                  index <= stageIndex && styles.progressSegmentActive,
                ]}
              />
            ))}
          </View>
          <View style={styles.progressLabels}>
            {STAGES.map((stage, index) => (
              <Text
                key={stage}
                style={[
                  styles.progressLabel,
                  index === stageIndex && styles.progressLabelActive,
                ]}
              >
                {CASE_STATUS_META[stage].label}
              </Text>
            ))}
          </View>
        </View>
      )}

      {caseData.urgency === "critical" && (
        <Pressable style={styles.helpline} onPress={() => void Linking.openURL(HELPLINE)}>
          <Ionicons name="call" size={18} color="#fff" />
          <Text style={styles.helplineText}>Call the animal helpline (1962)</Text>
        </Pressable>
      )}

      <Pressable
        onPress={() =>
          router.push(
            `https://www.openstreetmap.org/?mlat=${caseData.geo.lat}&mlon=${caseData.geo.lng}#map=17/${caseData.geo.lat}/${caseData.geo.lng}`,
          )
        }
        style={styles.mapLink}
      >
        <Ionicons name="location-outline" size={16} color={colors.brand.primary} />
        <Text style={styles.mapLinkText}>
          {caseData.exactLocation ? "Open exact location" : "Open approximate location"}
        </Text>
      </Pressable>

      <Text style={styles.sectionTitle}>Contacts ({caseData.contacts.length})</Text>
      {caseData.contacts.map((contact) => (
        <View key={contact._id} style={styles.contactRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.contactName}>{contact.name}</Text>
            <Text style={styles.muted}>
              {CASE_CONTACT_KIND_META[contact.kind].label}
              {contact.label ? ` · ${contact.label}` : ""}
            </Text>
            {contact.phone && (
              <Text style={styles.muted}>
                {contact.phone}
                {contact.backupPhone ? ` · Backup ${contact.backupPhone}` : ""}
              </Text>
            )}
          </View>
          {contact.phone && (
            <Pressable
              style={styles.callButton}
              onPress={() => void Linking.openURL(`tel:${contact.phone}`)}
              accessibilityLabel={`Call ${contact.name}`}
            >
              <Ionicons name="call" size={16} color="#fff" />
            </Pressable>
          )}
        </View>
      ))}
      {caseData.contacts.length === 0 && (
        <Text style={styles.muted}>No contacts listed yet.</Text>
      )}

      {shelters && shelters.length > 0 && (
        <>
          <Text style={styles.sectionTitle}>Nearby help</Text>
          {shelters.map((shelter) => (
            <View key={shelter._id} style={styles.commitRow}>
              <Text style={styles.commitText}>{shelter.name}</Text>
              <Text style={styles.commitStatus}>
                {formatDistance(shelter.distanceKm)}
              </Text>
            </View>
          ))}
        </>
      )}

      <Text style={styles.sectionTitle}>I can help</Text>
      <View style={styles.chipRow}>
        {(Object.keys(COMMITMENT_META) as CommitmentKind[]).map((kind) => (
          <Pressable
            key={kind}
            disabled={busy}
            onPress={() => void commit(kind)}
            style={({ pressed }) => [styles.chip, pressed && { opacity: 0.7 }]}
          >
            <Text style={styles.chipText}>{COMMITMENT_META[kind].label}</Text>
          </Pressable>
        ))}
      </View>

      <Text style={styles.sectionTitle}>Helping ({commitments?.length ?? 0})</Text>
      {(commitments ?? []).map((commitment) => (
        <View key={commitment._id} style={styles.commitRow}>
          <Text style={styles.commitText}>
            {COMMITMENT_META[commitment.kind].label}
            {commitment.note ? ` — ${commitment.note}` : ""}
          </Text>
          <Text style={styles.commitStatus}>{commitment.status}</Text>
        </View>
      ))}
      {(commitments ?? []).length === 0 && (
        <Text style={styles.muted}>Nobody has offered yet. You could be the first.</Text>
      )}

      <Text style={styles.sectionTitle}>Pledges</Text>
      <Text style={styles.commitText}>
        {caseData.pledgeTotalMinor > 0
          ? `₹${caseData.pledgeTotalMinor / 100} pledged by ${caseData.pledgeCount}`
          : "No pledges yet."}
      </Text>
      {caseData.myPledge && (
        <Text style={styles.muted}>
          You pledged ₹{caseData.myPledge.amountMinor / 100} · {caseData.myPledge.status}
        </Text>
      )}
      <View style={styles.chipRow}>
        {[50_000, 100_000, 250_000].map((amountMinor) => (
          <Pressable
            key={amountMinor}
            style={styles.chip}
            onPress={() => void pledge(amountMinor)}
          >
            <Text style={styles.chipText}>Pledge ₹{amountMinor / 100}</Text>
          </Pressable>
        ))}
      </View>
      <Text style={styles.muted}>Pledges are recorded; no money moves yet.</Text>

      <Text style={styles.sectionTitle}>Comments ({caseData.comments.length})</Text>
      {caseData.comments.map((item) => (
        <View key={item._id} style={styles.commentCard}>
          <View style={styles.commentHeader}>
            <Text style={styles.contactName}>{item.author?.name ?? "Neighbour"}</Text>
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
          <Text style={styles.commitText}>{item.body}</Text>
        </View>
      ))}
      {caseData.comments.length === 0 && (
        <Text style={styles.muted}>No comments yet.</Text>
      )}

      <View style={styles.commentComposer}>
        <TextInput
          value={comment}
          onChangeText={setComment}
          placeholder="Add an update or comment…"
          placeholderTextColor="#A8A49A"
          style={styles.commentInput}
          multiline
        />
        <Pressable
          style={styles.sendButton}
          onPress={() => void sendComment()}
          disabled={busy}
          accessibilityLabel="Send comment"
        >
          <Ionicons name="send" size={16} color="#fff" />
        </Pressable>
      </View>

      <Text style={styles.sectionTitle}>Updates</Text>
      {(updates ?? []).map((update) => (
        <View key={update._id} style={styles.updateRow}>
          <View style={styles.updateDot} />
          <View style={{ flex: 1 }}>
            <Text style={styles.commitText}>
              {update.body ??
                `Status changed${update.statusTo ? ` to ${update.statusTo.replace(/_/g, " ")}` : ""}`}
            </Text>
            <Text style={styles.muted}>
              {update.author?.name ?? "Someone"} ·{" "}
              {new Date(update._creationTime).toLocaleString()}
            </Text>
          </View>
        </View>
      ))}
      {(updates ?? []).length === 0 && <Text style={styles.muted}>No updates yet.</Text>}

      {canManageStatus && (
        <>
          <Text style={styles.sectionTitle}>Update status</Text>
          <View style={styles.chipRow}>
            {STATUS_OPTIONS.map((next) => (
              <Pressable
                key={next}
                style={styles.chip}
                onPress={() => void updateStatus(next)}
              >
                <Text style={styles.chipText}>{CASE_STATUS_META[next].label}</Text>
              </Pressable>
            ))}
          </View>
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { padding: spacing.md, gap: spacing.sm },
  center: { flex: 1, alignItems: "center", justifyContent: "center", gap: spacing.sm },
  badgeRow: { flexDirection: "row", gap: spacing.xs, flexWrap: "wrap" },
  pill: {
    borderRadius: radius.pill,
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: 3,
  },
  pillText: {
    color: "#fff",
    fontSize: 11,
    fontWeight: "700",
    textTransform: "capitalize",
  },
  titleRow: { flexDirection: "row", alignItems: "flex-start", gap: spacing.sm },
  title: {
    ...typography.title,
    color: colors.brand.primary,
    marginTop: spacing.xs,
    flex: 1,
  },
  bookmarkButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.surface.base,
    borderWidth: 1,
    borderColor: colors.surface.border,
  },
  meta: { ...typography.caption, color: colors.text.secondary },
  body: { ...typography.body, color: colors.text.primary, marginTop: spacing.sm },
  outcomeBanner: {
    backgroundColor: colors.surface.base,
    borderWidth: 1,
    borderColor: colors.surface.border,
    borderRadius: radius.md,
    padding: spacing.md,
  },
  outcomeText: { ...typography.caption, color: colors.text.secondary, fontWeight: "700" },
  progressCard: {
    backgroundColor: colors.surface.base,
    borderWidth: 1,
    borderColor: colors.surface.border,
    borderRadius: radius.md,
    padding: spacing.md,
    gap: spacing.sm,
  },
  progressRow: { flexDirection: "row", gap: 4 },
  progressSegment: {
    flex: 1,
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.surface.sunken,
  },
  progressSegmentActive: { backgroundColor: colors.brand.accent },
  progressLabels: { flexDirection: "row", gap: 4 },
  progressLabel: {
    flex: 1,
    ...typography.caption,
    fontSize: 10,
    color: colors.text.secondary,
  },
  progressLabelActive: { color: colors.brand.primary, fontWeight: "700" },
  helpline: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    backgroundColor: colors.urgency.critical,
    borderRadius: radius.md,
    padding: spacing.md,
    marginTop: spacing.sm,
  },
  helplineText: { color: "#fff", fontWeight: "700" },
  mapLink: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
    marginTop: spacing.sm,
  },
  mapLinkText: {
    ...typography.caption,
    color: colors.brand.primary,
    fontWeight: "600",
  },
  sectionTitle: {
    ...typography.heading,
    color: colors.brand.primary,
    marginTop: spacing.lg,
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
  chipText: {
    ...typography.caption,
    color: colors.text.primary,
    fontWeight: "600",
    textTransform: "capitalize",
  },
  contactRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    backgroundColor: colors.surface.base,
    borderWidth: 1,
    borderColor: colors.surface.border,
    borderRadius: radius.md,
    padding: spacing.md,
  },
  contactName: {
    ...typography.body,
    fontWeight: "700",
    color: colors.text.primary,
  },
  callButton: {
    backgroundColor: colors.brand.primary,
    borderRadius: radius.pill,
    padding: spacing.sm,
  },
  commitRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    backgroundColor: colors.surface.base,
    borderWidth: 1,
    borderColor: colors.surface.border,
    borderRadius: radius.md,
    padding: spacing.md,
  },
  commitText: { ...typography.caption, color: colors.text.primary, flex: 1 },
  commitStatus: {
    ...typography.caption,
    color: colors.text.secondary,
    textTransform: "uppercase",
    fontSize: 11,
    fontWeight: "700",
  },
  commentCard: {
    backgroundColor: colors.surface.base,
    borderWidth: 1,
    borderColor: colors.surface.border,
    borderRadius: radius.md,
    padding: spacing.md,
    gap: spacing.xs,
  },
  commentHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  likeRow: { flexDirection: "row", alignItems: "center", gap: spacing.xs },
  commentComposer: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: spacing.sm,
    marginTop: spacing.sm,
  },
  commentInput: {
    flex: 1,
    backgroundColor: colors.surface.base,
    borderWidth: 1,
    borderColor: colors.surface.border,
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
  updateRow: { flexDirection: "row", gap: spacing.sm, paddingVertical: spacing.xs },
  updateDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.brand.accent,
    marginTop: 6,
  },
  muted: { ...typography.caption, color: colors.text.secondary },
  link: { ...typography.body, color: colors.brand.primary, fontWeight: "700" },
});

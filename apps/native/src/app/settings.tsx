import { useAuthActions } from "@convex-dev/auth/react";
import { useMutation, useQuery } from "convex/react";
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
import type { Doc, Id } from "@/convex/_generated/dataModel";
import {
  ACCOUNT_TYPES,
  ACCOUNT_TYPE_META,
  type AccountType,
} from "@karuna/shared";
import { colors, radius, spacing, typography } from "@karuna/ui";

export default function SettingsScreen() {
  const me = useQuery(api.users.me);
  const areas = useQuery(api.areas.list, {});

  if (me === undefined) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={colors.brand.primary} />
      </View>
    );
  }

  if (me === null) {
    return (
      <View style={styles.center}>
        <Text style={styles.title}>Sign in to edit your profile</Text>
      </View>
    );
  }

  return <SettingsForm me={me} areas={areas ?? []} />;
}

function SettingsForm({ me, areas }: { me: Doc<"users">; areas: Doc<"areas">[] }) {
  const { signOut } = useAuthActions();
  const updateProfile = useMutation(api.users.updateProfile);
  const setPrompted = useMutation(api.users.setNotificationsPrompted);

  const [name, setName] = useState(me.name ?? "");
  const [phone, setPhone] = useState(me.phone ?? "");
  const [backupPhone, setBackupPhone] = useState(me.backupPhone ?? "");
  const [areaId, setAreaId] = useState<Id<"areas"> | undefined>(me.homeAreaId);
  const [accountType, setAccountType] = useState<AccountType>(
    me.accountType ?? "individual",
  );
  const [busy, setBusy] = useState(false);

  async function save() {
    setBusy(true);
    try {
      await updateProfile({
        name: name.trim(),
        phone: phone.trim(),
        backupPhone: backupPhone.trim(),
        homeAreaId: areaId,
        accountType,
      });
      Alert.alert("Saved", "Your profile is updated.");
    } catch (error) {
      Alert.alert(
        "Could not save",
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
      <Text style={styles.label}>Name</Text>
      <TextInput
        value={name}
        onChangeText={setName}
        placeholder="Your name"
        placeholderTextColor="#A8A49A"
        style={styles.input}
      />

      <Text style={styles.label}>Phone</Text>
      <TextInput
        value={phone}
        onChangeText={setPhone}
        keyboardType="phone-pad"
        placeholder="+91 98201 55432"
        placeholderTextColor="#A8A49A"
        style={styles.input}
      />
      <Text style={styles.help}>
        Case contacts can use this number. OTP verification is coming when an SMS
        provider is configured.
      </Text>

      <Text style={styles.label}>Backup phone</Text>
      <TextInput
        value={backupPhone}
        onChangeText={setBackupPhone}
        keyboardType="phone-pad"
        placeholder="Optional"
        placeholderTextColor="#A8A49A"
        style={styles.input}
      />

      <Text style={styles.label}>Account type</Text>
      <View style={styles.chipRow}>
        {ACCOUNT_TYPES.map((option) => (
          <Pressable
            key={option}
            onPress={() => setAccountType(option)}
            style={[styles.chip, accountType === option && styles.chipActive]}
          >
            <Text style={[styles.chipText, accountType === option && styles.chipTextActive]}>
              {ACCOUNT_TYPE_META[option].label}
            </Text>
          </Pressable>
        ))}
      </View>

      <Text style={styles.label}>Neighbourhood</Text>
      <View style={styles.chipRow}>
        {areas.map((area) => (
          <Pressable
            key={area._id}
            onPress={() => setAreaId(area._id)}
            style={[styles.chip, areaId === area._id && styles.chipActive]}
          >
            <Text style={[styles.chipText, areaId === area._id && styles.chipTextActive]}>
              {area.name}
            </Text>
          </Pressable>
        ))}
      </View>

      <Pressable
        onPress={() => void save()}
        disabled={busy}
        style={[styles.primaryButton, busy && { opacity: 0.6 }]}
      >
        {busy ? (
          <ActivityIndicator color="#fff" />
        ) : (
          <Text style={styles.primaryButtonText}>Save profile</Text>
        )}
      </Pressable>

      <Pressable
        onPress={() => {
          void setPrompted();
          Alert.alert("Notification prompt recorded");
        }}
        style={styles.secondaryButton}
      >
        <Text style={styles.secondaryButtonText}>I have seen the notification prompt</Text>
      </Pressable>

      <Pressable onPress={() => void signOut()} style={styles.signOutButton}>
        <Text style={styles.signOutText}>Sign out</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { padding: spacing.md, gap: spacing.sm, paddingBottom: spacing.xxl },
  center: { flex: 1, alignItems: "center", justifyContent: "center", padding: spacing.lg },
  title: { ...typography.title, color: colors.brand.primary, textAlign: "center" },
  label: {
    ...typography.body,
    fontWeight: "700",
    color: colors.text.primary,
    marginTop: spacing.md,
  },
  help: { ...typography.caption, color: colors.text.secondary },
  input: {
    backgroundColor: colors.surface.base,
    borderWidth: 1,
    borderColor: colors.surface.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md - 2,
    ...typography.body,
    color: colors.text.primary,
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
  primaryButton: {
    marginTop: spacing.lg,
    backgroundColor: colors.brand.primary,
    borderRadius: radius.pill,
    paddingVertical: spacing.md,
    alignItems: "center",
  },
  primaryButtonText: { color: "#fff", fontWeight: "700", fontSize: 15 },
  secondaryButton: {
    marginTop: spacing.sm,
    borderWidth: 1,
    borderColor: colors.surface.border,
    backgroundColor: colors.surface.base,
    borderRadius: radius.pill,
    paddingVertical: spacing.md - 2,
    alignItems: "center",
  },
  secondaryButtonText: { ...typography.caption, color: colors.text.primary, fontWeight: "700" },
  signOutButton: {
    marginTop: spacing.xl,
    borderWidth: 1,
    borderColor: colors.urgency.critical,
    borderRadius: radius.pill,
    paddingVertical: spacing.md - 2,
    alignItems: "center",
  },
  signOutText: { ...typography.caption, color: colors.urgency.critical, fontWeight: "700" },
});

import { useMutation } from "convex/react";
import { Ionicons } from "@expo/vector-icons";
import * as ImageManipulator from "expo-image-manipulator";
import * as ImagePicker from "expo-image-picker";
import * as Location from "expo-location";
import { useRouter } from "expo-router";
import { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from "react-native";

import { api } from "@/convex/_generated/api";
import {
  CONDITIONS,
  CONDITION_META,
  SPECIES,
  SPECIES_META,
  URGENCIES,
  URGENCY_META,
  type Condition,
  type Species,
  type Urgency,
} from "@karuna/shared";
import { colors, radius, spacing, typography, urgencyColor } from "@karuna/ui";

type Photo = { uri: string; storageId?: string };

const STEPS = ["Photos", "Condition", "Urgency", "Location", "Contacts", "Review"] as const;

export default function NewCaseScreen() {
  const router = useRouter();
  const createCase = useMutation(api.cases.create);
  const generateUploadUrl = useMutation(api.community.generateUploadUrl);

  const [step, setStep] = useState(0);
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [species, setSpecies] = useState<Species>("dog");
  const [condition, setCondition] = useState<Condition>("injured");
  const [urgency, setUrgency] = useState<Urgency>("high");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [address, setAddress] = useState("");
  const [landmark, setLandmark] = useState("");
  const [anonymous, setAnonymous] = useState(false);
  const [geo, setGeo] = useState<{ lat: number; lng: number } | null>(null);
  const [reporterPhone, setReporterPhone] = useState("");
  const [backupPhone, setBackupPhone] = useState("");
  const [busy, setBusy] = useState(false);

  async function pickPhotos() {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      Alert.alert("Photo access needed", "Karuna needs access to your photos to attach them.");
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsMultipleSelection: true,
      selectionLimit: 6 - photos.length,
      quality: 0.8,
    });

    if (result.canceled) return;

    const picked = result.assets.slice(0, 6 - photos.length).map((asset) => ({ uri: asset.uri }));
    setPhotos((current) => [...current, ...picked].slice(0, 6));
  }

  async function useMyLocation() {
    const permission = await Location.requestForegroundPermissionsAsync();
    if (!permission.granted) {
      Alert.alert("Location needed", "Enable location to pin the report on the map.");
      return;
    }
    const position = await Location.getCurrentPositionAsync({
      accuracy: Location.Accuracy.High,
    });
    setGeo({ lat: position.coords.latitude, lng: position.coords.longitude });

    const [place] = await Location.reverseGeocodeAsync({
      latitude: position.coords.latitude,
      longitude: position.coords.longitude,
    });
    if (place !== undefined) {
      const parts = [place.name, place.street, place.district, place.city].filter(Boolean);
      if (address.length === 0) setAddress(parts.join(", "));
    }
  }

  async function uploadPhotos(): Promise<string[]> {
    const ids: string[] = [];
    for (const photo of photos) {
      // Compress before upload: rescue photos are looked at on a phone, and a
      // 4 MB original costs the reporter data for no benefit.
      const compressed = await ImageManipulator.manipulateAsync(
        photo.uri,
        [{ resize: { width: 1440 } }],
        { compress: 0.7, format: ImageManipulator.SaveFormat.JPEG },
      );

      const uploadUrl = await generateUploadUrl();
      const response = await fetch(uploadUrl, {
        method: "POST",
        headers: { "Content-Type": "image/jpeg" },
        body: await (await fetch(compressed.uri)).blob(),
      });
      const { storageId } = (await response.json()) as { storageId: string };
      ids.push(storageId);
    }
    return ids;
  }

  async function submit() {
    if (geo === null) {
      Alert.alert("Add the location", "We need a location before the report can be posted.");
      return;
    }
    setBusy(true);
    try {
      const photoIds = await uploadPhotos();
      const caseId = await createCase({
        title: title.trim() || `${SPECIES_META[species].label} — ${CONDITION_META[condition].label}`,
        description: description.trim(),
        species,
        condition,
        urgency,
        photoIds: photoIds as never,
        geo,
        address: address.trim() || "Location shared as an approximate pin",
        landmark: landmark.trim() || undefined,
        anonymous,
        reporterPhone: reporterPhone.trim() || undefined,
        backupPhone: backupPhone.trim() || undefined,
      });
      router.replace(`/case/${caseId}`);
    } catch (error) {
      Alert.alert(
        "Could not post the report",
        error instanceof Error ? error.message : "Something went wrong. Please try again.",
      );
    } finally {
      setBusy(false);
    }
  }

  const canContinue =
    step === 0
      ? photos.length > 0
      : step === 3
        ? geo !== null
        : true;
  return (
    <View style={styles.screen}>
      <View style={styles.progressRow}>
        {STEPS.map((label, index) => (
          <View
            key={label}
            style={[
              styles.progressSegment,
              { backgroundColor: index <= step ? colors.brand.primary : colors.surface.border },
            ]}
          />
        ))}
      </View>
      <Text style={styles.eyebrow}>STEP {step + 1} OF {STEPS.length}</Text>
      <Text style={styles.title}>{STEPS[step]}</Text>

      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingBottom: spacing.xl }}>
        {step === 0 && (
          <View>
            <Text style={styles.help}>
              Add 1–6 photos. Clear, close-up shots help responders most.
            </Text>
            <View style={styles.photoGrid}>
              {photos.map((photo, index) => (
                <Pressable
                  key={photo.uri}
                  onPress={() => setPhotos((all) => all.filter((_, i) => i !== index))}
                  style={styles.photoTile}
                >
                  <Image source={{ uri: photo.uri }} style={styles.photo} />
                  <View style={styles.photoRemove}>
                    <Ionicons name="close" size={14} color="#fff" />
                  </View>
                </Pressable>
              ))}
              {photos.length < 6 && (
                <Pressable style={[styles.photoTile, styles.addTile]} onPress={pickPhotos}>
                  <Ionicons name="camera-outline" size={26} color={colors.brand.primary} />
                  <Text style={styles.addTileText}>Add</Text>
                </Pressable>
              )}
            </View>
          </View>
        )}

        {step === 1 && (
          <View style={{ gap: spacing.lg }}>
            <View>
              <Text style={styles.label}>What kind of animal?</Text>
              <View style={styles.chipRow}>
                {SPECIES.map((option) => (
                  <Chip
                    key={option}
                    label={SPECIES_META[option].label}
                    selected={species === option}
                    onPress={() => setSpecies(option)}
                  />
                ))}
              </View>
            </View>
            <View>
              <Text style={styles.label}>What is wrong?</Text>
              <View style={styles.chipRow}>
                {CONDITIONS.map((option) => (
                  <Chip
                    key={option}
                    label={CONDITION_META[option].label}
                    selected={condition === option}
                    onPress={() => setCondition(option)}
                  />
                ))}
              </View>
            </View>
            <View>
              <Text style={styles.label}>Short title</Text>
              <TextInput
                value={title}
                onChangeText={setTitle}
                placeholder="Injured dog near the market"
                style={styles.input}
                placeholderTextColor="#A8A49A"
              />
            </View>
            <View>
              <Text style={styles.label}>What did you see?</Text>
              <TextInput
                value={description}
                onChangeText={setDescription}
                multiline
                numberOfLines={4}
                placeholder="Describe the animal, its behaviour, and anything a responder should know."
                style={[styles.input, { minHeight: 96, textAlignVertical: "top" }]}
                placeholderTextColor="#A8A49A"
              />
            </View>
          </View>
        )}

        {step === 2 && (
          <View style={{ gap: spacing.sm }}>
            {URGENCIES.map((option) => (
              <Pressable
                key={option}
                onPress={() => setUrgency(option)}
                style={[
                  styles.urgencyRow,
                  urgency === option && { borderColor: urgencyColor(option), borderWidth: 2 },
                ]}
              >
                <View style={[styles.dot, { backgroundColor: urgencyColor(option) }]} />
                <Text style={styles.urgencyLabel}>{URGENCY_META[option].label}</Text>
                {urgency === option && (
                  <Ionicons name="checkmark-circle" size={20} color={urgencyColor(option)} />
                )}
              </Pressable>
            ))}
            {urgency === "critical" && (
              <Text style={styles.warning}>
                If the animal is in immediate danger, call your local animal helpline as well
                as posting here.
              </Text>
            )}
          </View>
        )}

        {step === 3 && (
          <View style={{ gap: spacing.md }}>
            <Pressable style={styles.primaryButton} onPress={useMyLocation}>
              <Text style={styles.primaryButtonText}>Use my location</Text>
            </Pressable>
            <Text style={styles.help}>
              {geo === null
                ? "We need the animal's location to put it on the map."
                : `Pinned at ${geo.lat.toFixed(4)}, ${geo.lng.toFixed(4)}`}
            </Text>
            <Text style={styles.help}>
              The public sees an approximate pin. Exact coordinates go only to people who
              commit to help.
            </Text>
            <Text style={styles.label}>Address</Text>
            <TextInput
              value={address}
              onChangeText={setAddress}
              placeholder="Street, area, city"
              style={styles.input}
              placeholderTextColor="#A8A49A"
            />
            <Text style={styles.label}>Landmark (optional)</Text>
            <TextInput
              value={landmark}
              onChangeText={setLandmark}
              placeholder="Behind the vegetable market"
              style={styles.input}
              placeholderTextColor="#A8A49A"
            />
          </View>
        )}

        {step === 4 && (
          <View style={{ gap: spacing.md }}>
            <Text style={styles.help}>
              Add a number so responders can coordinate a pickup.
            </Text>
            <Text style={styles.label}>Your phone number</Text>
            <TextInput
              value={reporterPhone}
              onChangeText={setReporterPhone}
              keyboardType="phone-pad"
              placeholder="+91 98201 55432"
              style={styles.input}
              placeholderTextColor="#A8A49A"
            />
            <Text style={styles.help}>
              Shown only to people who commit to help. The public never sees it.
            </Text>
            <Text style={styles.label}>Backup number (optional)</Text>
            <TextInput
              value={backupPhone}
              onChangeText={setBackupPhone}
              keyboardType="phone-pad"
              placeholder="+91 98204 11223"
              style={styles.input}
              placeholderTextColor="#A8A49A"
            />
            <Text style={styles.help}>
              Use this if you may leave the spot before a responder arrives.
            </Text>
          </View>
        )}

        {step === 5 && (
          <View style={{ gap: spacing.md }}>
            <View style={styles.reviewCard}>
              <Text style={styles.reviewTitle}>
                {title.trim() || `${SPECIES_META[species].label} — ${CONDITION_META[condition].label}`}
              </Text>
              <Text style={styles.reviewMeta}>
                {SPECIES_META[species].label} · {CONDITION_META[condition].label} ·{" "}
                {URGENCY_META[urgency].label}
              </Text>
              {description.trim().length > 0 && (
                <Text style={styles.reviewBody}>{description}</Text>
              )}
              <Text style={styles.reviewMeta}>{landmark || address || "No address given"}</Text>
              <Text style={styles.reviewMeta}>{photos.length} photo(s)</Text>
              <Text style={styles.reviewMeta}>
                {reporterPhone.trim()
                  ? `Contact ${reporterPhone.trim()}`
                  : "No contact phone added"}
              </Text>
            </View>

            <View style={styles.switchRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.label}>Hide my name from the public post</Text>
                <Text style={styles.help}>Responders still see how to reach you.</Text>
              </View>
              <Switch value={anonymous} onValueChange={setAnonymous} />
            </View>
          </View>
        )}
      </ScrollView>

      <View style={styles.footer}>
        {step > 0 && (
          <Pressable style={styles.backButton} onPress={() => setStep((s) => s - 1)}>
            <Text style={styles.backButtonText}>Back</Text>
          </Pressable>
        )}
        <Pressable
          disabled={!canContinue || busy}
          style={[
            styles.primaryButton,
            { flex: 1 },
            (!canContinue || busy) && { opacity: 0.5 },
          ]}
          onPress={() => {
            if (step < STEPS.length - 1) setStep((s) => s + 1);
            else void submit();
          }}
        >
          {busy ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.primaryButtonText}>
              {step === STEPS.length - 1 ? "Post report" : "Continue"}
            </Text>
          )}
        </Pressable>
      </View>
    </View>
  );
}

function Chip({
  label,
  selected,
  onPress,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={[
        styles.chip,
        selected && { backgroundColor: colors.brand.primary, borderColor: colors.brand.primary },
      ]}
    >
      <Text style={[styles.chipText, selected && { color: "#fff" }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.brand.subtle,
    padding: spacing.md,
    paddingTop: spacing.xl + spacing.md,
  },
  progressRow: { flexDirection: "row", gap: 4, marginBottom: spacing.md },
  progressSegment: { flex: 1, height: 4, borderRadius: 2 },
  eyebrow: {
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 1.5,
    color: colors.brand.accent,
  },
  title: { ...typography.title, color: colors.brand.primary, marginTop: 2 },
  help: { ...typography.caption, color: colors.text.secondary, marginTop: spacing.xs },
  label: { ...typography.body, fontWeight: "600", color: colors.text.primary },
  photoGrid: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm, marginTop: spacing.md },
  photoTile: {
    width: 96,
    height: 96,
    borderRadius: radius.md,
    overflow: "hidden",
    backgroundColor: colors.surface.sunken,
  },
  photo: { width: "100%", height: "100%" },
  photoRemove: {
    position: "absolute",
    top: 4,
    right: 4,
    backgroundColor: "rgba(0,0,0,0.6)",
    borderRadius: 10,
    padding: 2,
  },
  addTile: {
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderStyle: "dashed",
    borderColor: colors.brand.primary,
    backgroundColor: "transparent",
    gap: 2,
  },
  addTileText: { ...typography.caption, color: colors.brand.primary, fontWeight: "600" },
  chipRow: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm, marginTop: spacing.sm },
  chip: {
    borderWidth: 1,
    borderColor: colors.surface.border,
    backgroundColor: colors.surface.base,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  chipText: { ...typography.caption, color: colors.text.primary, fontWeight: "600" },
  input: {
    backgroundColor: colors.surface.base,
    borderWidth: 1,
    borderColor: colors.surface.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md - 2,
    ...typography.body,
    color: colors.text.primary,
    marginTop: spacing.xs,
  },
  urgencyRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    backgroundColor: colors.surface.base,
    borderWidth: 1,
    borderColor: colors.surface.border,
    borderRadius: radius.md,
    padding: spacing.md,
  },
  urgencyLabel: { ...typography.body, color: colors.text.primary, flex: 1, fontWeight: "600" },
  dot: { width: 12, height: 12, borderRadius: 6 },
  warning: {
    ...typography.caption,
    color: "#8A3B00",
    backgroundColor: "#FFF1E6",
    borderRadius: radius.md,
    padding: spacing.md,
    marginTop: spacing.sm,
  },
  reviewCard: {
    backgroundColor: colors.surface.base,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.surface.border,
    padding: spacing.md,
    gap: spacing.xs,
  },
  reviewTitle: { ...typography.heading, color: colors.brand.primary },
  reviewMeta: { ...typography.caption, color: colors.text.secondary },
  reviewBody: { ...typography.body, color: colors.text.primary, marginTop: spacing.xs },
  switchRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    backgroundColor: colors.surface.base,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.surface.border,
    padding: spacing.md,
  },
  footer: {
    flexDirection: "row",
    gap: spacing.sm,
    paddingTop: spacing.md,
    paddingBottom: spacing.md,
  },
  backButton: {
    borderWidth: 1,
    borderColor: colors.surface.border,
    borderRadius: radius.pill,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
    alignItems: "center",
    justifyContent: "center",
  },
  backButtonText: { color: colors.text.secondary, fontWeight: "600" },
  primaryButton: {
    backgroundColor: colors.brand.primary,
    borderRadius: radius.pill,
    paddingVertical: spacing.md,
    alignItems: "center",
    justifyContent: "center",
  },
  primaryButtonText: { color: "#fff", fontWeight: "700", fontSize: 15 },
});

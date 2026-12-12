import { v } from "convex/values";

export const locale = v.union(v.literal("en"), v.literal("hi"));

export const geoPoint = v.object({ lat: v.number(), lng: v.number() });

export const species = v.union(
  v.literal("dog"),
  v.literal("cat"),
  v.literal("cow"),
  v.literal("bird"),
  v.literal("other"),
);

export const condition = v.union(
  v.literal("injured"),
  v.literal("accident"),
  v.literal("sick"),
  v.literal("starving"),
  v.literal("abandoned"),
  v.literal("trapped"),
  v.literal("abuse"),
);

export const urgency = v.union(
  v.literal("critical"),
  v.literal("high"),
  v.literal("medium"),
  v.literal("low"),
);

export const caseStatus = v.union(
  v.literal("reported"),
  v.literal("dispatching"),
  v.literal("on_site_care"),
  v.literal("in_transit"),
  v.literal("admitted"),
  v.literal("resolved"),
  v.literal("unable_to_locate"),
  v.literal("duplicate_report"),
  v.literal("foster_care"),
  v.literal("deceased"),
  v.literal("closed_unresolved"),
  v.literal("other"),
);

export const targetType = v.union(
  v.literal("case"),
  v.literal("post"),
  v.literal("tip"),
  v.literal("animal"),
  v.literal("org"),
  v.literal("user"),
  v.literal("comment"),
);

export const accountType = v.union(
  v.literal("individual"),
  v.literal("organization"),
);

export const orgKind = v.union(
  v.literal("ngo"),
  v.literal("shelter"),
  v.literal("clinic"),
  v.literal("hospital"),
  v.literal("collective"),
);

export const orgRole = v.union(
  v.literal("owner"),
  v.literal("admin"),
  v.literal("responder"),
  v.literal("member"),
);

export const orgMemberStatus = v.union(
  v.literal("invited"),
  v.literal("active"),
);

export const caseUpdateKind = v.union(
  v.literal("created"),
  v.literal("note"),
  v.literal("status_change"),
  v.literal("photo"),
  v.literal("contact_added"),
  v.literal("commitment"),
  v.literal("assignment"),
  v.literal("pledge"),
  v.literal("vet_visit"),
  v.literal("expense"),
  v.literal("release"),
  v.literal("adoption"),
);

export const caseUpdateEntryKind = v.union(
  v.literal("note"),
  v.literal("photo"),
  v.literal("vet_visit"),
  v.literal("expense"),
  v.literal("release"),
  v.literal("adoption"),
);

export const commitmentKind = v.union(
  v.literal("rescue"),
  v.literal("foster"),
  v.literal("transport"),
  v.literal("funding"),
  v.literal("medical"),
  v.literal("feeding"),
);

export const commitmentStatus = v.union(
  v.literal("offered"),
  v.literal("accepted"),
  v.literal("declined"),
  v.literal("fulfilled"),
);

export const caseContactKind = v.union(
  v.literal("reporter"),
  v.literal("registered"),
  v.literal("unregistered"),
);

export const eventKind = v.union(
  v.literal("vaccination_drive"),
  v.literal("adoption_drive"),
  v.literal("awareness"),
  v.literal("fundraiser"),
  v.literal("other"),
);

export const pledgeStatus = v.union(
  v.literal("pledged"),
  v.literal("paid"),
  v.literal("cancelled"),
  v.literal("refunded"),
);

export const postKind = v.union(
  v.literal("case_update"),
  v.literal("resolution"),
  v.literal("announcement"),
  v.literal("community"),
);

export const postCategory = v.union(
  v.literal("first_aid_tip"),
  v.literal("shelter_update"),
  v.literal("community_discussion"),
  v.literal("vaccination_drive"),
);

export const postVisibility = v.union(
  v.literal("public"),
  v.literal("followers"),
);

export const reactionKind = v.union(
  v.literal("care"),
  v.literal("helpful"),
  v.literal("thanks"),
);

export const animalSex = v.union(
  v.literal("male"),
  v.literal("female"),
  v.literal("unknown"),
);

export const animalSize = v.union(
  v.literal("small"),
  v.literal("medium"),
  v.literal("large"),
);

export const animalStatus = v.union(
  v.literal("shelter"),
  v.literal("foster"),
  v.literal("adopted"),
  v.literal("released"),
  v.literal("deceased"),
);

export const adoptionStatus = v.union(
  v.literal("submitted"),
  v.literal("reviewing"),
  v.literal("home_check"),
  v.literal("approved"),
  v.literal("rejected"),
  v.literal("completed"),
);

export const contentReportStatus = v.union(
  v.literal("open"),
  v.literal("actioned"),
  v.literal("dismissed"),
);

export const notificationCategory = v.union(
  v.literal("my_case"),
  v.literal("rescue"),
  v.literal("system"),
);

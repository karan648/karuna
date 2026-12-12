export const SPECIES = ["dog", "cat", "cow", "bird", "other"] as const;
export type Species = (typeof SPECIES)[number];

export const CONDITIONS = [
  "injured",
  "accident",
  "sick",
  "starving",
  "abandoned",
  "trapped",
  "abuse",
] as const;
export type Condition = (typeof CONDITIONS)[number];

export const URGENCIES = ["critical", "high", "medium", "low"] as const;
export type Urgency = (typeof URGENCIES)[number];

export const CASE_STATUSES = [
  "reported",
  "dispatching",
  "on_site_care",
  "in_transit",
  "admitted",
  "resolved",
  "unable_to_locate",
  "duplicate_report",
  "foster_care",
  "deceased",
  "closed_unresolved",
  "other",
] as const;
export type CaseStatus = (typeof CASE_STATUSES)[number];

export const COMMITMENT_KINDS = [
  "rescue",
  "foster",
  "transport",
  "funding",
  "medical",
  "feeding",
] as const;
export type CommitmentKind = (typeof COMMITMENT_KINDS)[number];

export const COMMITMENT_STATUSES = ["offered", "accepted", "declined", "fulfilled"] as const;
export type CommitmentStatus = (typeof COMMITMENT_STATUSES)[number];

export const ORG_KINDS = ["ngo", "shelter", "clinic", "hospital", "collective"] as const;
export type OrgKind = (typeof ORG_KINDS)[number];

export const ORG_ROLES = ["owner", "admin", "responder", "member"] as const;
export type OrgRole = (typeof ORG_ROLES)[number];

export const ACCOUNT_TYPES = ["individual", "organization"] as const;
export type AccountType = (typeof ACCOUNT_TYPES)[number];

export const CASE_CONTACT_KINDS = ["reporter", "registered", "unregistered"] as const;
export type CaseContactKind = (typeof CASE_CONTACT_KINDS)[number];

export const POST_KINDS = ["case_update", "resolution", "announcement", "community"] as const;
export type PostKind = (typeof POST_KINDS)[number];

export const POST_CATEGORIES = [
  "first_aid_tip",
  "shelter_update",
  "community_discussion",
  "vaccination_drive",
] as const;
export type PostCategory = (typeof POST_CATEGORIES)[number];

export const EVENT_KINDS = [
  "vaccination_drive",
  "adoption_drive",
  "awareness",
  "fundraiser",
  "other",
] as const;
export type EventKind = (typeof EVENT_KINDS)[number];

export const PLEDGE_STATUSES = ["pledged", "paid", "cancelled", "refunded"] as const;
export type PledgeStatus = (typeof PLEDGE_STATUSES)[number];

export const NOTIFICATION_CATEGORIES = ["my_case", "rescue", "system"] as const;
export type NotificationCategory = (typeof NOTIFICATION_CATEGORIES)[number];

export const ANIMAL_STATUSES = [
  "shelter",
  "foster",
  "adopted",
  "released",
  "deceased",
] as const;
export type AnimalStatus = (typeof ANIMAL_STATUSES)[number];

export const ADOPTION_STATUSES = [
  "submitted",
  "reviewing",
  "home_check",
  "approved",
  "rejected",
  "completed",
] as const;
export type AdoptionStatus = (typeof ADOPTION_STATUSES)[number];

export const LOCALES = ["en", "hi"] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = "en";

export const ACTIVE_CASE_STATUSES = [
  "reported",
  "dispatching",
  "on_site_care",
  "in_transit",
  "admitted",
] as const satisfies readonly CaseStatus[];

export const TERMINAL_CASE_STATUSES = [
  "resolved",
  "unable_to_locate",
  "duplicate_report",
  "foster_care",
  "deceased",
  "closed_unresolved",
  "other",
] as const satisfies readonly CaseStatus[];

export function isActiveCase(status: CaseStatus): boolean {
  return (ACTIVE_CASE_STATUSES as readonly CaseStatus[]).includes(status);
}

import type {
  AccountType,
  CaseContactKind,
  CaseStatus,
  Condition,
  CommitmentKind,
  EventKind,
  NotificationCategory,
  PostCategory,
  PostKind,
  Species,
  Urgency,
} from "./enums";

type SpeciesMeta = { label: string; nativeLabel: string };
type Meta = { label: string; nativeLabel: string };

export const SPECIES_META: Record<Species, SpeciesMeta> = {
  dog: { label: "Dog", nativeLabel: "कुत्ता" },
  cat: { label: "Cat", nativeLabel: "बिल्ली" },
  cow: { label: "Cow", nativeLabel: "गाय" },
  bird: { label: "Bird", nativeLabel: "पक्षी" },
  other: { label: "Other animal", nativeLabel: "अन्य जानवर" },
};

export const CONDITION_META: Record<Condition, Meta> = {
  injured: { label: "Injured", nativeLabel: "घायल" },
  accident: { label: "Road accident", nativeLabel: "सड़क दुर्घटना" },
  sick: { label: "Sick", nativeLabel: "बीमार" },
  starving: { label: "Starving", nativeLabel: "भूखा" },
  abandoned: { label: "Abandoned", nativeLabel: "छोड़ा हुआ" },
  trapped: { label: "Trapped", nativeLabel: "फंसा हुआ" },
  abuse: { label: "Being abused", nativeLabel: "प्रताड़ित" },
};

export const URGENCY_META: Record<Urgency, Meta> = {
  critical: { label: "Critical", nativeLabel: "अत्यावश्यक" },
  high: { label: "Urgent", nativeLabel: "उच्च" },
  medium: { label: "Moderate", nativeLabel: "मध्यम" },
  low: { label: "Low", nativeLabel: "कम" },
};

export const CASE_STATUS_META: Record<CaseStatus, Meta> = {
  reported: { label: "Reported", nativeLabel: "रिपोर्ट किया गया" },
  dispatching: { label: "Dispatching", nativeLabel: "टीम रवाना" },
  on_site_care: { label: "On-site care", nativeLabel: "मौके पर देखभाल" },
  in_transit: { label: "In transit", nativeLabel: "रास्ते में" },
  admitted: { label: "Admitted", nativeLabel: "भर्ती" },
  resolved: { label: "Resolved", nativeLabel: "समाधान" },
  unable_to_locate: { label: "Unable to locate", nativeLabel: "पता नहीं चला" },
  duplicate_report: { label: "Duplicate report", nativeLabel: "दोहरी रिपोर्ट" },
  foster_care: { label: "Foster care", nativeLabel: "पालक देखभाल" },
  deceased: { label: "Deceased", nativeLabel: "मृत" },
  closed_unresolved: { label: "Closed", nativeLabel: "बंद" },
  other: { label: "Other", nativeLabel: "अन्य" },
};

export const CASE_CONTACT_KIND_META: Record<CaseContactKind, Meta> = {
  reporter: { label: "Reporter", nativeLabel: "रिपोर्टर" },
  registered: { label: "Registered", nativeLabel: "पंजीकृत" },
  unregistered: { label: "Unregistered", nativeLabel: "अपंजीकृत" },
};

export const POST_KIND_META: Record<PostKind, Meta> = {
  case_update: { label: "Case update", nativeLabel: "केस अपडेट" },
  resolution: { label: "Resolution", nativeLabel: "समाधान" },
  announcement: { label: "Announcement", nativeLabel: "घोषणा" },
  community: { label: "Community post", nativeLabel: "समुदाय पोस्ट" },
};

export const POST_CATEGORY_META: Record<PostCategory, Meta> = {
  first_aid_tip: { label: "First-aid tip", nativeLabel: "प्राथमिक चिकित्सा सुझाव" },
  shelter_update: { label: "Shelter update", nativeLabel: "आश्रय अपडेट" },
  community_discussion: { label: "Community discussion", nativeLabel: "समुदाय चर्चा" },
  vaccination_drive: { label: "Vaccination drive", nativeLabel: "टीकाकरण अभियान" },
};

export const EVENT_KIND_META: Record<EventKind, Meta> = {
  vaccination_drive: { label: "Vaccination drive", nativeLabel: "टीकाकरण अभियान" },
  adoption_drive: { label: "Adoption drive", nativeLabel: "गोद लेने अभियान" },
  awareness: { label: "Awareness", nativeLabel: "जागरूकता" },
  fundraiser: { label: "Fundraiser", nativeLabel: "धन संग्रह" },
  other: { label: "Other", nativeLabel: "अन्य" },
};

export const ACCOUNT_TYPE_META: Record<AccountType, Meta> = {
  individual: { label: "Individual rescuer", nativeLabel: "व्यक्तिगत बचावकर्ता" },
  organization: { label: "NGO or shelter", nativeLabel: "एनजीओ या आश्रय" },
};

export const NOTIFICATION_CATEGORY_META: Record<NotificationCategory, Meta> = {
  my_case: { label: "My cases", nativeLabel: "मेरे केस" },
  rescue: { label: "Rescues", nativeLabel: "बचाव" },
  system: { label: "System", nativeLabel: "सिस्टम" },
};

export const COMMITMENT_META: Record<CommitmentKind, Meta> = {
  rescue: { label: "Rescue", nativeLabel: "बचाव" },
  foster: { label: "Foster", nativeLabel: "पालना" },
  transport: { label: "Transport", nativeLabel: "परिवहन" },
  funding: { label: "Funding", nativeLabel: "आर्थिक सहायता" },
  medical: { label: "Medical care", nativeLabel: "चिकित्सा" },
  feeding: { label: "Feeding", nativeLabel: "खाना" },
};

export const URGENCY_ORDER: Record<Urgency, number> = {
  critical: 0,
  high: 1,
  medium: 2,
  low: 3,
};

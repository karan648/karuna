import type { Locale } from "./enums";

export const en = {
  "app.name": "Karuna",
  "app.tagline": "Neighbours helping animals in distress",

  "nav.nearby": "Nearby",
  "nav.map": "Map",
  "nav.adopt": "Adopt",
  "nav.learn": "Learn",
  "nav.me": "Me",

  "common.cancel": "Cancel",
  "common.next": "Next",
  "common.back": "Back",
  "common.submit": "Submit",
  "common.save": "Save",
  "common.loading": "Loading…",
  "common.retry": "Try again",
  "common.optional": "optional",

  "auth.signInTitle": "Sign in to Karuna",
  "auth.continueWithGoogle": "Continue with Google",
  "auth.continueWithEmail": "Continue with email",
  "auth.emailLabel": "Email address",
  "auth.checkEmail": "Check your email for a sign-in link.",
  "auth.linkOnlyInThisBrowser":
    "Open the link in this browser — it only works where you requested it.",

  "report.start": "Report an animal in distress",
  "report.step.photos": "Photos",
  "report.step.condition": "What's wrong",
  "report.step.urgency": "How urgent",
  "report.step.location": "Where",
  "report.step.review": "Review",
  "report.photosHelp": "Add 1–6 photos. Clear, close-up shots help responders most.",
  "report.locationHelp": "The public sees an approximate pin. Exact coordinates are shared only with people who commit to help.",
  "report.useMyLocation": "Use my location",
  "report.anonymous": "Hide my name from the public post",

  "case.commitHelp": "I can help",
  "case.commitChoose": "How can you help?",
  "case.timeline": "Updates",
  "case.noUpdates": "No updates yet.",
  "case.updateStatus": "Update status",
  "case.exactLocationHidden": "Approximate location shown",

  "status.reported": "Reported",
  "status.dispatching": "Dispatching",
  "status.on_site_care": "On-site care",
  "status.in_transit": "In transit",
  "status.admitted": "Admitted",
  "status.resolved": "Resolved",
  "status.unable_to_locate": "Unable to locate",
  "status.duplicate_report": "Duplicate report",
  "status.foster_care": "Foster care",
  "status.deceased": "Deceased",
  "status.closed_unresolved": "Closed",
  "status.other": "Other",

  "urgency.criticalWarning":
    "If the animal is in immediate danger, call your local animal helpline as well as posting here.",
} as const;

export type TranslationKey = keyof typeof en;

export const hi: Record<TranslationKey, string> = {
  "app.name": "करुणा",
  "app.tagline": "संकट में जानवरों की मदद करते पड़ोसी",

  "nav.nearby": "आस-पास",
  "nav.map": "नक्शा",
  "nav.adopt": "गोद लें",
  "nav.learn": "सीखें",
  "nav.me": "मैं",

  "common.cancel": "रद्द करें",
  "common.next": "आगे",
  "common.back": "पीछे",
  "common.submit": "भेजें",
  "common.save": "सहेजें",
  "common.loading": "लोड हो रहा है…",
  "common.retry": "फिर कोशिश करें",
  "common.optional": "वैकल्पिक",

  "auth.signInTitle": "करुणा में साइन इन करें",
  "auth.continueWithGoogle": "Google से जारी रखें",
  "auth.continueWithEmail": "ईमेल से जारी रखें",
  "auth.emailLabel": "ईमेल पता",
  "auth.checkEmail": "साइन-इन लिंक के लिए अपना ईमेल देखें।",
  "auth.linkOnlyInThisBrowser":
    "लिंक इसी ब्राउज़र में खोलें — यह केवल वहीं काम करता है जहाँ आपने मांगा था।",

  "report.start": "संकट में जानवर की रिपोर्ट करें",
  "report.step.photos": "तस्वीरें",
  "report.step.condition": "क्या समस्या है",
  "report.step.urgency": "कितना ज़रूरी",
  "report.step.location": "कहाँ",
  "report.step.review": "समीक्षा",
  "report.photosHelp": "1–6 तस्वीरें जोड़ें। साफ़, नज़दीकी तस्वीरें सबसे मददगार होती हैं।",
  "report.locationHelp": "जनता को अनुमानित स्थान दिखेगा। सटीक स्थान केवल मदद करने वालों को दिया जाएगा।",
  "report.useMyLocation": "मेरा स्थान उपयोग करें",
  "report.anonymous": "सार्वजनिक पोस्ट में मेरा नाम छिपाएँ",

  "case.commitHelp": "मैं मदद कर सकता/सकती हूँ",
  "case.commitChoose": "आप कैसे मदद कर सकते हैं?",
  "case.timeline": "अपडेट",
  "case.noUpdates": "अभी कोई अपडेट नहीं।",
  "case.updateStatus": "स्थिति बदलें",
  "case.exactLocationHidden": "अनुमानित स्थान दिखाया गया",

  "status.reported": "रिपोर्ट किया गया",
  "status.dispatching": "टीम रवाना",
  "status.on_site_care": "मौके पर देखभाल",
  "status.in_transit": "रास्ते में",
  "status.admitted": "भर्ती",
  "status.resolved": "समाधान",
  "status.unable_to_locate": "पता नहीं चला",
  "status.duplicate_report": "दोहरी रिपोर्ट",
  "status.foster_care": "पालक देखभाल",
  "status.deceased": "मृत",
  "status.closed_unresolved": "बंद",
  "status.other": "अन्य",

  "urgency.criticalWarning":
    "यदि जानवर तत्काल खतरे में है, तो यहाँ पोस्ट करने के साथ-साथ स्थानीय पशु हेल्पलाइन को भी कॉल करें।",
};

export const catalogs: Record<Locale, Record<TranslationKey, string>> = { en, hi };

export function translate(locale: Locale, key: TranslationKey): string {
  return catalogs[locale][key] ?? en[key];
}

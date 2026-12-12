# Karuna — Schema & Functionality Brief for the Stitch Update

Status: design brief, current as of the codebase audit.
Use this to update `design/stitch/html/*` **before** implementation. The design owns layout and visual hierarchy; this document owns entities, states, labels, permissions and missing flows.

Related: implementation phases are tracked separately; this document is the design-facing source.

---

## 1. How to read this document

1. **Section 2 — Canonical vocabulary.** Replace the inconsistent labels in the mock with these. This is the highest-value change for the Stitch pass.
2. **Section 3 — Schema readiness.** What already exists, what needs changing, what is missing, and what is only good-to-have. Must-have items are the ones a designed screen cannot tell the truth without.
3. **Section 4 — Screen-by-screen requirements.** For every screen: what must show, what must do, which states are missing.
4. **Section 5 — Missing screens.** Flows the mock promises but does not contain.
5. **Section 6 — Design change checklist.** The concrete edit list, grouped by screen.

Definitions:
- **Must-have**: the screen is misleading or broken without it.
- **Good-to-have**: the screen can ship with a disabled/placeholder state, or the feature is future work.

---

## 2. Canonical vocabulary

The current mock mixes severity, workflow, assignment and outcome in the same pill slot. That is the single biggest design inconsistency. Use the three-axis model below everywhere.

### 2.1 Severity (urgency) — one pill

| Stored value | Label to display | Use |
| --- | --- | --- |
| `critical` | Critical | Immediate danger to life |
| `high` | Urgent | Needs help today |
| `medium` | Moderate | Needs help soon |
| `low` | Low | Monitoring / non-urgent |

Rules:
- Severity is **never** "Pending", "Ongoing", "Stable" or "Sheltered". Those are stages or animal conditions.
- Severity pill is always the danger/warning-toned pill.
- Every case row shows severity **and** stage (two separate pills).

### 2.2 Case stage — one pill, forward-only by default

| Stored value | Label | Progress bar | Meaning |
| --- | --- | --- | --- |
| `reported` | Reported | before step 1 | Broadcast, nobody committed yet |
| `dispatching` | Dispatching | before step 1 | A responder/org is on the way |
| `on_site_care` | On-site care | step 1 of 4 | First aid active |
| `in_transit` | In transit | step 2 of 4 | En route to vet/shelter |
| `admitted` | Admitted | step 3 of 4 | At shelter/vet |
| `resolved` | Resolved | step 4 of 4 | Safe and healed |

The 4-step bar maps exactly to `on_site_care → in_transit → admitted → resolved`. `reported` and `dispatching` sit before the bar; show them as the current-stage pill and a muted progress bar.

### 2.3 Terminal outcomes — close the case, replace the stage pill

| Stored value | Label | Notes |
| --- | --- | --- |
| `unable_to_locate` | Unable to locate | Animal not found |
| `duplicate_report` | Duplicate report | Must link to the original case |
| `foster_care` | Foster care | Animal placed, case closed |
| `deceased` | Deceased | Sensitive treatment, no celebratory visuals |
| `other` | Custom | Requires a short custom label, e.g. "Relocated to safe lane" |
| `closed_unresolved` | Closed | **System-only** (14-day inactivity cron). Do not show in the stage picker. |

Rules:
- Terminal outcomes are selectable from "Other / Custom Status", not the 4-step bar.
- Selecting a terminal outcome should require a confirmation and, for duplicate, a "which case is the original?" picker.
- A resolved/terminal case needs its own read-only variant of the Case Log (no Update Case / Volunteer Transport actions).
- The progress bar should not show "25% complete" for a terminal case; use an outcome banner instead.

### 2.4 Case type (what is wrong) — one select

Current stored values, with display labels:

| Stored | Label |
| --- | --- |
| `injured` | Injured animal — wound / fracture |
| `accident` | Road accident — immobile / trauma (new value; missing from schema today) |
| `trapped` | Trapped or stranded |
| `sick` | Severe illness / mange |
| `abandoned` | Abandoned puppies / kittens |
| `starving` | Starving / malnourished |
| `abuse` | Suspected abuse |

Design change: the Report Case screen currently asks only "case type". It also needs **species** (dog / cat / cow / bird / other) and **severity** (Critical / Urgent / Moderate / Low). These are three separate fields and three separate controls.

### 2.5 Species

`dog`, `cat`, `cow`, `bird`, `other`. Display with an icon and label. The mock's case cards identify species only through photos; add it as text/icon.

### 2.6 Case contacts

| Stored kind | Label | Has account? | Phone shown? |
| --- | --- | --- | --- |
| `reporter` | Reporter | yes | to permitted viewers |
| `registered` | Registered | yes | to permitted viewers |
| `unregistered` | Unregistered | no | to permitted viewers |

Extra fields the design already implies:
- `label` — context such as "On-site contact", "Gate guard".
- `backupPhone` — the "Backup +91 …" line.
- `notifyOnUpdate` — whether to notify this person; add a toggle when adding a contact.

### 2.7 Post kinds and topics

Two separate fields. Do not use one for both.

**Kind** (what the post is):
- `case_update` — update on a linked case
- `resolution` — linked case resolved
- `announcement` — org announcement
- `community` — neighbour discussion

**Topic** (chosen in New Post, optional for case-linked posts):
- `first_aid_tip`
- `shelter_update`
- `community_discussion`
- `vaccination_drive`

Feed filter chips map as:
- All Posts → no filter
- Critical Cases → linked case severity = critical
- Resolutions → `resolution`
- Community → `community`

### 2.8 Event kinds

`vaccination_drive`, `adoption_drive`, `awareness`, `fundraiser`, `other`.

### 2.9 Notification categories

| Category | Filter label | Examples |
| --- | --- | --- |
| `my_case` | My cases | commitment, status change, comment on your case |
| `rescue` | Rescues | nearby critical case, shelter assignment, pickup reminder |
| `system` | System | account, verification, moderation |

Notification rows combine:
- category (filter),
- event kind (icon),
- title/body,
- optional case reference,
- optional actor,
- optional thumbnail,
- read state.

The mock's row pills ("Pending", "Resolved", "Update", "Assigned", "Urgent") are a mix of case stage, notification kind and severity. Replace with **event kind badge + case stage pill**, or just an icon per event kind.

### 2.10 Account types and roles

| Field | Values | Notes |
| --- | --- | --- |
| `users.accountType` | `individual`, `organization` | Onboarding step 1 |
| `users.role` | `member`, `moderator`, `admin` | Staff moderation, not product role |
| `orgMembers.role` | `owner`, `admin`, `responder`, `member` | Org permissions |

Design conflict to fix: Account Type screen says "Individual Rescuer", All Set summary says "Community Rescuer". Pick one display label for `individual` — recommend **Community Rescuer** in the summary and "Individual rescuer" as the choice description, or standardise on one.

### 2.11 Organization kinds

`ngo`, `shelter`, `clinic`, `hospital` (new), `collective`.
"Verified NGO" is `verifiedAt` set. "Community Org" is a `collective`.

### 2.12 Areas (localities)

The mock is entirely area-scoped: "Bandra West", "Pali Hill", "Parel". These are **areas inside a city**, not cities. Every count ("14 active rescues", "2 partner shelters"), every feed, and every alert is per area.

Add to the design:
- Area selector/confirmation in Welcome, Personal Info, and Settings.
- Area context in Feed, Radar, Notifications, New Post.
- An "outside an active area" state.
- Partner shelters count per area.

---

## 3. Schema readiness audit

### 3.1 Ready as-is (no schema change needed)

| Area | What exists | Notes |
| --- | --- | --- |
| Auth | Google OAuth + email magic link, sessions | Phone sign-in is **not** supported; see decisions |
| Users | name, email, image, handle, bio, locale, homeCityId, carePoints, role, onboardedAt | Foundation is good |
| Cities | name, state, center, bounds | City level only; areas are missing |
| Organizations | name, slug, kind, about, logoId, contact, website, cityIds, verifiedAt, createdBy | No geo/address yet |
| Org membership | owner/admin/responder/member, invited/active | Invite flow has no UI |
| Cases core | title, description, species, condition, urgency, photos, geo, fuzzed geo, address, landmark, reporter, anonymous, assignment, duplicateOf | Fields are right; statuses and a few additions are missing |
| Commitments | rescue, foster, transport, funding, medical, feeding; offered/accepted/declined/fulfilled | Already covers "Volunteer Transport" |
| Comments/reactions/follows | generic target tables | Dead code today; need a `comment` target |
| Push tokens | user, token, platform, lastSeenAt | Stored, never used to send |
| Notifications base | user, kind, title, body, link, readAt | Needs category/linkage/indexes |
| Alert subscriptions | center, radius, species, minUrgency, channels, active | Needs area |
| Moderation | content reports + audit actions | No UI |
| Animals/adoptions/tips | full future tables | Not in this design set |

### 3.2 Needs change (existing fields/enums that do not match the design)

| Entity | Today | Change to | Why / design impact |
| --- | --- | --- | --- |
| `cases.status` | open, assigned, in_progress, rescued, closed_unresolved, closed_duplicate | reported, dispatching, on_site_care, in_transit, admitted, resolved, unable_to_locate, duplicate_report, foster_care, deceased, closed_unresolved, other | The 4-step bar and "Other / Custom Status" cannot be built on the current enum |
| `cases.resolvedAt` | terminal timestamp | rename to `closedAt` | Terminal outcomes are wider than "resolved" |
| `cases.condition` | injured, sick, starving, abandoned, trapped, abuse | add `accident` | Design's "Road Accident" case type |
| `posts.kind` | update, story, alert, thanks | case_update, resolution, announcement, community | Feed filter chips need these |
| `targetType` | case, post, tip, animal, org, user | add `comment` | Comment likes in Case Log and Feed |
| `caseUpdates.kind` | note, status_change, photo, vet_visit, expense, release, adoption | add created, contact_added, commitment, assignment, pledge | The Case Timeline shows contact joins and commitments |
| `notifications` | kind string, title, body, link, readAt | add category, caseId, actorId, photoId | Inbox filters and rich rows |
| `organizations` | no location | add geo, address | "WSD Hospital 1.2 mi" and rescue-hub distance rows |
| `alertSubscriptions` | center + radius | add areaId | "Notify me when an animal is reported in my area" |

### 3.3 Missing — must-have

| Entity | Fields / shape | Why the design needs it | Screens |
| --- | --- | --- | --- |
| `areas` | name, slug, cityId, center, radiusKm, active | Every count and feed is per locality | Welcome, Account Type, Personal Info, Feed, Radar, New Post, Settings |
| `users` additions | accountType, phone, backupPhone, homeAreaId | Onboarding account type, phone collection, neighbourhood | Account Type, Enter Phone, Personal Info, All Set, Profile |
| `caseContacts` | caseId, kind (reporter/registered/unregistered), userId?, name, phone, backupPhone?, label?, notifyOnUpdate, addedBy | Case Log "3 people reachable", Report/Update sections 5–6 | Case Log, Report Case, Update Case |
| `cases` additions | caseCode, areaId, customStatus, closedAt | Case number everywhere; area scoping; custom outcome | Case Log, Notifications, Feed, Radar |
| `counters` | name, value | Generates human case codes | Report Case success, Case Log |
| `caseBookmarks` | caseId, userId | Bookmark action on Case Log | Case Log |
| `caseUpdates` write path | contact_added / commitment / assignment / pledge events | Timeline rows | Case Log, Update Case |
| `posts` additions | category, areaId, likeCount, commentCount | New Post topic, feed scope, engagement counts | Feed, New Post |
| `comments` addition | likeCount | Comment bubbles show "6 likes" | Case Log, Feed |
| `notifications` additions | category, caseId, actorId, indexes | Category filters, deep links, unread counts | Notifications |
| `organizations` additions | geo, address | Distance rows in case log | Case Log |
| `events` | title, description, kind, orgId?, authorId, areaId, cityId, venue, geo?, startsAt, endsAt, photoIds?, publishedAt | Cases/Events toggle, vaccination-drive posts | Radar, Feed, Event detail |

**Must-have conditional:** `events` is only must-have if the "Cases 14 / Events 3" segmented control and the drive post stay. If events are removed from the design, this table can wait.

### 3.4 Missing — good-to-have / later

| Item | Why defer |
| --- | --- |
| `phoneVerifications` + `users.phoneVerifiedAt` | Needs an SMS provider (MSG91/Twilio). Until then, show the phone as "unverified". |
| `cases.geoSource` (`gps`/`manual`) | "GPS verified" label; can be omitted with copy change |
| `cases.lastActivityAt` | Correct 14-day stale closure; can derive from latest update for now |
| `posts.likeCount/commentCount`, `comments.likeCount` | Denormalisation; counts can be computed initially |
| `notifications.photoId` | Rich rows fall back to an icon |
| `organizations.areaIds`, `hospital` kind | "Partner shelters in your zone"; clinic covers for now |
| Search (`searchText` + search indexes on cases/posts/orgs) | Search bars exist in the mock, but search results screens do not. Add both together. |
| `pledges` | The "Pledge INR 2,500" button is the only payment surface. Record-only pledges are cheap; actual payments are explicitly deferred in the README. |
| Badge derivation ("Top Reporter") | `carePoints` and report counts already exist; derive later, hide the badge until then |
| Chat (`conversations`, `messages`) | Chats tab exists, thread screen does not. Defer the tables until the screen is designed. |
| Event RSVP | No RSVP affordance in the mock |
| Follow orgs/areas | `follows` table exists but no UI |
| Case watchers | "My cases" can be reporter + commitments + bookmarks without a new table |
| Animal link from case | `cases.animalId` exists; no animal detail screen |
| Share records | OS share sheet needs no persistence |

### 3.5 Decisions required (lock these before the Stitch update)

| Decision | Options | Recommendation |
| --- | --- | --- |
| Pledge button | Keep as record-only pledge · remove until payments · full payment flow | Keep as **record-only**, with a bottom sheet for amount and a "no money moves yet" note |
| Chats tab | Placeholder + empty state · remove tab · design thread screen | Placeholder for now; remove from the Stitch pass if it adds noise |
| Public privacy | Show exact address + contacts to everyone · show them only to committed helpers/responders | **Only to committed helpers/responders.** The mock currently shows full address and phones to an anonymous viewer. |
| Notification preferences | Device settings only · in-app screen | Add an in-app screen; the mock already promises "Settings" |
| Login methods | Google + magic link only · add Apple + password | Update the Login mock to Google + magic link for now; mark Apple/password as future |
| Case code format | `#ST-4821` · `#BW-4821` · numeric `#1042` | One format everywhere: `#<AREA>-<n>` (e.g. `#BW-4821`) |
| Distance units | miles · kilometres | Kilometres (India-focused) |
| Anonymous report | keep hidden-name option · remove | Keep it; add the toggle to Report Case |
| NGO onboarding | full org-registration flow · change account-type copy | At minimum design the org details + queue screens, or stop promising "Manage a rescue queue" |

---

## 4. Screen-by-screen requirements

Legend: **Show** = content/data; **Do** = actions; **States** = missing variants; **Δ Design** = changes to make in Stitch.

### 4.1 Welcome

- **Show:** area name, active-case count for that area, geo-consent copy.
- **Do:** Get started, I already have an account.
- **States:** location permission denied; outside an active area; area loading.
- **Δ Design:** add the permission-denied and out-of-area variants. Define how the area is detected (GPS nearest area vs manual picker).

### 4.2 Login

- **Show:** Google, email magic link; "check your email" confirmation.
- **Do:** start Google OAuth; send magic link; open email.
- **States:** sending, sent, link expired, wrong browser, error.
- **Δ Design:** remove or mark-as-future the Apple button, password field, and "Forgot password". Add the magic-link sent state. "Sign in with your registered mobile number" is not supported — change the copy.

### 4.3 Account Type

- **Show:** name from auth, active area, active-case count, partner-shelter count.
- **Do:** choose Individual vs NGO/Shelter; continue; help.
- **States:** NGO selected → what next? (org details/verification is undesigned); no partner shelters; outside area.
- **Δ Design:** add the NGO continuation (org name, kind, about, contact, address/geo, logo) or change the copy. Standardise the role label with All Set.

### 4.4 Enter Phone

- **Show:** country code, phone, helper copy.
- **Do:** send code; edit prefilled phone.
- **States:** invalid number, already-used number, SMS provider unavailable (until configured).
- **Δ Design:** this is **profile verification**, not sign-in. Add prefill/edit and error states. Note that the Verification screen cannot complete until an SMS provider is chosen.

### 4.5 Verification

- **Show:** masked phone, 6 OTP boxes, resend timer.
- **Do:** enter code, resend, change number, back.
- **States:** wrong code, expired code, attempt limit, resend cooldown, provider unavailable.
- **Δ Design:** fix the phone mismatch between Enter Phone (`98201 55432`) and Verification (`98765 43210`). Add error states and "change number".

### 4.6 Personal Info

- **Show:** avatar, full name, email, area.
- **Do:** upload photo, save, skip.
- **States:** upload progress/error; email read-only (from auth) or editable?; duplicate name is fine.
- **Δ Design:** define whether email is editable; add avatar upload states; area picker (not free text).

### 4.7 Notifications Permission

- **Show:** OS-permission primer.
- **Do:** allow, not now.
- **States:** denied, blocked (must open device settings), already granted.
- **Δ Design:** add denied/blocked states. Decide whether categories can be configured in-app; if yes, link to the Settings screen.

### 4.8 All Set

- **Show:** summary (name, area, role), checklist.
- **Do:** open app.
- **States:** skipped profile fields; unverified phone.
- **Δ Design:** remove "Direct chat with rescue volunteers" until chat exists, or mark it coming later. "Change in Settings" needs a Settings screen.

### 4.9 Community Feed

- **Show:**
  - area header with active rescue count and pickup count (define "pickups": accepted transport commitments today, or on-site cases? pick one),
  - search,
  - filter chips + count,
  - post cards: author identity (user vs org), author badge (Verified NGO / Community Org / Top Reporter), relative time + area/street, linked-case stage or severity pill, photo, body, likes, comments, share,
  - "Load more".
- **Do:** search, filter, like/unlike, open comments, share, open linked case, New Post, New Case, New Chat.
- **States:** empty area, loading skeleton, error, end of feed, deleted/hidden post, own post menu (edit/delete/report).
- **Δ Design:**
  - define post kinds/topics (2.7),
  - add a comment sheet/thread screen,
  - add search results,
  - add a post overflow menu (report/delete),
  - add a "posting as" identity selector in New Post (individual vs org),
  - define what "Share" does (native share vs copy link),
  - replace mixed pills with severity + stage + kind badges.

### 4.10 Map / Radar

- **Show:** area header, search, Cases/Events toggle, filter chips, map pins, selected-case overlay, nearby list with severity + stage, FAB.
- **Do:** filter by case type/species/severity, tap pins, open case, toggle events, open event, report case.
- **States:** no cases, location denied, out-of-area, map loading/error, event selected.
- **Δ Design:**
  - normalise pills (2.1–2.3),
  - define event pins/visual distinction,
  - add an event card/detail,
  - add species and severity filters (the mock's "Injury/Accident/Abandoned/Medical" are case types only),
  - add "no results" and "location unavailable",
  - define the list/map selection sync,
  - use km.

### 4.11 Notifications

- **Show:** category filters, unread count, rows with icon/thumbnail, title, body, case code + title, time, area, read state.
- **Do:** filter, open deep link, mark all read, mark one read, open settings.
- **States:** empty, all read, loading, error, deleted case.
- **Δ Design:**
  - map filters to `my_case` / `rescue` / `system`,
  - replace mixed status pills with event-kind badges,
  - add single-row read/swipe actions,
  - add an empty state,
  - add a notification settings entry.

### 4.12 New Post

- **Show:** area, topic select, body, photo, publish.
- **Do:** choose topic, attach 0–n photos, publish.
- **States:** publishing, success, error, character limit, moderation notice, offline.
- **Δ Design:** add "posting as" (individual/org), optional linked case, character/photo limits, success state, and a report/guidelines note.

### 4.13 Case Log

- **Show:**
  - status card: stage pill, one-line stage summary, address, 4-step bar or terminal-outcome banner,
  - hero photo, case type, title, case code, reported time + area,
  - contacts: kind pill, name, phone(s), label, call button,
  - inset map: case pin + nearby shelters/hospitals with distances,
  - timeline: actor, action, relative time,
  - comments: author, time, body, likes, add input,
  - notes/summary: description, reported date, case code, GPS source, contact count,
  - action bar: bookmark, Volunteer Transport, Pledge.
- **Do:** update case, share log, call contact, bookmark, offer transport, pledge, comment, like, open map.
- **States / variants the mock is missing:**
  - **Public/anonymous viewer** — fuzzed pin, no exact address, no phones, no contact call buttons,
  - **Committed helper / responder / reporter** — exact location + contacts,
  - **Resolved/terminal** — read-only; no Update/Transport; outcome banner,
  - **Anonymous report** — reporter identity hidden,
  - bookmark on/off,
  - transport commitment: offered / accepted / fulfilled / withdrawn,
  - pledge: none / pledged / cancelled, amount sheet,
  - comments: empty, loading, paginated, deleted/reported,
  - duplicate case: linked original case,
  - loading, not-found, error.
- **Δ Design:**
  - add the privacy variants,
  - add contact add/edit from the log,
  - add bookmark states,
  - add transport states,
  - add a pledge bottom sheet (amount, confirm, "record only"),
  - add a comment thread/input state,
  - define progress for terminal outcomes,
  - separate "notes" (static report) from "updates" (timeline),
  - add a resolved-case treatment.

### 4.14 Report Case

- **Show:** photos, location, case type, note, phones, contacts, broadcast.
- **Do:** add/remove photos, refresh GPS, adjust location manually, choose type/species/severity, add phones, search registered members, add unregistered neighbours, broadcast.
- **States:** permission denied (photos/location), upload progress/error, no photos, max photos, out-of-area, duplicate-case warning, rate-limited, success with case code, offline.
- **Δ Design (critical):**
  - add **species** and **severity** controls (currently missing entirely),
  - add the **anonymous** toggle,
  - add the **duplicate warning** ("this may already be reported") with "view original",
  - add a success screen with the new case code + "view case",
  - define contact search results and "member not found",
  - add a notify-on-update toggle for contacts,
  - define max photos (6) and camera vs library,
  - show a fuzzed-pin preview for the public view.

### 4.15 Update Case

- **Show:** current stage, stage picker, terminal/custom outcomes, timeline, photos, location, case type, note, phones, contacts.
- **Do:** change stage, add custom status, pick duplicate original, add photos, move location, edit type, add note, add contacts, save.
- **States:** confirmation for terminal outcomes, "cannot move backwards" rules, who-can-edit variants, upload/save errors, success.
- **Δ Design:**
  - add transition rules (forward-only unless staff/reporter reopens),
  - add duplicate-case picker,
  - decide whether progress photos join the case gallery or stay in the timeline,
  - decide whether a location update moves the case pin,
  - add a severity update (if allowed),
  - add an assigned-org/shelter picker (the notification mock says "Partner shelter assigned", but no screen lets you assign),
  - add save-success state.

### 4.16 Missing screens

| Screen | Why it is needed | Minimum content |
| --- | --- | --- |
| Settings / Profile | All Set promises it; notification prefs, area, role, phone verification | name/photo, area, account type, phone + verify, notification prefs, sign out, delete account |
| Chats list + thread | Tab and FAB promise it | empty state now; thread design later, or remove the tab |
| Event detail | Cases/Events toggle promises it | title, org, venue/map, date/time, description, photo, "add to calendar" |
| Search results | Feed and Radar search bars | tabs for posts/cases/shelters, empty state |
| Comment thread/sheet | Feed and Case Log comment icons | list, reply, like, report, composer |
| Pledge sheet | "Pledge INR 2,500" button | amount, case summary, confirm, "record only" note, my pledges |
| Org onboarding / queue | "NGO or Shelter — manage a rescue queue" | org details, verification status, assigned/unassigned queue, member list |
| Report content sheet | Moderation backend exists, no UI | reason picker, detail, submit, confirmation |
| Notification settings | Mock defers to "Settings" | per-category toggles, quiet hours?, device-permission link |
| Empty/loading/error system | Every data screen | skeletons, empty illustrations, retry, offline banner |

---

## 5. Cross-cutting functionality

### 5.1 Permissions and privacy

- **Public:** area, fuzzed pin, case type, species, severity, stage, photos, description; no exact address, no phones, no reporter identity if anonymous.
- **Signed-in uncommitted:** same as public; can comment/like/bookmark/pledge.
- **Committed helper:** exact address/pin, contacts + phones, can post updates/comments.
- **Reporter:** all of the above; can change stage; can add contacts.
- **Assigned responder / org member (non-member role):** exact location, contacts, stage changes, transport commitment responses.
- **Staff:** everything, plus moderation/verification.
- **Design impact:** the Case Log needs at least three visual variants (public, helper/responder, terminal) and an "unlock exact location by committing" state.

### 5.2 Notifications

- Fan-out events: commitment offered/answered, stage change, new comment, org assignment, pledge, pickup reminder, nearby critical case.
- Channels: in-app row + push. Email exists via Resend but is not wired for alerts.
- Inbox filters map to categories. Unread count per category.
- Design needs: read/unread row styling, category filter, settings, empty state.

### 5.3 Search

- Search bars exist in Feed and Radar; no results screen.
- Search across posts, cases (title/description/address/landmark), and shelters (name/about).
- Needs a denormalised `searchText` field per table + Convex search indexes. Add with the results screen, not before.

### 5.4 Pagination and loading

- Feed, notifications, comments, timeline, case lists all need cursor pagination.
- Design needs "load more" (exists on Feed) and skeletons/end states on every list.

### 5.5 Media

- 1–6 photos per report; progress photos in updates.
- Decide the cover photo (first in `photoIds`) and show a reorder/cover affordance.
- Upload progress/error is missing from the mock.

### 5.6 i18n and units

- en + hi catalogs exist but are unused. Design should allow 30–40% text expansion.
- Use kilometres, not miles. Use `tabular-nums` for case codes, distances, counts and timestamps.

### 5.7 Offline and permissions

- Rescue happens without signal: the report flow needs an offline/queued state eventually.
- Location, photo library, camera, and notifications all need denied/blocked states.

---

## 6. Design change checklist

### A. Vocabulary and pills (do first, applies everywhere)
- [ ] Replace "Pending / Ongoing / Stable / Sheltered" severity pills with Critical / Urgent / Moderate / Low.
- [ ] Add a separate stage pill using Reported / Dispatching / On-site care / In transit / Admitted / Resolved.
- [ ] Move Unable to locate / Duplicate report / Foster care / Deceased / Custom into a terminal-outcome picker.
- [ ] Add the terminal-outcome banner and remove the % progress bar for closed cases.
- [ ] Standardise the case code format (`#BW-4821`) everywhere.
- [ ] Standardise the role label (Individual rescuer vs Community rescuer).
- [ ] Replace notification row pills with event-kind badges + stage where relevant.
- [ ] Switch miles to kilometres.

### B. Report Case
- [ ] Add species selector.
- [ ] Add severity selector.
- [ ] Add anonymous toggle.
- [ ] Add duplicate warning + "view original".
- [ ] Add success screen with case code.
- [ ] Add contact search results / not-found / notify toggle.
- [ ] Add permission-denied, upload, and offline states.
- [ ] Show the public (fuzzed) location preview.

### C. Update Case
- [ ] Add transition rules / confirmation for terminal outcomes.
- [ ] Add duplicate-case picker.
- [ ] Add assigned-org/shelter picker.
- [ ] Decide photo destination (gallery vs timeline).
- [ ] Decide location-move behavior.
- [ ] Add save/success/error states.

### D. Case Log
- [ ] Add public / helper / terminal variants.
- [ ] Add the "commit to unlock exact location" state.
- [ ] Add contact add/edit + phone visibility rules.
- [ ] Add bookmark on/off.
- [ ] Add transport states (offered/accepted/fulfilled/withdrawn).
- [ ] Add pledge bottom sheet + "record only" note.
- [ ] Add comment thread/input states.
- [ ] Separate notes (report) from updates (timeline).
- [ ] Add duplicate link to the original case.

### E. Feed / Radar / Notifications
- [ ] Feed: define post kinds/topics, comment thread, share behavior, overflow menu, empty/loading.
- [ ] Radar: event pins/cards, species/severity filters, no-results, location-denied, list/map sync.
- [ ] Notifications: category mapping, single-read, empty, settings entry.

### F. Onboarding
- [ ] Login: remove/mark future Apple + password; add magic-link sent state.
- [ ] Account Type: add NGO continuation or change copy.
- [ ] Enter Phone / Verification: prefill, errors, change-number, provider-unavailable; fix phone mismatch.
- [ ] Personal Info: avatar upload states, area picker, email policy.
- [ ] Notifications Permission: denied/blocked states.
- [ ] All Set: remove the chat promise or mark it coming later; link Settings.

### G. Missing screens
- [ ] Settings/Profile.
- [ ] Chats (placeholder or remove).
- [ ] Event detail.
- [ ] Search results.
- [ ] Pledge sheet.
- [ ] Org onboarding/queue.
- [ ] Report-content sheet.
- [ ] Notification settings.
- [ ] Empty/loading/error system.

---

## 7. Appendix — exact schema additions

This is the compact version of the implementation plan's Phase 1. Field names are what the backend will use.

**New tables:** `areas`, `counters`, `caseContacts`, `caseBookmarks`, `pledges`, `events`, and (deferred) `phoneVerifications`.

**`users`:** `accountType` (`individual`/`organization`), `phone`, `backupPhone`, `homeAreaId`, `phoneVerifiedAt` (deferred), `notificationsPromptedAt`.

**`cases`:** `caseCode`, `areaId`, `customStatus`, `closedAt` (replaces `resolvedAt`), `geoSource` (good-to-have), `lastActivityAt` (good-to-have); new `status` enum; `condition` gains `accident`.

**`caseContacts`:** `caseId`, `kind` (`reporter`/`registered`/`unregistered`), `userId?`, `name`, `phone`, `backupPhone?`, `label?`, `notifyOnUpdate`, `addedBy`.

**`caseUpdates`:** kinds gain `created`, `contact_added`, `commitment`, `assignment`, `pledge`.

**`posts`:** `kind` → `case_update`/`resolution`/`announcement`/`community`; add `category`, `areaId`, `likeCount`, `commentCount`.

**`comments`:** add `likeCount`; `targetType` gains `comment`.

**`notifications`:** add `category` (`my_case`/`rescue`/`system`), `caseId`, `actorId`, `photoId`; indexes for unread/category.

**`organizations`:** add `geo`, `address`, `areaIds` (good-to-have), `hospital` kind (good-to-have).

**`alertSubscriptions`:** add `areaId`.

**`events`:** `title`, `description`, `kind`, `orgId?`, `authorId`, `areaId?`, `cityId?`, `venue`, `geo?`, `startsAt`, `endsAt?`, `photoIds?`, `publishedAt?`.

**Deliberately deferred:** `conversations`/`messages`, payment records beyond `pledges`, `searchText`/search indexes, event RSVPs, share records, badge tables, case watchers.

---

## 8. Open questions for the product owner

1. Pledge: keep record-only, or remove until payments exist?
2. Chats: placeholder tab, remove it, or design the thread?
3. Public privacy: is the mock's exact address + contacts the public view or the helper view?
4. Notification preferences: device-only or in-app settings?
5. Case codes: area-prefixed (`#BW-4821`) or global (`#1042`)?
6. Distances: kilometres (recommended) or miles?
7. NGO onboarding: full org-registration flow now, or soften the account-type copy?
8. Should "Top Reporter" be a real badge in this release or hidden until gamification?

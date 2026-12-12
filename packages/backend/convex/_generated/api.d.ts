/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type * as alerts from "../alerts.js";
import type * as areas from "../areas.js";
import type * as auth from "../auth.js";
import type * as caseBookmarks from "../caseBookmarks.js";
import type * as caseCommitments from "../caseCommitments.js";
import type * as caseContacts from "../caseContacts.js";
import type * as caseUpdates from "../caseUpdates.js";
import type * as cases from "../cases.js";
import type * as cities from "../cities.js";
import type * as community from "../community.js";
import type * as crons from "../crons.js";
import type * as events from "../events.js";
import type * as lib_authz from "../lib/authz.js";
import type * as lib_caseCode from "../lib/caseCode.js";
import type * as lib_caseContacts from "../lib/caseContacts.js";
import type * as lib_caseIndex from "../lib/caseIndex.js";
import type * as lib_handles from "../lib/handles.js";
import type * as lib_push from "../lib/push.js";
import type * as lib_rateLimits from "../lib/rateLimits.js";
import type * as lib_validators from "../lib/validators.js";
import type * as maintenance from "../maintenance.js";
import type * as moderation from "../moderation.js";
import type * as notifications from "../notifications.js";
import type * as organizations from "../organizations.js";
import type * as pledges from "../pledges.js";
import type * as search from "../search.js";
import type * as seed from "../seed.js";
import type * as users from "../users.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  alerts: typeof alerts;
  areas: typeof areas;
  auth: typeof auth;
  caseBookmarks: typeof caseBookmarks;
  caseCommitments: typeof caseCommitments;
  caseContacts: typeof caseContacts;
  caseUpdates: typeof caseUpdates;
  cases: typeof cases;
  cities: typeof cities;
  community: typeof community;
  crons: typeof crons;
  events: typeof events;
  "lib/authz": typeof lib_authz;
  "lib/caseCode": typeof lib_caseCode;
  "lib/caseContacts": typeof lib_caseContacts;
  "lib/caseIndex": typeof lib_caseIndex;
  "lib/handles": typeof lib_handles;
  "lib/push": typeof lib_push;
  "lib/rateLimits": typeof lib_rateLimits;
  "lib/validators": typeof lib_validators;
  maintenance: typeof maintenance;
  moderation: typeof moderation;
  notifications: typeof notifications;
  organizations: typeof organizations;
  pledges: typeof pledges;
  search: typeof search;
  seed: typeof seed;
  users: typeof users;
}>;

/**
 * A utility for referencing Convex functions in your app's public API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = api.myModule.myFunction;
 * ```
 */
export declare const api: FilterApi<
  typeof fullApi,
  FunctionReference<any, "public">
>;

/**
 * A utility for referencing Convex functions in your app's internal API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = internal.myModule.myFunction;
 * ```
 */
export declare const internal: FilterApi<
  typeof fullApi,
  FunctionReference<any, "internal">
>;

export declare const components: {
  auth: import("@convex-dev/auth/_generated/component.js").ComponentApi<"auth">;
  authEmail: import("@convex-dev/auth/components/email/_generated/component.js").ComponentApi<"authEmail">;
  authGoogle: import("@convex-dev/auth/components/google/_generated/component.js").ComponentApi<"authGoogle">;
  resend: import("@convex-dev/resend/_generated/component.js").ComponentApi<"resend">;
  geospatial: import("@convex-dev/geospatial/_generated/component.js").ComponentApi<"geospatial">;
  pushNotifications: import("@convex-dev/expo-push-notifications/_generated/component.js").ComponentApi<"pushNotifications">;
  rateLimiter: import("@convex-dev/rate-limiter/_generated/component.js").ComponentApi<"rateLimiter">;
  aggregateCases: import("@convex-dev/aggregate/_generated/component.js").ComponentApi<"aggregateCases">;
  aggregateReactions: import("@convex-dev/aggregate/_generated/component.js").ComponentApi<"aggregateReactions">;
};

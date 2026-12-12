import { getAuthUserId } from "@convex-dev/auth/server";
import { ConvexError, v } from "convex/values";

import type { Id } from "./_generated/dataModel";
import { internalMutation, mutation, query } from "./_generated/server";
import { vGoogleProfile } from "@convex-dev/auth/methods/google/server";
import { requireUser } from "./lib/authz";
import { uniqueHandle } from "./lib/handles";
import { accountType, locale } from "./lib/validators";

export const createUserFromGoogle = internalMutation({
  args: {
    method: v.object({
      name: v.literal("google"),
      profile: vGoogleProfile,
    }),
  },
  returns: v.id("users"),
  handler: async (ctx, { method }) => {
    const { profile } = method;
    return await ctx.db.insert("users", {
      name: profile.name,
      email: profile.email,
      image: profile.picture,
      handle: await uniqueHandle(ctx, profile.email ?? profile.id, null),
      locale: "en",
      carePoints: 0,
      role: "member",
    });
  },
});

export const createUserFromEmail = internalMutation({
  args: {
    method: v.object({
      name: v.literal("emailMagicLink"),
      profile: v.object({}),
    }),
  },
  returns: v.id("users"),
  handler: async (ctx) => {
    return await ctx.db.insert("users", {
      locale: "en",
      carePoints: 0,
      role: "member",
    });
  },
});

export const me = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (userId === null) return null;
    return await ctx.db.get(userId);
  },
});

export const getById = query({
  args: { userId: v.id("users") },
  handler: async (ctx, { userId }) => {
    const user = await ctx.db.get(userId);
    if (user === null) return null;
    return {
      _id: user._id,
      name: user.name,
      handle: user.handle,
      image: user.image,
      bio: user.bio,
      carePoints: user.carePoints ?? 0,
    };
  },
});

export const updateProfile = mutation({
  args: {
    name: v.optional(v.string()),
    bio: v.optional(v.string()),
    locale: v.optional(locale),
    homeCityId: v.optional(v.id("cities")),
    homeAreaId: v.optional(v.id("areas")),
    accountType: v.optional(accountType),
    phone: v.optional(v.string()),
    backupPhone: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);

    const patch: {
      name?: string;
      bio?: string;
      locale?: "en" | "hi";
      homeCityId?: Id<"cities">;
      homeAreaId?: Id<"areas">;
      accountType?: "individual" | "organization";
      phone?: string;
      backupPhone?: string;
    } = {};

    if (args.name !== undefined) patch.name = args.name.trim().slice(0, 80);
    if (args.bio !== undefined) patch.bio = args.bio.trim().slice(0, 280);
    if (args.locale !== undefined) patch.locale = args.locale;
    if (args.homeCityId !== undefined) patch.homeCityId = args.homeCityId;
    if (args.homeAreaId !== undefined) {
      if ((await ctx.db.get(args.homeAreaId)) === null) {
        throw new ConvexError({ code: "NOT_FOUND", message: "Area not found." });
      }
      patch.homeAreaId = args.homeAreaId;
    }
    if (args.accountType !== undefined) patch.accountType = args.accountType;
    if (args.phone !== undefined) {
      const phone = args.phone.trim().slice(0, 24);
      if (phone.length > 0 && phone.length < 6) {
        throw new ConvexError({ code: "INVALID", message: "Add a valid phone number." });
      }
      patch.phone = phone.length > 0 ? phone : undefined;
    }
    if (args.backupPhone !== undefined) {
      const phone = args.backupPhone.trim().slice(0, 24);
      patch.backupPhone = phone.length > 0 ? phone : undefined;
    }

    if (Object.keys(patch).length > 0) await ctx.db.patch(user._id, patch);
  },
});

export const completeOnboarding = mutation({
  args: {
    name: v.string(),
    locale,
    homeCityId: v.optional(v.id("cities")),
    homeAreaId: v.optional(v.id("areas")),
    accountType: v.optional(accountType),
    phone: v.optional(v.string()),
    backupPhone: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    const handle = user.handle ?? (await uniqueHandle(ctx, args.name, user._id));

    if (args.homeAreaId !== undefined && (await ctx.db.get(args.homeAreaId)) === null) {
      throw new ConvexError({ code: "NOT_FOUND", message: "Area not found." });
    }

    const phone = args.phone?.trim().slice(0, 24);

    await ctx.db.patch(user._id, {
      name: args.name.trim().slice(0, 80),
      handle,
      locale: args.locale,
      homeCityId: args.homeCityId,
      homeAreaId: args.homeAreaId,
      accountType: args.accountType,
      phone: phone !== undefined && phone.length > 0 ? phone : undefined,
      backupPhone: args.backupPhone?.trim().slice(0, 24),
      onboardedAt: Date.now(),
    });
  },
});

export const setNotificationsPrompted = mutation({
  args: {},
  handler: async (ctx) => {
    const user = await requireUser(ctx);
    await ctx.db.patch(user._id, { notificationsPromptedAt: Date.now() });
  },
});

/**
 * Phone OTP is intentionally not wired until an SMS provider is configured.
 * The profile phone can still be collected and used as a case contact.
 */
export const requestPhoneVerification = mutation({
  args: { phone: v.string() },
  handler: async (ctx, args) => {
    await requireUser(ctx);
    const phone = args.phone.trim().slice(0, 24);
    if (phone.length < 6) {
      throw new ConvexError({ code: "INVALID", message: "Add a valid phone number." });
    }
    return { sent: false as const, reason: "not_configured" as const };
  },
});

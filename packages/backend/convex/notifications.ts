import type { MutationCtx } from "./_generated/server";
import type { Id } from "./_generated/dataModel";
import type { NotificationCategory } from "@karuna/shared";
import { pushNotifications } from "./lib/push";

type NotificationInput = {
  userId: Id<"users">;
  category: NotificationCategory;
  kind: string;
  title: string;
  body: string;
  caseId?: Id<"cases">;
  actorId?: Id<"users">;
  photoId?: Id<"_storage">;
  link?: string;
};

/**
 * Writes the in-app notification row. Push delivery is wired separately once
 * the Expo push component is configured with real project credentials; keeping
 * the row write here means nothing is lost if a push fails.
 */
export async function enqueueUserNotification(
  ctx: MutationCtx,
  input: NotificationInput,
): Promise<Id<"notifications">> {
  const notificationId = await ctx.db.insert("notifications", {
    userId: input.userId,
    category: input.category,
    kind: input.kind,
    title: input.title,
    body: input.body,
    caseId: input.caseId,
    actorId: input.actorId,
    photoId: input.photoId,
    link: input.link,
  });

  // Push is best-effort; the in-app row above is the source of truth.
  try {
    await pushNotifications.sendPushNotification(ctx, {
      userId: input.userId,
      notification: {
        title: input.title,
        body: input.body,
        data: {
          link: input.link ?? "",
          caseId: input.caseId ?? "",
        },
      },
      allowUnregisteredTokens: true,
    });
  } catch {
    // A missing or paused Expo token must never fail the domain mutation.
  }

  return notificationId;
}

import { v } from "convex/values";

import type { Id } from "./_generated/dataModel";
import { internalMutation } from "./_generated/server";
import { nextCaseCode } from "./lib/caseCode";
import { indexCase } from "./lib/caseIndex";
import { fuzzGeo } from "@karuna/shared";

const CITIES = [
  {
    name: "Bengaluru",
    state: "Karnataka",
    lat: 12.9716,
    lng: 77.5946,
    areas: [
      { name: "Indiranagar", slug: "indiranagar", lat: 12.9719, lng: 77.6412, radiusKm: 2.5 },
      { name: "Koramangala", slug: "koramangala", lat: 12.9352, lng: 77.6245, radiusKm: 2.5 },
    ],
  },
  {
    name: "Mumbai",
    state: "Maharashtra",
    lat: 19.076,
    lng: 72.8777,
    areas: [
      { name: "Bandra West", slug: "bandra-west", lat: 19.0607, lng: 72.8362, radiusKm: 3 },
      { name: "Pali Hill", slug: "pali-hill", lat: 19.0699, lng: 72.833, radiusKm: 1.5 },
      { name: "Carter Road", slug: "carter-road", lat: 19.065, lng: 72.82, radiusKm: 1.5 },
    ],
  },
];

const CASE_TEMPLATES = [
  {
    title: "Injured street dog near the market",
    description:
      "Limping badly on the front left leg, appears to have been hit by a vehicle. Friendly but scared, will let you approach with food.",
    species: "dog",
    condition: "injured",
    urgency: "critical",
    landmark: "Behind the vegetable market",
  },
  {
    title: "Kitten stuck in a drain",
    description:
      "Small kitten wedged in a storm drain, crying for the last few hours. Too deep to reach by hand.",
    species: "cat",
    condition: "trapped",
    urgency: "critical",
    landmark: "Storm drain at the corner of 5th cross",
  },
  {
    title: "Malnourished cow tied near the highway",
    description:
      "Skin and bones, no water in sight, tied with a short rope in the sun. Owner not present.",
    species: "cow",
    condition: "starving",
    urgency: "high",
    landmark: "Service road, opposite the petrol pump",
  },
  {
    title: "Injured pigeon on the footpath",
    description:
      "Wing looks broken, cannot fly. Sitting still on the pavement. Needs a rescue box and a vet.",
    species: "bird",
    condition: "injured",
    urgency: "medium",
    landmark: "Near the bus stop",
  },
  {
    title: "Mother dog with newborn puppies under a car",
    description:
      "Litter of four newborns under a parked car. Mother is nervous. Needs a safe space and food for the mother.",
    species: "dog",
    condition: "abandoned",
    urgency: "high",
    landmark: "Residential lane, under a white car",
  },
  {
    title: "Old dog with a skin infection",
    description:
      "Patchy fur, open sores on the back, very thin. Has been in the area a while, needs treatment.",
    species: "dog",
    condition: "sick",
    urgency: "medium",
    landmark: "Temple steps",
  },
  {
    title: "Cat with a wounded paw",
    description:
      "Deep cut on the front paw, bleeding slightly. Hiding under a parked two-wheeler.",
    species: "cat",
    condition: "injured",
    urgency: "high",
    landmark: "Outside the tea stall",
  },
  {
    title: "Abandoned puppy in a cardboard box",
    description:
      "Someone left a puppy in a box on the roadside. Looks around four weeks old, dehydrated.",
    species: "dog",
    condition: "abandoned",
    urgency: "critical",
    landmark: "Bus shelter",
  },
  {
    title: "Dog hit by a scooter on the main road",
    description:
      "Dragging a hind leg after being clipped by a scooter. Conscious but in pain and lying near the median.",
    species: "dog",
    condition: "accident",
    urgency: "critical",
    landmark: "Median near the flyover",
  },
];

const CASE_STATUSES = ["reported", "dispatching", "on_site_care"] as const;

/**
 * Dev fixtures so the map is never empty while the UI is being built.
 * Run with: npx convex run seed:run
 */
export const run = internalMutation({
  args: { casesPerCity: v.optional(v.number()), reset: v.optional(v.boolean()) },
  handler: async (ctx, args) => {
    const perCity = args.casesPerCity ?? 6;

    if (args.reset) {
      for (const row of await ctx.db.query("caseContacts").collect()) await ctx.db.delete(row._id);
      for (const row of await ctx.db.query("caseBookmarks").collect()) await ctx.db.delete(row._id);
      for (const row of await ctx.db.query("pledges").collect()) await ctx.db.delete(row._id);
      for (const row of await ctx.db.query("events").collect()) await ctx.db.delete(row._id);
      for (const row of await ctx.db.query("caseUpdates").collect()) await ctx.db.delete(row._id);
      for (const row of await ctx.db.query("caseCommitments").collect()) await ctx.db.delete(row._id);
      for (const row of await ctx.db.query("comments").collect()) await ctx.db.delete(row._id);
      for (const row of await ctx.db.query("reactions").collect()) await ctx.db.delete(row._id);
      for (const row of await ctx.db.query("cases").collect()) await ctx.db.delete(row._id);
      for (const row of await ctx.db.query("posts").collect()) await ctx.db.delete(row._id);
      for (const row of await ctx.db.query("notifications").collect()) await ctx.db.delete(row._id);
      for (const row of await ctx.db.query("orgMembers").collect()) await ctx.db.delete(row._id);
      for (const row of await ctx.db.query("organizations").collect()) await ctx.db.delete(row._id);
      for (const row of await ctx.db.query("areas").collect()) await ctx.db.delete(row._id);
      for (const row of await ctx.db.query("counters").collect()) await ctx.db.delete(row._id);
      for (const row of await ctx.db.query("cities").collect()) await ctx.db.delete(row._id);
    }

    const seededUsers = await ctx.db.query("users").collect();
    let reporter = seededUsers[0];
    if (reporter === undefined) {
      const reporterId = await ctx.db.insert("users", {
        name: "Karuna Seed Volunteer",
        handle: "karuna-seed",
        locale: "en",
        carePoints: 0,
        role: "admin",
      });
      reporter = (await ctx.db.get(reporterId))!;
    }

    let created = 0;
    const now = Date.now();

    for (const city of CITIES) {
      const existingCity = await ctx.db
        .query("cities")
        .withIndex("by_name", (q) => q.eq("name", city.name))
        .unique();

      const cityId =
        existingCity?._id ??
        (await ctx.db.insert("cities", {
          name: city.name,
          state: city.state,
          center: { lat: city.lat, lng: city.lng },
          bounds: {
            ne: { lat: city.lat + 0.25, lng: city.lng + 0.25 },
            sw: { lat: city.lat - 0.25, lng: city.lng - 0.25 },
          },
        }));

      const cityAreas: { id: Id<"areas">; name: string; lat: number; lng: number }[] = [];

      for (const area of city.areas) {
        const existingArea = await ctx.db
          .query("areas")
          .withIndex("by_slug", (q) => q.eq("slug", area.slug))
          .unique();

        const areaId =
          existingArea?._id ??
          (await ctx.db.insert("areas", {
            name: area.name,
            slug: area.slug,
            cityId,
            center: { lat: area.lat, lng: area.lng },
            radiusKm: area.radiusKm,
            active: true,
          }));

        cityAreas.push({ id: areaId, name: area.name, lat: area.lat, lng: area.lng });
      }

      const cityCaseIds: Id<"cases">[] = [];

      for (let i = 0; i < perCity; i++) {
        const template = CASE_TEMPLATES[(i + city.name.length) % CASE_TEMPLATES.length]!;
        const area = cityAreas[i % cityAreas.length]!;

        // Spread points around their locality rather than the city centre.
        const jitterLat = Math.sin(i * 2.3 + area.lat) * 0.01;
        const jitterLng = Math.cos(i * 1.7 + area.lng) * 0.01;
        const geo = { lat: area.lat + jitterLat, lng: area.lng + jitterLng };
        const caseCode = await nextCaseCode(ctx, area.id);

        const caseId = await ctx.db.insert("cases", {
          title: template.title,
          description: template.description,
          species: template.species as "dog" | "cat" | "cow" | "bird" | "other",
          condition: template.condition as
            | "injured"
            | "accident"
            | "sick"
            | "starving"
            | "abandoned"
            | "trapped"
            | "abuse",
          urgency: template.urgency as "critical" | "high" | "medium" | "low",
          photoIds: [],
          geo,
          geoFuzzed: fuzzGeo(geo),
          geoSource: "gps",
          address: `${area.name}, ${city.name}`,
          landmark: template.landmark,
          cityId,
          areaId: area.id,
          reporterId: reporter._id,
          anonymous: false,
          caseCode,
          status: CASE_STATUSES[i % CASE_STATUSES.length]!,
          lastActivityAt: now,
        });

        const doc = await ctx.db.get(caseId);
        if (doc !== null) await indexCase(ctx, doc);
        cityCaseIds.push(caseId);
        created++;
      }

      const primaryArea = cityAreas[0]!;
      const orgSlug = `${city.name.toLowerCase()}-animal-rescue`;
      const existingOrg = await ctx.db
        .query("organizations")
        .withIndex("by_slug", (q) => q.eq("slug", orgSlug))
        .unique();

      const orgId =
        existingOrg?._id ??
        (await ctx.db.insert("organizations", {
          name: `${city.name} Animal Rescue`,
          slug: orgSlug,
          kind: "ngo",
          about: "Neighbourhood rescue coordination, transport and shelter support.",
          contact: "+91 98200 11223",
          cityIds: [cityId],
          areaIds: cityAreas.map((area) => area.id),
          address: `${primaryArea.name}, ${city.name}`,
          geo: { lat: primaryArea.lat, lng: primaryArea.lng },
          verifiedAt: now,
          createdBy: reporter._id,
        }));

      if (existingOrg === null) {
        await ctx.db.insert("orgMembers", {
          orgId,
          userId: reporter._id,
          role: "owner",
          status: "active",
        });
      }

      await ctx.db.insert("events", {
        title: "Free anti-rabies vaccination drive",
        description: "All community feeders and rescuers welcome.",
        kind: "vaccination_drive",
        orgId,
        authorId: reporter._id,
        areaId: primaryArea.id,
        cityId,
        venue: `${primaryArea.name} promenade`,
        geo: { lat: primaryArea.lat, lng: primaryArea.lng },
        startsAt: now + 2 * 24 * 60 * 60 * 1000,
        endsAt: now + 2 * 24 * 60 * 60 * 1000 + 4 * 60 * 60 * 1000,
        publishedAt: now,
      });

      const firstCaseId = cityCaseIds[0];

      if (firstCaseId !== undefined) {
        await ctx.db.insert("caseContacts", {
          caseId: firstCaseId,
          kind: "reporter",
          userId: reporter._id,
          name: reporter.name ?? "Seed reporter",
          phone: "+91 98201 55432",
          backupPhone: "+91 98204 11223",
          notifyOnUpdate: true,
          addedBy: reporter._id,
        });
        await ctx.db.insert("caseContacts", {
          caseId: firstCaseId,
          kind: "unregistered",
          name: "Rohan (gate guard)",
          phone: "+91 98190 33445",
          label: "On-site contact",
          notifyOnUpdate: false,
          addedBy: reporter._id,
        });
        await ctx.db.insert("caseBookmarks", {
          caseId: firstCaseId,
          userId: reporter._id,
        });
        await ctx.db.insert("pledges", {
          caseId: firstCaseId,
          userId: reporter._id,
          amountMinor: 250_000,
          currency: "INR",
          status: "pledged",
        });
      }

      const postId = await ctx.db.insert("posts", {
        authorId: reporter._id,
        kind: "community",
        category: "first_aid_tip",
        body: "Keep a clean towel, a carrier and a spare leash in the car. The first ten minutes matter most.",
        areaId: primaryArea.id,
        cityId,
        likeCount: 2,
        commentCount: 1,
        visibility: "public",
      });

      await ctx.db.insert("posts", {
        authorId: reporter._id,
        orgId,
        kind: "announcement",
        category: "shelter_update",
        body: "Shelter intake is open for injured strays this weekend. Call ahead before transport.",
        areaId: primaryArea.id,
        cityId,
        likeCount: 1,
        commentCount: 0,
        visibility: "public",
      });

      if (firstCaseId !== undefined) {
        await ctx.db.insert("posts", {
          authorId: reporter._id,
          kind: "resolution",
          caseId: firstCaseId,
          body: "Resolved: the injured dog was picked up, treated, and is resting at the shelter.",
          areaId: primaryArea.id,
          cityId,
          likeCount: 3,
          commentCount: 0,
          visibility: "public",
        });
      }

      const commentId = await ctx.db.insert("comments", {
        targetType: "post",
        targetId: postId,
        authorId: reporter._id,
        body: "Adding a spare leash and a bottle of water to my kit today.",
        likeCount: 1,
      });

      await ctx.db.insert("reactions", {
        userId: reporter._id,
        targetType: "post",
        targetId: postId,
        kind: "care",
      });
      await ctx.db.insert("reactions", {
        userId: reporter._id,
        targetType: "comment",
        targetId: commentId,
        kind: "care",
      });

      await ctx.db.insert("notifications", {
        userId: reporter._id,
        category: "rescue",
        kind: "reminder",
        title: "Pickup reminder",
        body: `A case in ${primaryArea.name} is waiting for transport.`,
        caseId: firstCaseId,
        link: firstCaseId ? `/cases/${firstCaseId}` : undefined,
        readAt: undefined,
      });
    }

    return { created, at: now };
  },
});

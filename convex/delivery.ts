import { ConvexError, v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { getCurrentUser, requireAdmin } from "./lib/auth.ts";
import type { Id } from "./_generated/dataModel.d.ts";

// ─── Helpers ────────────────────────────────────────────────────────────────

async function getSettings(ctx: Parameters<typeof requireAdmin>[0]) {
  return await ctx.db.query("delivery_settings").first();
}

/**
 * Applies the Afritrader markup to a base rate.
 * Returns the final rate charged to the customer.
 */
export function applyMarkup(
  baseRate: number,
  markupType: "percentage" | "flat",
  markupValue: number,
): number {
  if (markupType === "percentage") {
    return Math.round((baseRate * (1 + markupValue / 100)) * 100) / 100;
  }
  return Math.round((baseRate + markupValue) * 100) / 100;
}

// ─── Delivery Settings (admin) ────────────────────────────────────────────────

export const getDeliverySettings = query({
  args: {},
  handler: async (ctx) => {
    return await ctx.db.query("delivery_settings").first();
  },
});

export const upsertDeliverySettings = mutation({
  args: {
    markupType: v.union(v.literal("percentage"), v.literal("flat")),
    markupValue: v.number(),
    freeShippingThreshold: v.optional(v.number()),
    currency: v.string(),
  },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);
    const existing = await ctx.db.query("delivery_settings").first();
    if (existing) {
      await ctx.db.patch(existing._id, args);
    } else {
      await ctx.db.insert("delivery_settings", args);
    }
  },
});

// ─── Delivery Zones (admin) ───────────────────────────────────────────────────

export const listDeliveryZones = query({
  args: {},
  handler: async (ctx) => {
    return await ctx.db.query("delivery_zones").collect();
  },
});

export const createDeliveryZone = mutation({
  args: {
    name: v.string(),
    type: v.union(v.literal("local"), v.literal("international")),
    countries: v.array(v.string()),
    description: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);
    return await ctx.db.insert("delivery_zones", {
      ...args,
      isActive: true,
    });
  },
});

export const updateDeliveryZone = mutation({
  args: {
    zoneId: v.id("delivery_zones"),
    name: v.optional(v.string()),
    type: v.optional(v.union(v.literal("local"), v.literal("international"))),
    countries: v.optional(v.array(v.string())),
    description: v.optional(v.string()),
    isActive: v.optional(v.boolean()),
  },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);
    const { zoneId, ...rest } = args;
    // Remove undefined fields before patching
    const patch = Object.fromEntries(
      Object.entries(rest).filter(([, v]) => v !== undefined),
    ) as Partial<typeof rest>;
    await ctx.db.patch(zoneId, patch);
  },
});

export const deleteDeliveryZone = mutation({
  args: { zoneId: v.id("delivery_zones") },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);
    // Delete associated methods first
    const methods = await ctx.db
      .query("delivery_methods")
      .withIndex("by_zone", (q) => q.eq("zoneId", args.zoneId))
      .collect();
    for (const m of methods) {
      await ctx.db.delete(m._id);
    }
    await ctx.db.delete(args.zoneId);
  },
});

// ─── Delivery Methods (admin) ─────────────────────────────────────────────────

export const listDeliveryMethods = query({
  args: { zoneId: v.optional(v.id("delivery_zones")) },
  handler: async (ctx, args) => {
    if (args.zoneId) {
      return await ctx.db
        .query("delivery_methods")
        .withIndex("by_zone", (q) => q.eq("zoneId", args.zoneId!))
        .collect();
    }
    return await ctx.db.query("delivery_methods").collect();
  },
});

export const createDeliveryMethod = mutation({
  args: {
    zoneId: v.id("delivery_zones"),
    name: v.string(),
    carrier: v.string(),
    baseRate: v.number(),
    estimatedDays: v.string(),
  },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);
    return await ctx.db.insert("delivery_methods", {
      ...args,
      isActive: true,
    });
  },
});

export const updateDeliveryMethod = mutation({
  args: {
    methodId: v.id("delivery_methods"),
    name: v.optional(v.string()),
    carrier: v.optional(v.string()),
    baseRate: v.optional(v.number()),
    estimatedDays: v.optional(v.string()),
    isActive: v.optional(v.boolean()),
  },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);
    const { methodId, ...rest } = args;
    const patch = Object.fromEntries(
      Object.entries(rest).filter(([, v]) => v !== undefined),
    ) as Partial<typeof rest>;
    await ctx.db.patch(methodId, patch);
  },
});

export const deleteDeliveryMethod = mutation({
  args: { methodId: v.id("delivery_methods") },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);
    await ctx.db.delete(args.methodId);
  },
});

// ─── Public: get available methods for a destination ─────────────────────────

export const getAvailableMethodsForCountry = query({
  args: { countryCode: v.string() },
  handler: async (ctx, args) => {
    const settings = await getSettings(ctx);
    const zones = await ctx.db
      .query("delivery_zones")
      .withIndex("by_active", (q) => q.eq("isActive", true))
      .collect();

    // Find matching zones: a zone covers this country if it includes the code
    // or if it's local and code is in the list, or international and it is listed
    const matchingZoneIds: Id<"delivery_zones">[] = zones
      .filter(
        (z) =>
          z.countries.includes(args.countryCode.toUpperCase()) ||
          z.countries.includes("*"), // wildcard
      )
      .map((z) => z._id);

    if (matchingZoneIds.length === 0) return [];

    const methods: Array<{
      _id: Id<"delivery_methods">;
      zoneId: Id<"delivery_zones">;
      zoneName: string;
      zoneType: "local" | "international";
      name: string;
      carrier: string;
      baseRate: number;
      finalRate: number;
      estimatedDays: string;
    }> = [];

    for (const zoneId of matchingZoneIds) {
      const zone = zones.find((z) => z._id === zoneId);
      if (!zone) continue;
      const zoneMethods = await ctx.db
        .query("delivery_methods")
        .withIndex("by_zone_active", (q) =>
          q.eq("zoneId", zoneId).eq("isActive", true),
        )
        .collect();
      for (const m of zoneMethods) {
        const finalRate =
          settings
            ? applyMarkup(m.baseRate, settings.markupType, settings.markupValue)
            : m.baseRate;
        methods.push({
          _id: m._id,
          zoneId,
          zoneName: zone.name,
          zoneType: zone.type,
          name: m.name,
          carrier: m.carrier,
          baseRate: m.baseRate,
          finalRate,
          estimatedDays: m.estimatedDays,
        });
      }
    }

    // Sort: local first, then by finalRate
    methods.sort((a, b) => {
      if (a.zoneType !== b.zoneType) return a.zoneType === "local" ? -1 : 1;
      return a.finalRate - b.finalRate;
    });

    return methods;
  },
});

// ─── Calculate delivery fee for an order ─────────────────────────────────────

export const calculateDeliveryFee = query({
  args: {
    methodId: v.id("delivery_methods"),
    orderSubtotal: v.number(),
  },
  handler: async (ctx, args) => {
    const method = await ctx.db.get(args.methodId);
    if (!method) throw new ConvexError({ message: "Delivery method not found", code: "NOT_FOUND" });

    const settings = await ctx.db.query("delivery_settings").first();

    // Free shipping threshold
    if (
      settings?.freeShippingThreshold &&
      args.orderSubtotal >= settings.freeShippingThreshold
    ) {
      return { fee: 0, isFree: true };
    }

    const fee = settings
      ? applyMarkup(method.baseRate, settings.markupType, settings.markupValue)
      : method.baseRate;

    return { fee, isFree: false };
  },
});

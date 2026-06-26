import { ConvexError, v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { getCurrentUser, getCurrentUserOrNull, requireAdmin } from "./lib/auth.ts";

export const getMyVendor = query({
  args: {},
  handler: async (ctx) => {
    const user = await getCurrentUserOrNull(ctx);
    if (!user?.vendorId) return null;
    return await ctx.db.get(user.vendorId);
  },
});

export const getVendorById = query({
  args: { vendorId: v.id("vendors") },
  handler: async (ctx, args) => {
    return await ctx.db.get(args.vendorId);
  },
});

export const listApprovedVendors = query({
  args: {},
  handler: async (ctx) => {
    return await ctx.db
      .query("vendors")
      .withIndex("by_status", (q) => q.eq("status", "approved"))
      .collect();
  },
});

export const getVendorPublicProfile = query({
  args: { vendorId: v.id("vendors") },
  handler: async (ctx, args) => {
    const vendor = await ctx.db.get(args.vendorId);
    if (!vendor || vendor.status !== "approved") return null;
    const products = await ctx.db
      .query("products")
      .withIndex("by_vendor", (q) => q.eq("vendorId", args.vendorId))
      .filter((q) => q.eq(q.field("status"), "active"))
      .take(24);
    return { ...vendor, products };
  },
});

export const listAllVendors = query({
  args: {},
  handler: async (ctx) => {
    await requireAdmin(ctx);
    return await ctx.db.query("vendors").collect();
  },
});

export const updateVendorStatus = mutation({
  args: {
    vendorId: v.id("vendors"),
    status: v.union(v.literal("approved"), v.literal("suspended"), v.literal("pending")),
  },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);
    const vendor = await ctx.db.get(args.vendorId);
    if (!vendor) throw new ConvexError({ message: "Vendor not found", code: "NOT_FOUND" });

    await ctx.db.patch(args.vendorId, { status: args.status });

    // Sync vendorStatus on the user
    const owner = await ctx.db.get(vendor.ownerId);
    if (owner) {
      await ctx.db.patch(owner._id, { vendorStatus: args.status });
    }
  },
});

export const updateVendorProfile = mutation({
  args: {
    name: v.optional(v.string()),
    description: v.optional(v.string()),
    logo: v.optional(v.string()),
    email: v.optional(v.string()),
    phone: v.optional(v.string()),
    address: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const user = await getCurrentUser(ctx);
    if (!user.vendorId) {
      throw new ConvexError({ message: "No vendor found", code: "NOT_FOUND" });
    }
    const updates: Partial<typeof args> = {};
    if (args.name !== undefined) updates.name = args.name;
    if (args.description !== undefined) updates.description = args.description;
    if (args.logo !== undefined) updates.logo = args.logo;
    if (args.email !== undefined) updates.email = args.email;
    if (args.phone !== undefined) updates.phone = args.phone;
    if (args.address !== undefined) updates.address = args.address;

    await ctx.db.patch(user.vendorId, updates);
  },
});

import { ConvexError, v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { getCurrentUser, requireAdmin } from "./lib/auth.ts";

export const updateCurrentUser = mutation({
  args: {},
  handler: async (ctx) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return null;

    const existing = await ctx.db
      .query("users")
      .withIndex("by_token", (q) => q.eq("tokenIdentifier", identity.tokenIdentifier))
      .unique();

    if (existing) {
      await ctx.db.patch(existing._id, {
        name: identity.name,
        email: identity.email,
        avatar: identity.profileUrl,
      });
      return existing._id;
    }

    return await ctx.db.insert("users", {
      tokenIdentifier: identity.tokenIdentifier,
      name: identity.name,
      email: identity.email,
      avatar: identity.profileUrl,
      role: "consumer",
    });
  },
});

export const getCurrentUserQuery = query({
  args: {},
  handler: async (ctx) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return null;

    return await ctx.db
      .query("users")
      .withIndex("by_token", (q) => q.eq("tokenIdentifier", identity.tokenIdentifier))
      .unique();
  },
});

export const listUsers = query({
  args: {},
  handler: async (ctx) => {
    await requireAdmin(ctx);
    return await ctx.db.query("users").collect();
  },
});

export const updateUserRole = mutation({
  args: {
    userId: v.id("users"),
    role: v.union(
      v.literal("admin"),
      v.literal("vendor"),
      v.literal("business_buyer"),
      v.literal("consumer"),
    ),
  },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);
    await ctx.db.patch(args.userId, { role: args.role });
  },
});

export const applyAsVendor = mutation({
  args: {
    vendorName: v.string(),
    description: v.optional(v.string()),
    email: v.optional(v.string()),
    phone: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const user = await getCurrentUser(ctx);
    if (user.vendorId) {
      throw new ConvexError({ message: "Already have a vendor application", code: "CONFLICT" });
    }

    const vendorId = await ctx.db.insert("vendors", {
      name: args.vendorName,
      description: args.description,
      ownerId: user._id,
      status: "pending",
      email: args.email,
      phone: args.phone,
    });

    await ctx.db.patch(user._id, {
      role: "vendor",
      vendorId,
      vendorStatus: "pending",
    });

    return vendorId;
  },
});

export const deactivateUser = mutation({
  args: {
    userId: v.id("users"),
    deactivate: v.boolean(),
  },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);
    const target = await ctx.db.get(args.userId);
    if (!target) throw new ConvexError({ message: "User not found", code: "NOT_FOUND" });
    if (target.role === "admin") {
      throw new ConvexError({ message: "Cannot deactivate an admin account", code: "FORBIDDEN" });
    }
    await ctx.db.patch(args.userId, { isDeactivated: args.deactivate });
  },
});

export const upgradeToBusinessBuyer = mutation({
  args: {
    companyName: v.string(),
    taxId: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const user = await getCurrentUser(ctx);
    await ctx.db.patch(user._id, {
      role: "business_buyer",
      companyName: args.companyName,
      taxId: args.taxId,
      creditLimit: 5000,
    });
  },
});

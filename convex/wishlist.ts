import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { getCurrentUser } from "./lib/auth.ts";

export const getMyWishlist = query({
  args: {},
  handler: async (ctx) => {
    const user = await getCurrentUser(ctx);
    const items = await ctx.db
      .query("wishlist_items")
      .withIndex("by_user", (q) => q.eq("userId", user._id))
      .collect();

    const products = await Promise.all(
      items.map(async (item) => {
        const product = await ctx.db.get(item.productId);
        return product ? { wishlistItemId: item._id, ...product } : null;
      }),
    );
    return products.filter((p): p is NonNullable<typeof p> => p !== null);
  },
});

export const isWishlisted = query({
  args: { productId: v.id("products") },
  handler: async (ctx, args) => {
    const user = await getCurrentUser(ctx);
    const item = await ctx.db
      .query("wishlist_items")
      .withIndex("by_user_and_product", (q) =>
        q.eq("userId", user._id).eq("productId", args.productId),
      )
      .unique();
    return !!item;
  },
});

export const toggleWishlist = mutation({
  args: { productId: v.id("products") },
  handler: async (ctx, args) => {
    const user = await getCurrentUser(ctx);
    const existing = await ctx.db
      .query("wishlist_items")
      .withIndex("by_user_and_product", (q) =>
        q.eq("userId", user._id).eq("productId", args.productId),
      )
      .unique();

    if (existing) {
      await ctx.db.delete(existing._id);
      return false; // removed
    } else {
      await ctx.db.insert("wishlist_items", {
        userId: user._id,
        productId: args.productId,
      });
      return true; // added
    }
  },
});

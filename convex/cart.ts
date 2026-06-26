import { ConvexError, v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { getCurrentUser } from "./lib/auth.ts";

export const getMyCart = query({
  args: {},
  handler: async (ctx) => {
    const user = await getCurrentUser(ctx);
    const cart = await ctx.db
      .query("carts")
      .withIndex("by_user", (q) => q.eq("userId", user._id))
      .unique();

    if (!cart) return { items: [] };

    // Enrich with product details
    const enriched = await Promise.all(
      cart.items.map(async (item) => {
        const product = await ctx.db.get(item.productId);
        return { ...item, product };
      }),
    );

    return { ...cart, items: enriched };
  },
});

export const addToCart = mutation({
  args: {
    productId: v.id("products"),
    quantity: v.number(),
  },
  handler: async (ctx, args) => {
    const user = await getCurrentUser(ctx);
    const product = await ctx.db.get(args.productId);
    if (!product) throw new ConvexError({ message: "Product not found", code: "NOT_FOUND" });
    if (product.stock < args.quantity) {
      throw new ConvexError({ message: "Insufficient stock", code: "BAD_REQUEST" });
    }

    const cart = await ctx.db
      .query("carts")
      .withIndex("by_user", (q) => q.eq("userId", user._id))
      .unique();

    if (!cart) {
      await ctx.db.insert("carts", {
        userId: user._id,
        items: [{ productId: args.productId, quantity: args.quantity }],
      });
    } else {
      const existing = cart.items.find((i) => i.productId === args.productId);
      const newItems = existing
        ? cart.items.map((i) =>
            i.productId === args.productId
              ? { ...i, quantity: i.quantity + args.quantity }
              : i,
          )
        : [...cart.items, { productId: args.productId, quantity: args.quantity }];
      await ctx.db.patch(cart._id, { items: newItems });
    }
  },
});

export const updateCartItem = mutation({
  args: {
    productId: v.id("products"),
    quantity: v.number(),
  },
  handler: async (ctx, args) => {
    const user = await getCurrentUser(ctx);
    const cart = await ctx.db
      .query("carts")
      .withIndex("by_user", (q) => q.eq("userId", user._id))
      .unique();
    if (!cart) return;

    const newItems =
      args.quantity <= 0
        ? cart.items.filter((i) => i.productId !== args.productId)
        : cart.items.map((i) =>
            i.productId === args.productId ? { ...i, quantity: args.quantity } : i,
          );

    await ctx.db.patch(cart._id, { items: newItems });
  },
});

export const clearCart = mutation({
  args: {},
  handler: async (ctx) => {
    const user = await getCurrentUser(ctx);
    const cart = await ctx.db
      .query("carts")
      .withIndex("by_user", (q) => q.eq("userId", user._id))
      .unique();
    if (cart) await ctx.db.patch(cart._id, { items: [] });
  },
});

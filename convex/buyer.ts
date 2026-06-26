import { ConvexError, v } from "convex/values";
import { mutation } from "./_generated/server";
import { getCurrentUser } from "./lib/auth.ts";
import type { Id } from "./_generated/dataModel.d.ts";

export const addMultipleToCart = mutation({
  args: {
    items: v.array(
      v.object({
        productId: v.id("products"),
        quantity: v.number(),
      }),
    ),
  },
  handler: async (ctx, args) => {
    const user = await getCurrentUser(ctx);

    // Validate stock for all items
    for (const item of args.items) {
      if (item.quantity <= 0) continue;
      const product = await ctx.db.get(item.productId);
      if (!product) throw new ConvexError({ message: "Product not found", code: "NOT_FOUND" });
      if (product.stock < item.quantity) {
        throw new ConvexError({
          message: `Insufficient stock for ${product.name}`,
          code: "BAD_REQUEST",
        });
      }
    }

    const validItems = args.items.filter((i) => i.quantity > 0);
    if (validItems.length === 0) {
      throw new ConvexError({ message: "No items to add", code: "BAD_REQUEST" });
    }

    let cart = await ctx.db
      .query("carts")
      .withIndex("by_user", (q) => q.eq("userId", user._id))
      .unique();

    if (!cart) {
      await ctx.db.insert("carts", { userId: user._id, items: validItems });
    } else {
      const cartItems = [...cart.items];
      for (const newItem of validItems) {
        const idx = cartItems.findIndex((ci) => ci.productId === newItem.productId);
        if (idx >= 0) {
          cartItems[idx] = { ...cartItems[idx], quantity: cartItems[idx].quantity + newItem.quantity };
        } else {
          cartItems.push(newItem);
        }
      }
      await ctx.db.patch(cart._id, { items: cartItems });
    }

    return validItems.length;
  },
});

export const reorderItems = mutation({
  args: { orderId: v.id("orders") },
  handler: async (ctx, args) => {
    const user = await getCurrentUser(ctx);
    const order = await ctx.db.get(args.orderId);
    if (!order) throw new ConvexError({ message: "Order not found", code: "NOT_FOUND" });
    if (order.buyerId !== user._id) {
      throw new ConvexError({ message: "Forbidden", code: "FORBIDDEN" });
    }

    // Re-add available items
    const itemsToAdd: Array<{ productId: Id<"products">; quantity: number }> = [];
    for (const item of order.items) {
      const product = await ctx.db.get(item.productId);
      if (product && product.status === "active" && product.stock > 0) {
        itemsToAdd.push({
          productId: item.productId,
          quantity: Math.min(item.quantity, product.stock),
        });
      }
    }

    if (itemsToAdd.length === 0) {
      throw new ConvexError({
        message: "No items from this order are currently available",
        code: "BAD_REQUEST",
      });
    }

    let cart = await ctx.db
      .query("carts")
      .withIndex("by_user", (q) => q.eq("userId", user._id))
      .unique();

    if (!cart) {
      await ctx.db.insert("carts", { userId: user._id, items: itemsToAdd });
    } else {
      const cartItems = [...cart.items];
      for (const newItem of itemsToAdd) {
        const idx = cartItems.findIndex((ci) => ci.productId === newItem.productId);
        if (idx >= 0) {
          cartItems[idx] = { ...cartItems[idx], quantity: cartItems[idx].quantity + newItem.quantity };
        } else {
          cartItems.push(newItem);
        }
      }
      await ctx.db.patch(cart._id, { items: cartItems });
    }

    return itemsToAdd.length;
  },
});

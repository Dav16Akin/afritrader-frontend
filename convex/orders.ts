import { ConvexError, v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { getCurrentUser, requireAdmin } from "./lib/auth.ts";
import { paginationOptsValidator } from "convex/server";
import type { Id } from "./_generated/dataModel.d.ts";
import { internal } from "./_generated/api";
import { applyMarkup } from "./delivery.ts";

const shippingAddressValidator = v.object({
  name: v.string(),
  line1: v.string(),
  line2: v.optional(v.string()),
  city: v.string(),
  state: v.string(),
  zip: v.string(),
  country: v.string(),
});

export const placeOrder = mutation({
  args: {
    shippingAddress: shippingAddressValidator,
    poNumber: v.optional(v.string()),
    notes: v.optional(v.string()),
    deliveryMethodId: v.optional(v.id("delivery_methods")),
  },
  handler: async (ctx, args) => {
    const user = await getCurrentUser(ctx);
    const cart = await ctx.db
      .query("carts")
      .withIndex("by_user", (q) => q.eq("userId", user._id))
      .unique();

    if (!cart || cart.items.length === 0) {
      throw new ConvexError({ message: "Cart is empty", code: "BAD_REQUEST" });
    }

    const isBusinessBuyer = user.role === "business_buyer";

    // Resolve delivery fee
    let deliveryFee = 0;
    if (args.deliveryMethodId) {
      const method = await ctx.db.get(args.deliveryMethodId);
      if (method) {
        const settings = await ctx.db.query("delivery_settings").first();
        if (settings) {
          deliveryFee = applyMarkup(method.baseRate, settings.markupType, settings.markupValue);
        } else {
          deliveryFee = method.baseRate;
        }
      }
    }

    // Group items by vendor
    const vendorItemsMap = new Map<Id<"vendors">, Array<{ productId: Id<"products">; quantity: number }>>();
    for (const item of cart.items) {
      const product = await ctx.db.get(item.productId);
      if (!product) continue;
      if (!vendorItemsMap.has(product.vendorId)) {
        vendorItemsMap.set(product.vendorId, []);
      }
      vendorItemsMap.get(product.vendorId)!.push(item);
    }

    const orderIds: Id<"orders">[] = [];
    const vendorCount = vendorItemsMap.size;
    // Split delivery fee evenly across vendor orders
    const feePerOrder = vendorCount > 0 ? Math.round((deliveryFee / vendorCount) * 100) / 100 : 0;

    for (const [vendorId, items] of vendorItemsMap.entries()) {
      const lineItems: Array<{
        productId: Id<"products">;
        productName: string;
        quantity: number;
        unitPrice: number;
        subtotal: number;
      }> = [];

      for (const item of items) {
        const product = await ctx.db.get(item.productId);
        if (!product) throw new ConvexError({ message: "Product not found", code: "NOT_FOUND" });
        const isWholesale = isBusinessBuyer && item.quantity >= product.minWholesaleQty;
        const unitPrice = isWholesale ? product.wholesalePrice : product.retailPrice;
        lineItems.push({
          productId: item.productId,
          productName: product.name,
          quantity: item.quantity,
          unitPrice,
          subtotal: unitPrice * item.quantity,
        });
      }

      const subtotal = lineItems.reduce((s, i) => s + i.subtotal, 0);
      const tax = Math.round(subtotal * 0.1 * 100) / 100;

      // Apply free shipping threshold check per order
      let appliedFee = feePerOrder;
      if (args.deliveryMethodId) {
        const settings = await ctx.db.query("delivery_settings").first();
        if (settings?.freeShippingThreshold && subtotal >= settings.freeShippingThreshold) {
          appliedFee = 0;
        }
      }

      const total = subtotal + tax + appliedFee;
      const orderNumber =
        "ORD-" +
        Date.now().toString(36).toUpperCase() +
        "-" +
        Math.random().toString(36).slice(2, 5).toUpperCase();

      const orderId = await ctx.db.insert("orders", {
        buyerId: user._id,
        vendorId,
        orderNumber,
        items: lineItems,
        subtotal,
        tax,
        total,
        poNumber: args.poNumber,
        notes: args.notes,
        isPo: isBusinessBuyer && !!args.poNumber,
        status: "pending",
        shippingAddress: args.shippingAddress,
        deliveryMethodId: args.deliveryMethodId,
        deliveryFee: appliedFee,
      });

      orderIds.push(orderId);

      // Deduct stock
      for (const item of items) {
        const product = await ctx.db.get(item.productId);
        if (product) {
          await ctx.db.patch(item.productId, { stock: Math.max(0, product.stock - item.quantity) });
        }
      }
    }

    await ctx.db.patch(cart._id, { items: [] });

    // Send email notifications for each order placed
    for (const orderId of orderIds) {
      const order = await ctx.db.get(orderId);
      if (!order) continue;
      const vendor = await ctx.db.get(order.vendorId);
      if (!vendor) continue;

      // Email to buyer
      if (user.email) {
        await ctx.scheduler.runAfter(0, internal.emails.sendOrderConfirmationToBuyer, {
          buyerEmail: user.email,
          buyerName: user.name,
          orderNumber: order.orderNumber,
          items: order.items,
          subtotal: order.subtotal,
          tax: order.tax,
          total: order.total,
          vendorName: vendor.name,
          shippingAddress: order.shippingAddress,
        });
      }

      // Email to vendor
      if (vendor.email) {
        await ctx.scheduler.runAfter(0, internal.emails.sendNewOrderToVendor, {
          vendorEmail: vendor.email,
          vendorName: vendor.name,
          orderNumber: order.orderNumber,
          buyerName: user.name,
          items: order.items,
          total: order.total,
        });
      }
    }

    return orderIds;
  },
});

export const getMyOrders = query({
  args: { paginationOpts: paginationOptsValidator },
  handler: async (ctx, args) => {
    const user = await getCurrentUser(ctx);
    return await ctx.db
      .query("orders")
      .withIndex("by_buyer", (q) => q.eq("buyerId", user._id))
      .order("desc")
      .paginate(args.paginationOpts);
  },
});

export const getOrderById = query({
  args: { orderId: v.id("orders") },
  handler: async (ctx, args) => {
    const user = await getCurrentUser(ctx);
    const order = await ctx.db.get(args.orderId);
    if (!order) throw new ConvexError({ message: "Order not found", code: "NOT_FOUND" });

    if (
      user.role !== "admin" &&
      order.buyerId !== user._id &&
      order.vendorId !== user.vendorId
    ) {
      throw new ConvexError({ message: "Forbidden", code: "FORBIDDEN" });
    }

    const vendor = await ctx.db.get(order.vendorId);
    const buyer = await ctx.db.get(order.buyerId);
    return { ...order, vendor, buyer };
  },
});

export const getVendorOrders = query({
  args: { paginationOpts: paginationOptsValidator },
  handler: async (ctx, args) => {
    const user = await getCurrentUser(ctx);
    if (!user.vendorId) return { page: [], isDone: true, continueCursor: "" };
    return await ctx.db
      .query("orders")
      .withIndex("by_vendor", (q) => q.eq("vendorId", user.vendorId!))
      .order("desc")
      .paginate(args.paginationOpts);
  },
});

export const updateOrderStatus = mutation({
  args: {
    orderId: v.id("orders"),
    status: v.union(
      v.literal("confirmed"),
      v.literal("processing"),
      v.literal("shipped"),
      v.literal("delivered"),
      v.literal("cancelled"),
    ),
    trackingNumber: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const user = await getCurrentUser(ctx);
    const order = await ctx.db.get(args.orderId);
    if (!order) throw new ConvexError({ message: "Order not found", code: "NOT_FOUND" });

    if (user.role !== "admin" && order.vendorId !== user.vendorId) {
      throw new ConvexError({ message: "Forbidden", code: "FORBIDDEN" });
    }

    await ctx.db.patch(args.orderId, {
      status: args.status,
      ...(args.trackingNumber ? { trackingNumber: args.trackingNumber } : {}),
    });

    // Notify buyer of status change for key statuses
    const notifyStatuses = ["confirmed", "processing", "shipped", "delivered", "cancelled"];
    if (notifyStatuses.includes(args.status)) {
      const buyer = await ctx.db.get(order.buyerId);
      if (buyer?.email) {
        await ctx.scheduler.runAfter(0, internal.emails.sendOrderStatusUpdateToBuyer, {
          buyerEmail: buyer.email,
          buyerName: buyer.name,
          orderNumber: order.orderNumber,
          status: args.status,
          trackingNumber: args.trackingNumber,
        });
      }
    }
  },
});

export const getAllOrders = query({
  args: { paginationOpts: paginationOptsValidator },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);
    return await ctx.db.query("orders").order("desc").paginate(args.paginationOpts);
  },
});

import { ConvexError, v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { getCurrentUser, requireAdmin } from "./lib/auth.ts";
import { paginationOptsValidator } from "convex/server";
import type { Id } from "./_generated/dataModel.d.ts";
import type { MutationCtx, QueryCtx } from "./_generated/server.d.ts";

// ─── Helpers ─────────────────────────────────────────────────────────────────

export function applyPaymentMarkup(
  baseFee: number,
  markupType: "percentage" | "flat",
  markupValue: number,
): number {
  if (markupType === "percentage") {
    return Math.round(baseFee * (1 + markupValue / 100) * 100) / 100;
  }
  return Math.round((baseFee + markupValue) * 100) / 100;
}

export function calcProcessingFee(
  amount: number,
  feeType: "percentage" | "flat",
  feeValue: number,
): number {
  if (feeType === "percentage") {
    return Math.round(amount * (feeValue / 100) * 100) / 100;
  }
  return feeValue;
}

async function getOrCreateWallet(ctx: MutationCtx, userId: Id<"users">): Promise<Id<"wallets">> {
  const existing = await ctx.db
    .query("wallets")
    .withIndex("by_user", (q) => q.eq("userId", userId))
    .unique();
  if (existing) return existing._id;
  const settings = await ctx.db.query("payment_settings").first();
  return await ctx.db.insert("wallets", {
    userId,
    balance: 0,
    currency: settings?.currency ?? "USD",
    isActive: true,
  });
}

// ─── Payment Settings ─────────────────────────────────────────────────────────

export const getPaymentSettings = query({
  args: {},
  handler: async (ctx) => {
    return await ctx.db.query("payment_settings").first();
  },
});

export const upsertPaymentSettings = mutation({
  args: {
    commissionRate: v.number(),
    markupType: v.union(v.literal("percentage"), v.literal("flat")),
    markupValue: v.number(),
    currency: v.string(),
    defaultRailId: v.optional(v.id("payment_rails")),
  },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);
    const existing = await ctx.db.query("payment_settings").first();
    if (existing) {
      await ctx.db.patch(existing._id, args);
    } else {
      await ctx.db.insert("payment_settings", args);
    }
  },
});

// ─── Payment Rails ────────────────────────────────────────────────────────────

export const listPaymentRails = query({
  args: {},
  handler: async (ctx) => {
    return await ctx.db.query("payment_rails").collect();
  },
});

export const getActiveRailsForCountry = query({
  args: { countryCode: v.string() },
  handler: async (ctx, args) => {
    const settings = await ctx.db.query("payment_settings").first();
    const rails = await ctx.db
      .query("payment_rails")
      .withIndex("by_active", (q) => q.eq("isActive", true))
      .collect();

    const code = args.countryCode.toUpperCase();
    const matching = rails.filter(
      (r) => r.supportedCountries.includes(code) || r.supportedCountries.includes("*"),
    );

    return matching.map((r) => {
      // Calculate example fee on $100 with markup
      const baseFee = calcProcessingFee(100, r.processingFeeType, r.processingFeeValue);
      const finalFee = settings
        ? applyPaymentMarkup(baseFee, settings.markupType, settings.markupValue)
        : baseFee;
      return {
        ...r,
        exampleFeeOn100: finalFee,
        markupInfo: settings
          ? { type: settings.markupType, value: settings.markupValue }
          : null,
      };
    });
  },
});

export const createPaymentRail = mutation({
  args: {
    name: v.string(),
    type: v.union(v.literal("local"), v.literal("international")),
    provider: v.string(),
    processingFeeType: v.union(v.literal("percentage"), v.literal("flat")),
    processingFeeValue: v.number(),
    estimatedSettlement: v.string(),
    supportedCountries: v.array(v.string()),
    instructions: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);
    return await ctx.db.insert("payment_rails", { ...args, isActive: true });
  },
});

export const updatePaymentRail = mutation({
  args: {
    railId: v.id("payment_rails"),
    name: v.optional(v.string()),
    type: v.optional(v.union(v.literal("local"), v.literal("international"))),
    provider: v.optional(v.string()),
    processingFeeType: v.optional(v.union(v.literal("percentage"), v.literal("flat"))),
    processingFeeValue: v.optional(v.number()),
    estimatedSettlement: v.optional(v.string()),
    supportedCountries: v.optional(v.array(v.string())),
    instructions: v.optional(v.string()),
    isActive: v.optional(v.boolean()),
  },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);
    const { railId, ...rest } = args;
    const patch = Object.fromEntries(
      Object.entries(rest).filter(([, val]) => val !== undefined),
    ) as Partial<typeof rest>;
    await ctx.db.patch(railId, patch);
  },
});

export const deletePaymentRail = mutation({
  args: { railId: v.id("payment_rails") },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);
    await ctx.db.delete(args.railId);
  },
});

// ─── Wallet ───────────────────────────────────────────────────────────────────

export const getMyWallet = query({
  args: {},
  handler: async (ctx): Promise<{
    _id: Id<"wallets">;
    userId: Id<"users">;
    balance: number;
    currency: string;
    isActive: boolean;
    _creationTime: number;
  } | null> => {
    const user = await getCurrentUser(ctx);
    return await ctx.db
      .query("wallets")
      .withIndex("by_user", (q) => q.eq("userId", user._id))
      .unique();
  },
});

export const ensureMyWallet = mutation({
  args: {},
  handler: async (ctx): Promise<Id<"wallets">> => {
    const user = await getCurrentUser(ctx);
    return await getOrCreateWallet(ctx, user._id);
  },
});

export const getWalletTransactions = query({
  args: { paginationOpts: paginationOptsValidator },
  handler: async (ctx, args) => {
    const user = await getCurrentUser(ctx);
    const wallet = await ctx.db
      .query("wallets")
      .withIndex("by_user", (q) => q.eq("userId", user._id))
      .unique();
    if (!wallet) return { page: [], isDone: true, continueCursor: "" };
    return await ctx.db
      .query("wallet_transactions")
      .withIndex("by_wallet", (q) => q.eq("walletId", wallet._id))
      .order("desc")
      .paginate(args.paginationOpts);
  },
});

// ─── Top-up Requests ─────────────────────────────────────────────────────────

export const requestTopup = mutation({
  args: {
    amount: v.number(),
    railId: v.id("payment_rails"),
    proofOfPayment: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const user = await getCurrentUser(ctx);
    if (args.amount <= 0) {
      throw new ConvexError({ message: "Amount must be greater than zero", code: "BAD_REQUEST" });
    }
    const walletId = await getOrCreateWallet(ctx, user._id);
    return await ctx.db.insert("topup_requests", {
      userId: user._id,
      walletId,
      amount: args.amount,
      railId: args.railId,
      proofOfPayment: args.proofOfPayment,
      status: "pending",
      createdAt: new Date().toISOString(),
    });
  },
});

export const getMyTopupRequests = query({
  args: { paginationOpts: paginationOptsValidator },
  handler: async (ctx, args) => {
    const user = await getCurrentUser(ctx);
    return await ctx.db
      .query("topup_requests")
      .withIndex("by_user", (q) => q.eq("userId", user._id))
      .order("desc")
      .paginate(args.paginationOpts);
  },
});

// ─── Admin: manage top-up requests ───────────────────────────────────────────

export const getAllTopupRequests = query({
  args: { paginationOpts: paginationOptsValidator },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);
    const result = await ctx.db
      .query("topup_requests")
      .order("desc")
      .paginate(args.paginationOpts);
    const pageWithUser = await Promise.all(
      result.page.map(async (req) => {
        const user = await ctx.db.get(req.userId);
        const rail = await ctx.db.get(req.railId);
        return { ...req, userName: user?.name ?? "Unknown", railName: rail?.name ?? "Unknown" };
      }),
    );
    return { ...result, page: pageWithUser };
  },
});

export const approveTopup = mutation({
  args: { requestId: v.id("topup_requests"), adminNote: v.optional(v.string()) },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);
    const req = await ctx.db.get(args.requestId);
    if (!req) throw new ConvexError({ message: "Request not found", code: "NOT_FOUND" });
    if (req.status !== "pending") {
      throw new ConvexError({ message: "Request already processed", code: "CONFLICT" });
    }

    // Credit wallet
    const wallet = await ctx.db.get(req.walletId);
    if (!wallet) throw new ConvexError({ message: "Wallet not found", code: "NOT_FOUND" });
    const newBalance = wallet.balance + req.amount;
    await ctx.db.patch(wallet._id, { balance: newBalance });

    // Ledger entry
    await ctx.db.insert("wallet_transactions", {
      walletId: wallet._id,
      userId: req.userId,
      type: "topup",
      amount: req.amount,
      balanceAfter: newBalance,
      description: `Top-up approved`,
      referenceId: args.requestId,
      railId: req.railId,
      status: "completed",
      createdAt: new Date().toISOString(),
    });

    await ctx.db.patch(args.requestId, { status: "approved", adminNote: args.adminNote });
  },
});

export const rejectTopup = mutation({
  args: { requestId: v.id("topup_requests"), adminNote: v.optional(v.string()) },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);
    const req = await ctx.db.get(args.requestId);
    if (!req) throw new ConvexError({ message: "Request not found", code: "NOT_FOUND" });
    await ctx.db.patch(args.requestId, { status: "rejected", adminNote: args.adminNote });
  },
});

// ─── Admin: wallet adjustment ─────────────────────────────────────────────────

export const adminAdjustWallet = mutation({
  args: {
    userId: v.id("users"),
    amount: v.number(),
    description: v.string(),
  },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);
    const walletId = await getOrCreateWallet(ctx, args.userId);
    const wallet = await ctx.db.get(walletId);
    if (!wallet) throw new ConvexError({ message: "Wallet not found", code: "NOT_FOUND" });
    const newBalance = wallet.balance + args.amount;
    if (newBalance < 0) {
      throw new ConvexError({ message: "Balance cannot go below zero", code: "BAD_REQUEST" });
    }
    await ctx.db.patch(walletId, { balance: newBalance });
    await ctx.db.insert("wallet_transactions", {
      walletId,
      userId: args.userId,
      type: "adjustment",
      amount: args.amount,
      balanceAfter: newBalance,
      description: args.description,
      status: "completed",
      createdAt: new Date().toISOString(),
    });
  },
});

// ─── Pay order from wallet ────────────────────────────────────────────────────

export const payOrderFromWallet = mutation({
  args: {
    orderId: v.id("orders"),
    railId: v.id("payment_rails"),
  },
  handler: async (ctx, args): Promise<void> => {
    const user = await getCurrentUser(ctx);
    const order = await ctx.db.get(args.orderId);
    if (!order) throw new ConvexError({ message: "Order not found", code: "NOT_FOUND" });
    if (order.buyerId !== user._id) {
      throw new ConvexError({ message: "Forbidden", code: "FORBIDDEN" });
    }
    if (order.paymentStatus === "paid") {
      throw new ConvexError({ message: "Order already paid", code: "CONFLICT" });
    }

    const rail = await ctx.db.get(args.railId);
    if (!rail || !rail.isActive) {
      throw new ConvexError({ message: "Payment rail not available", code: "BAD_REQUEST" });
    }

    const settings = await ctx.db.query("payment_settings").first();
    const baseProcessingFee = calcProcessingFee(order.total, rail.processingFeeType, rail.processingFeeValue);
    const finalProcessingFee = settings
      ? applyPaymentMarkup(baseProcessingFee, settings.markupType, settings.markupValue)
      : baseProcessingFee;
    const commissionAmount = settings
      ? Math.round(order.total * (settings.commissionRate / 100) * 100) / 100
      : 0;
    const totalCharge = order.total + finalProcessingFee;

    const walletId = await getOrCreateWallet(ctx, user._id);
    const wallet = await ctx.db.get(walletId);
    if (!wallet) throw new ConvexError({ message: "Wallet not found", code: "NOT_FOUND" });
    if (wallet.balance < totalCharge) {
      throw new ConvexError({
        message: `Insufficient wallet balance. Need $${totalCharge.toFixed(2)}, have $${wallet.balance.toFixed(2)}.`,
        code: "BAD_REQUEST",
      });
    }

    const newBalance = wallet.balance - totalCharge;
    await ctx.db.patch(walletId, { balance: newBalance });

    // Ledger entry
    await ctx.db.insert("wallet_transactions", {
      walletId,
      userId: user._id,
      type: "payment",
      amount: -totalCharge,
      balanceAfter: newBalance,
      description: `Payment for order ${order.orderNumber}`,
      referenceId: order._id,
      railId: args.railId,
      processingFee: finalProcessingFee,
      status: "completed",
      createdAt: new Date().toISOString(),
    });

    // Update order
    await ctx.db.patch(args.orderId, {
      paymentRailId: args.railId,
      paymentFee: finalProcessingFee,
      commissionAmount,
      paymentStatus: "paid",
      paidFromWallet: true,
      status: "confirmed",
    });
  },
});

// ─── Admin: revenue analytics ─────────────────────────────────────────────────

export const getRevenueStats = query({
  args: { days: v.number() },
  handler: async (ctx, args): Promise<{
    gmv: number;
    totalCommission: number;
    totalDeliveryMarkup: number;
    totalPaymentFees: number;
    netPlatformRevenue: number;
    walletBalance: number;
    totalTopups: number;
    railBreakdown: Array<{ name: string; type: string; count: number; fees: number }>;
    revenueByDay: Array<{ date: string; gmv: number; commission: number; fees: number }>;
    pendingTopups: number;
    pendingTopupValue: number;
  }> => {
    await requireAdmin(ctx);

    const cutoff = Date.now() - args.days * 24 * 60 * 60 * 1000;
    const allOrders = await ctx.db.query("orders").collect();
    const recentOrders = allOrders.filter((o) => o._creationTime >= cutoff && o.status !== "cancelled");

    const allTx = await ctx.db.query("wallet_transactions").collect();
    const allWallets = await ctx.db.query("wallets").collect();
    const allRails = await ctx.db.query("payment_rails").collect();
    const pendingTopups = await ctx.db
      .query("topup_requests")
      .withIndex("by_status", (q) => q.eq("status", "pending"))
      .collect();

    // GMV
    const gmv = recentOrders.reduce((s, o) => s + o.total, 0);
    const totalCommission = recentOrders.reduce((s, o) => s + (o.commissionAmount ?? 0), 0);
    const totalDeliveryMarkup = recentOrders.reduce((s, o) => s + (o.deliveryFee ?? 0), 0);
    const totalPaymentFees = recentOrders.reduce((s, o) => s + (o.paymentFee ?? 0), 0);
    const netPlatformRevenue = totalCommission + totalPaymentFees;

    // Total wallet balance across platform
    const walletBalance = allWallets.reduce((s, w) => s + w.balance, 0);

    // Total successful top-ups
    const totalTopups = allTx
      .filter((t) => t.type === "topup" && t.status === "completed")
      .reduce((s, t) => s + t.amount, 0);

    // Rail breakdown
    const railMap: Record<string, { name: string; type: string; count: number; fees: number }> = {};
    for (const o of recentOrders) {
      if (!o.paymentRailId) continue;
      const rid = o.paymentRailId as string;
      if (!railMap[rid]) {
        const rail = allRails.find((r) => r._id === o.paymentRailId);
        railMap[rid] = { name: rail?.name ?? "Unknown", type: rail?.type ?? "local", count: 0, fees: 0 };
      }
      railMap[rid].count += 1;
      railMap[rid].fees += o.paymentFee ?? 0;
    }
    const railBreakdown = Object.values(railMap).sort((a, b) => b.fees - a.fees);

    // Revenue by day
    const buckets: Array<{ date: string; gmv: number; commission: number; fees: number }> = [];
    for (let i = args.days - 1; i >= 0; i--) {
      const d = new Date(Date.now() - i * 24 * 60 * 60 * 1000);
      d.setHours(0, 0, 0, 0);
      const start = d.getTime();
      const end = start + 24 * 60 * 60 * 1000 - 1;
      const dayOrders = recentOrders.filter((o) => o._creationTime >= start && o._creationTime <= end);
      buckets.push({
        date: d.toLocaleDateString("en-US", { month: "short", day: "numeric" }),
        gmv: dayOrders.reduce((s, o) => s + o.total, 0),
        commission: dayOrders.reduce((s, o) => s + (o.commissionAmount ?? 0), 0),
        fees: dayOrders.reduce((s, o) => s + (o.paymentFee ?? 0), 0),
      });
    }

    return {
      gmv,
      totalCommission,
      totalDeliveryMarkup,
      totalPaymentFees,
      netPlatformRevenue,
      walletBalance,
      totalTopups,
      railBreakdown,
      revenueByDay: buckets,
      pendingTopups: pendingTopups.length,
      pendingTopupValue: pendingTopups.reduce((s, r) => s + r.amount, 0),
    };
  },
});

// ─── Admin: all wallet transactions ──────────────────────────────────────────

export const getAllTransactions = query({
  args: { paginationOpts: paginationOptsValidator },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);
    const result = await ctx.db
      .query("wallet_transactions")
      .order("desc")
      .paginate(args.paginationOpts);
    const page = await Promise.all(
      result.page.map(async (tx) => {
        const user = await ctx.db.get(tx.userId);
        const rail = tx.railId ? await ctx.db.get(tx.railId) : null;
        return { ...tx, userName: user?.name ?? "Unknown", railName: rail?.name ?? null };
      }),
    );
    return { ...result, page };
  },
});

// ─── Admin: vendor payout ────────────────────────────────────────────────────

export const processVendorPayout = mutation({
  args: {
    vendorUserId: v.id("users"),
    amount: v.number(),
    description: v.string(),
  },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);
    if (args.amount <= 0) {
      throw new ConvexError({ message: "Amount must be positive", code: "BAD_REQUEST" });
    }
    const walletId = await getOrCreateWallet(ctx, args.vendorUserId);
    const wallet = await ctx.db.get(walletId);
    if (!wallet) throw new ConvexError({ message: "Wallet not found", code: "NOT_FOUND" });
    if (wallet.balance < args.amount) {
      throw new ConvexError({ message: "Insufficient vendor wallet balance", code: "BAD_REQUEST" });
    }
    const newBalance = wallet.balance - args.amount;
    await ctx.db.patch(walletId, { balance: newBalance });
    await ctx.db.insert("wallet_transactions", {
      walletId,
      userId: args.vendorUserId,
      type: "payout",
      amount: -args.amount,
      balanceAfter: newBalance,
      description: args.description,
      status: "completed",
      createdAt: new Date().toISOString(),
    });
  },
});

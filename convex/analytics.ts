import { query } from "./_generated/server";
import { v } from "convex/values";
import { ConvexError } from "convex/values";

// Helper: group orders by day (last N days)
function getDayBuckets(days: number): { label: string; startMs: number; endMs: number }[] {
  const buckets = [];
  const now = Date.now();
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(now - i * 24 * 60 * 60 * 1000);
    d.setHours(0, 0, 0, 0);
    const startMs = d.getTime();
    const endMs = startMs + 24 * 60 * 60 * 1000 - 1;
    const label = d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
    buckets.push({ label, startMs, endMs });
  }
  return buckets;
}

// Admin: platform-wide analytics
export const getAdminAnalytics = query({
  args: { days: v.number() },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw new ConvexError({ message: "Not authenticated", code: "UNAUTHENTICATED" });

    const user = await ctx.db
      .query("users")
      .withIndex("by_token", (q) => q.eq("tokenIdentifier", identity.tokenIdentifier))
      .unique();
    if (!user || user.role !== "admin") {
      throw new ConvexError({ message: "Admin only", code: "FORBIDDEN" });
    }

    const allOrders = await ctx.db.query("orders").collect();
    const allUsers = await ctx.db.query("users").collect();
    const allVendors = await ctx.db.query("vendors").collect();

    // Orders over time
    const buckets = getDayBuckets(args.days);
    const ordersOverTime = buckets.map(({ label, startMs, endMs }) => {
      const dayOrders = allOrders.filter(
        (o) => o._creationTime >= startMs && o._creationTime <= endMs,
      );
      return {
        date: label,
        orders: dayOrders.length,
        revenue: dayOrders.reduce((sum, o) => sum + o.total, 0),
      };
    });

    // Top vendors by revenue
    const vendorRevenue: Record<string, { name: string; revenue: number; orders: number }> = {};
    for (const order of allOrders) {
      if (order.status === "cancelled") continue;
      const vid = order.vendorId as string;
      if (!vendorRevenue[vid]) {
        const vendor = allVendors.find((v) => v._id === order.vendorId);
        vendorRevenue[vid] = { name: vendor?.name ?? "Unknown", revenue: 0, orders: 0 };
      }
      vendorRevenue[vid].revenue += order.total;
      vendorRevenue[vid].orders += 1;
    }
    const topVendors = Object.values(vendorRevenue)
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 5);

    // User growth over time (registrations)
    const userGrowth = buckets.map(({ label, startMs, endMs }) => ({
      date: label,
      users: allUsers.filter((u) => u._creationTime >= startMs && u._creationTime <= endMs).length,
    }));

    // Order status breakdown
    const statusCounts: Record<string, number> = {};
    for (const order of allOrders) {
      statusCounts[order.status] = (statusCounts[order.status] ?? 0) + 1;
    }
    const orderStatusBreakdown = Object.entries(statusCounts).map(([status, count]) => ({
      status,
      count,
    }));

    // Totals
    const totalRevenue = allOrders
      .filter((o) => o.status !== "cancelled")
      .reduce((sum, o) => sum + o.total, 0);
    const totalOrders = allOrders.length;
    const totalUsers = allUsers.length;
    const totalVendors = allVendors.length;

    return {
      ordersOverTime,
      topVendors,
      userGrowth,
      orderStatusBreakdown,
      totals: { totalRevenue, totalOrders, totalUsers, totalVendors },
    };
  },
});

// Vendor: vendor-specific analytics
export const getVendorAnalytics = query({
  args: { days: v.number() },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw new ConvexError({ message: "Not authenticated", code: "UNAUTHENTICATED" });

    const user = await ctx.db
      .query("users")
      .withIndex("by_token", (q) => q.eq("tokenIdentifier", identity.tokenIdentifier))
      .unique();
    if (!user || !user.vendorId) {
      throw new ConvexError({ message: "Vendor only", code: "FORBIDDEN" });
    }

    const vendorId = user.vendorId;
    const vendorOrders = await ctx.db
      .query("orders")
      .withIndex("by_vendor", (q) => q.eq("vendorId", vendorId))
      .collect();
    const vendorProducts = await ctx.db
      .query("products")
      .withIndex("by_vendor", (q) => q.eq("vendorId", vendorId))
      .collect();

    // Revenue & orders over time
    const buckets = getDayBuckets(args.days);
    const revenueOverTime = buckets.map(({ label, startMs, endMs }) => {
      const dayOrders = vendorOrders.filter(
        (o) => o._creationTime >= startMs && o._creationTime <= endMs,
      );
      return {
        date: label,
        orders: dayOrders.length,
        revenue: dayOrders
          .filter((o) => o.status !== "cancelled")
          .reduce((sum, o) => sum + o.total, 0),
      };
    });

    // Top products by revenue
    const productRevenue: Record<string, { name: string; revenue: number; units: number }> = {};
    for (const order of vendorOrders) {
      if (order.status === "cancelled") continue;
      for (const item of order.items) {
        const pid = item.productId as string;
        if (!productRevenue[pid]) {
          productRevenue[pid] = { name: item.productName, revenue: 0, units: 0 };
        }
        productRevenue[pid].revenue += item.subtotal;
        productRevenue[pid].units += item.quantity;
      }
    }
    const topProducts = Object.values(productRevenue)
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 5);

    // Order status breakdown
    const statusCounts: Record<string, number> = {};
    for (const order of vendorOrders) {
      statusCounts[order.status] = (statusCounts[order.status] ?? 0) + 1;
    }
    const orderStatusBreakdown = Object.entries(statusCounts).map(([status, count]) => ({
      status,
      count,
    }));

    // Totals
    const totalRevenue = vendorOrders
      .filter((o) => o.status !== "cancelled")
      .reduce((sum, o) => sum + o.total, 0);
    const totalOrders = vendorOrders.length;
    const totalProducts = vendorProducts.length;
    const activeProducts = vendorProducts.filter((p) => p.status === "active").length;

    return {
      revenueOverTime,
      topProducts,
      orderStatusBreakdown,
      totals: { totalRevenue, totalOrders, totalProducts, activeProducts },
    };
  },
});

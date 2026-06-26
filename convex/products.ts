import { ConvexError, v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { getCurrentUser } from "./lib/auth.ts";
import { paginationOptsValidator } from "convex/server";
import type { Doc } from "./_generated/dataModel.d.ts";

export const listProducts = query({
  args: {
    paginationOpts: paginationOptsValidator,
    categoryId: v.optional(v.id("categories")),
    search: v.optional(v.string()),
    minPrice: v.optional(v.number()),
    maxPrice: v.optional(v.number()),
    sortBy: v.optional(v.union(
      v.literal("newest"),
      v.literal("price_asc"),
      v.literal("price_desc"),
    )),
  },
  handler: async (ctx, args) => {
    const { minPrice, maxPrice, sortBy } = args;

    const applyPriceAndSort = (products: Doc<"products">[]) => {
      let filtered = products;
      if (minPrice !== undefined) filtered = filtered.filter((p) => p.retailPrice >= minPrice);
      if (maxPrice !== undefined) filtered = filtered.filter((p) => p.retailPrice <= maxPrice);
      if (sortBy === "price_asc") filtered = [...filtered].sort((a, b) => a.retailPrice - b.retailPrice);
      if (sortBy === "price_desc") filtered = [...filtered].sort((a, b) => b.retailPrice - a.retailPrice);
      // "newest" is default order from db
      return filtered;
    };

    if (args.search) {
      const results = await ctx.db
        .query("products")
        .withSearchIndex("search_products", (q) =>
          q.search("name", args.search!).eq("status", "active"),
        )
        .paginate(args.paginationOpts);
      return { ...results, page: applyPriceAndSort(results.page) };
    }

    if (args.categoryId) {
      const results = await ctx.db
        .query("products")
        .withIndex("by_category", (q) => q.eq("categoryId", args.categoryId))
        .filter((q) => q.eq(q.field("status"), "active"))
        .paginate(args.paginationOpts);
      return { ...results, page: applyPriceAndSort(results.page) };
    }

    const results = await ctx.db
      .query("products")
      .withIndex("by_status", (q) => q.eq("status", "active"))
      .paginate(args.paginationOpts);
    return { ...results, page: applyPriceAndSort(results.page) };
  },
});

export const getProductBySlug = query({
  args: { slug: v.string() },
  handler: async (ctx, args) => {
    const product = await ctx.db
      .query("products")
      .withIndex("by_slug", (q) => q.eq("slug", args.slug))
      .unique();
    if (!product) return null;
    const vendor = await ctx.db.get(product.vendorId);
    const category = product.categoryId ? await ctx.db.get(product.categoryId) : null;
    return { ...product, vendor, category };
  },
});

export const getFeaturedProducts = query({
  args: { limit: v.optional(v.number()) },
  handler: async (ctx, args) => {
    return await ctx.db
      .query("products")
      .withIndex("by_status", (q) => q.eq("status", "active"))
      .order("desc")
      .take(args.limit ?? 8);
  },
});

export const getProductById = query({
  args: { productId: v.id("products") },
  handler: async (ctx, args) => {
    return await ctx.db.get(args.productId);
  },
});

export const listVendorProducts = query({
  args: { paginationOpts: paginationOptsValidator },
  handler: async (ctx, args) => {
    const user = await getCurrentUser(ctx);
    if (!user.vendorId) {
      // No vendor yet — return empty paginated result
      return { page: [], isDone: true, continueCursor: args.paginationOpts.cursor ?? "" };
    }
    return await ctx.db
      .query("products")
      .withIndex("by_vendor", (q) => q.eq("vendorId", user.vendorId!))
      .paginate(args.paginationOpts);
  },
});

export const createProduct = mutation({
  args: {
    name: v.string(),
    description: v.optional(v.string()),
    categoryId: v.optional(v.id("categories")),
    images: v.array(v.string()),
    retailPrice: v.number(),
    wholesalePrice: v.number(),
    minWholesaleQty: v.number(),
    sku: v.optional(v.string()),
    stock: v.number(),
    lowStockThreshold: v.number(),
    weight: v.optional(v.number()),
    unit: v.optional(v.string()),
    tags: v.array(v.string()),
    status: v.union(v.literal("active"), v.literal("inactive"), v.literal("draft")),
  },
  handler: async (ctx, args) => {
    const user = await getCurrentUser(ctx);
    if (!user.vendorId) {
      throw new ConvexError({ message: "No vendor account", code: "FORBIDDEN" });
    }

    const slug = args.name.toLowerCase().replace(/\s+/g, "-").replace(/[^a-z0-9-]/g, "") +
      "-" + Date.now().toString(36);

    return await ctx.db.insert("products", {
      ...args,
      vendorId: user.vendorId,
      slug,
    });
  },
});

export const updateProduct = mutation({
  args: {
    productId: v.id("products"),
    name: v.optional(v.string()),
    description: v.optional(v.string()),
    categoryId: v.optional(v.id("categories")),
    images: v.optional(v.array(v.string())),
    retailPrice: v.optional(v.number()),
    wholesalePrice: v.optional(v.number()),
    minWholesaleQty: v.optional(v.number()),
    sku: v.optional(v.string()),
    stock: v.optional(v.number()),
    lowStockThreshold: v.optional(v.number()),
    weight: v.optional(v.number()),
    unit: v.optional(v.string()),
    tags: v.optional(v.array(v.string())),
    status: v.optional(v.union(v.literal("active"), v.literal("inactive"), v.literal("draft"))),
  },
  handler: async (ctx, args) => {
    const user = await getCurrentUser(ctx);
    const product = await ctx.db.get(args.productId);
    if (!product) throw new ConvexError({ message: "Product not found", code: "NOT_FOUND" });

    if (user.role !== "admin" && product.vendorId !== user.vendorId) {
      throw new ConvexError({ message: "Forbidden", code: "FORBIDDEN" });
    }

    const { productId, ...updates } = args;
    await ctx.db.patch(productId, updates);
  },
});

export const deleteProduct = mutation({
  args: { productId: v.id("products") },
  handler: async (ctx, args) => {
    const user = await getCurrentUser(ctx);
    const product = await ctx.db.get(args.productId);
    if (!product) throw new ConvexError({ message: "Product not found", code: "NOT_FOUND" });

    if (user.role !== "admin" && product.vendorId !== user.vendorId) {
      throw new ConvexError({ message: "Forbidden", code: "FORBIDDEN" });
    }

    await ctx.db.delete(args.productId);
  },
});

export const getLowStockProducts = query({
  args: {},
  handler: async (ctx) => {
    const user = await getCurrentUser(ctx);
    if (!user.vendorId) return [];

    const products = await ctx.db
      .query("products")
      .withIndex("by_vendor", (q) => q.eq("vendorId", user.vendorId!))
      .collect();

    return products.filter((p) => p.stock <= p.lowStockThreshold);
  },
});

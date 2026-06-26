import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export default defineSchema({
  users: defineTable({
    tokenIdentifier: v.string(),
    name: v.optional(v.string()),
    email: v.optional(v.string()),
    avatar: v.optional(v.string()),
    role: v.union(
      v.literal("admin"),
      v.literal("vendor"),
      v.literal("business_buyer"),
      v.literal("consumer"),
    ),
    isDeactivated: v.optional(v.boolean()),
    // For business buyers: company info
    companyName: v.optional(v.string()),
    taxId: v.optional(v.string()),
    creditLimit: v.optional(v.number()),
    // For vendors: approval status
    vendorStatus: v.optional(
      v.union(v.literal("pending"), v.literal("approved"), v.literal("suspended")),
    ),
    vendorId: v.optional(v.id("vendors")),
  })
    .index("by_token", ["tokenIdentifier"])
    .index("by_role", ["role"]),

  vendors: defineTable({
    name: v.string(),
    description: v.optional(v.string()),
    logo: v.optional(v.string()),
    ownerId: v.id("users"),
    status: v.union(v.literal("pending"), v.literal("approved"), v.literal("suspended")),
    email: v.optional(v.string()),
    phone: v.optional(v.string()),
    address: v.optional(v.string()),
  }).index("by_owner", ["ownerId"]).index("by_status", ["status"]),

  categories: defineTable({
    name: v.string(),
    slug: v.string(),
    description: v.optional(v.string()),
    parentId: v.optional(v.id("categories")),
  }).index("by_slug", ["slug"]),

  products: defineTable({
    vendorId: v.id("vendors"),
    name: v.string(),
    slug: v.string(),
    description: v.optional(v.string()),
    categoryId: v.optional(v.id("categories")),
    images: v.array(v.string()),
    // Pricing
    retailPrice: v.number(), // B2C price
    wholesalePrice: v.number(), // B2B price (business buyers)
    minWholesaleQty: v.number(), // minimum qty for wholesale price
    // Inventory
    sku: v.optional(v.string()),
    stock: v.number(),
    lowStockThreshold: v.number(),
    // Status
    status: v.union(v.literal("active"), v.literal("inactive"), v.literal("draft")),
    weight: v.optional(v.number()),
    unit: v.optional(v.string()),
    tags: v.array(v.string()),
  })
    .index("by_vendor", ["vendorId"])
    .index("by_category", ["categoryId"])
    .index("by_status", ["status"])
    .index("by_slug", ["slug"])
    .index("by_status_retail_price", ["status", "retailPrice"])
    .searchIndex("search_products", { searchField: "name", filterFields: ["status", "vendorId"] }),

  carts: defineTable({
    userId: v.id("users"),
    items: v.array(
      v.object({
        productId: v.id("products"),
        quantity: v.number(),
      }),
    ),
  }).index("by_user", ["userId"]),

  orders: defineTable({
    buyerId: v.id("users"),
    vendorId: v.id("vendors"),
    orderNumber: v.string(),
    items: v.array(
      v.object({
        productId: v.id("products"),
        productName: v.string(),
        quantity: v.number(),
        unitPrice: v.number(),
        subtotal: v.number(),
      }),
    ),
    subtotal: v.number(),
    tax: v.number(),
    total: v.number(),
    // B2B fields
    poNumber: v.optional(v.string()),
    notes: v.optional(v.string()),
    isPo: v.boolean(), // is a purchase order (B2B)
    status: v.union(
      v.literal("pending"),
      v.literal("confirmed"),
      v.literal("processing"),
      v.literal("shipped"),
      v.literal("delivered"),
      v.literal("cancelled"),
    ),
    shippingAddress: v.object({
      name: v.string(),
      line1: v.string(),
      line2: v.optional(v.string()),
      city: v.string(),
      state: v.string(),
      zip: v.string(),
      country: v.string(),
    }),
    trackingNumber: v.optional(v.string()),
    deliveryMethodId: v.optional(v.id("delivery_methods")),
    deliveryFee: v.optional(v.number()),
    paymentRailId: v.optional(v.id("payment_rails")),
    paymentFee: v.optional(v.number()),       // processing fee paid by buyer
    commissionAmount: v.optional(v.number()), // Afritrader commission earned
    paymentStatus: v.optional(v.union(
      v.literal("pending"),
      v.literal("paid"),
      v.literal("refunded"),
    )),
    paidFromWallet: v.optional(v.boolean()),
  })
    .index("by_buyer", ["buyerId"])
    .index("by_vendor", ["vendorId"])
    .index("by_status", ["status"])
    .index("by_order_number", ["orderNumber"]),

  wishlist_items: defineTable({
    userId: v.id("users"),
    productId: v.id("products"),
  })
    .index("by_user", ["userId"])
    .index("by_user_and_product", ["userId", "productId"]),

  // Delivery zones (local / international regions)
  delivery_zones: defineTable({
    name: v.string(),
    type: v.union(v.literal("local"), v.literal("international")),
    // ISO 3166-1 alpha-2 country codes or region descriptors
    countries: v.array(v.string()),
    description: v.optional(v.string()),
    isActive: v.boolean(),
  }).index("by_type", ["type"]).index("by_active", ["isActive"]),

  // Delivery methods per zone
  delivery_methods: defineTable({
    zoneId: v.id("delivery_zones"),
    name: v.string(),          // e.g. "Standard", "Express", "Overnight"
    carrier: v.string(),       // e.g. "PostNet", "DHL", "FedEx"
    baseRate: v.number(),      // cost in USD before markup
    estimatedDays: v.string(), // e.g. "3–5 business days"
    isActive: v.boolean(),
  }).index("by_zone", ["zoneId"]).index("by_zone_active", ["zoneId", "isActive"]),

  // Global delivery settings (singleton — one row expected)
  delivery_settings: defineTable({
    markupType: v.union(v.literal("percentage"), v.literal("flat")),
    markupValue: v.number(),                    // % or flat USD amount
    freeShippingThreshold: v.optional(v.number()), // order subtotal above which shipping is free
    currency: v.string(),                       // display currency symbol, e.g. "$"
  }),

  // ─── Payment Module ──────────────────────────────────────────────────────────

  // Platform payment settings (singleton)
  payment_settings: defineTable({
    commissionRate: v.number(),           // % taken by Afritrader on every order (e.g. 5 = 5%)
    markupType: v.union(v.literal("percentage"), v.literal("flat")),
    markupValue: v.number(),              // markup on payment processing fees
    currency: v.string(),                 // platform display currency symbol e.g. "$"
    defaultRailId: v.optional(v.id("payment_rails")),
  }),

  // Payment rails (admin-configured, local + international)
  payment_rails: defineTable({
    name: v.string(),                     // e.g. "EFT", "Mobile Money", "SWIFT", "Card"
    type: v.union(v.literal("local"), v.literal("international")),
    provider: v.string(),                 // e.g. "Standard Bank EFT", "M-Pesa", "SWIFT"
    processingFeeType: v.union(v.literal("percentage"), v.literal("flat")),
    processingFeeValue: v.number(),       // base processing fee before markup
    estimatedSettlement: v.string(),      // e.g. "1–2 business days"
    supportedCountries: v.array(v.string()), // ISO codes or ["*"]
    isActive: v.boolean(),
    instructions: v.optional(v.string()), // payment instructions shown to buyer
  }).index("by_type", ["type"]).index("by_active", ["isActive"]),

  // User wallets (one per user)
  wallets: defineTable({
    userId: v.id("users"),
    balance: v.number(),                  // current balance in platform currency
    currency: v.string(),                 // e.g. "USD"
    isActive: v.boolean(),
  }).index("by_user", ["userId"]),

  // Wallet transactions (immutable ledger entries)
  wallet_transactions: defineTable({
    walletId: v.id("wallets"),
    userId: v.id("users"),
    type: v.union(
      v.literal("topup"),            // funds added to wallet
      v.literal("payment"),          // order payment deducted
      v.literal("refund"),           // refund credited back
      v.literal("payout"),           // vendor withdrawal
      v.literal("commission"),       // platform commission deducted from vendor
      v.literal("adjustment"),       // admin manual adjustment
    ),
    amount: v.number(),               // positive = credit, negative = debit
    balanceAfter: v.number(),
    description: v.string(),
    referenceId: v.optional(v.string()),   // orderId or external ref
    railId: v.optional(v.id("payment_rails")),
    processingFee: v.optional(v.number()), // fee charged (with markup)
    status: v.union(v.literal("pending"), v.literal("completed"), v.literal("failed")),
    createdAt: v.string(),            // ISO 8601 UTC
  })
    .index("by_wallet", ["walletId"])
    .index("by_user", ["userId"])
    .index("by_type", ["type"])
    .index("by_status", ["status"])
    .index("by_created", ["createdAt"]),

  // Top-up requests (buyer requests to add funds)
  topup_requests: defineTable({
    userId: v.id("users"),
    walletId: v.id("wallets"),
    amount: v.number(),
    railId: v.id("payment_rails"),
    proofOfPayment: v.optional(v.string()),  // CDN URL
    status: v.union(v.literal("pending"), v.literal("approved"), v.literal("rejected")),
    adminNote: v.optional(v.string()),
    createdAt: v.string(),
  })
    .index("by_user", ["userId"])
    .index("by_status", ["status"])
    .index("by_created", ["createdAt"]),
});

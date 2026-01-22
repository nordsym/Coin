import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export default defineSchema({
  // Sellers / Users
  sellers: defineTable({
    email: v.string(),
    name: v.string(),
    coins: v.number(), // Real value (displayed as 2x to users)
    xp: v.number(),
    level: v.number(),
    salesCount: v.number(),
    referralCode: v.string(), // Unique 6-char code
    referredBy: v.optional(v.id("sellers")),
    streak: v.number(),
    avatar: v.string(),
    savingsGoalId: v.optional(v.string()),
    createdAt: v.number(),
  })
    .index("by_email", ["email"])
    .index("by_referral_code", ["referralCode"])
    .index("by_xp", ["xp"]),

  // Sales transactions
  transactions: defineTable({
    sellerId: v.id("sellers"),
    productName: v.string(),
    amount: v.number(), // SEK
    coinsAwarded: v.number(), // Real coins (display shows 2x)
    quickbutikOrderId: v.optional(v.string()),
    createdAt: v.number(),
  }).index("by_seller", ["sellerId"]),

  // Referral tracking
  referrals: defineTable({
    referrerId: v.id("sellers"),
    referredId: v.id("sellers"),
    bonusEarned: v.number(),
    triggeredAt: v.optional(v.number()),
  })
    .index("by_referrer", ["referrerId"])
    .index("by_referred", ["referredId"]),

  // Products catalog (synced from Quickbutik)
  products: defineTable({
    name: v.string(),
    qbVariantId: v.string(), // QuickButik variant ID
    price: v.number(), // SEK
    sellerCut: v.number(), // Coins seller earns (real value)
    image: v.string(),
    category: v.string(),
    active: v.boolean(),
  }).index("by_qb_variant", ["qbVariantId"]),

  // Reward shop items
  shopItems: defineTable({
    name: v.string(),
    price: v.number(), // Real coins required
    image: v.string(),
    type: v.union(v.literal("item"), v.literal("cash"), v.literal("goal")),
    cashRate: v.optional(v.number()), // For cash type: coins to SEK rate
    active: v.boolean(),
  }),

  // Badges
  badges: defineTable({
    name: v.string(),
    icon: v.string(),
    description: v.string(),
    requirement: v.string(), // e.g., "sales_5", "coins_1000"
  }),

  // Seller badges (many-to-many)
  sellerBadges: defineTable({
    sellerId: v.id("sellers"),
    badgeId: v.id("badges"),
    unlockedAt: v.number(),
  })
    .index("by_seller", ["sellerId"])
    .index("by_badge", ["badgeId"]),
});

import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { generateReferralCode, calculateLevel, XP_PER_SALE } from "./lib/coins";

/**
 * Create a new seller
 */
export const create = mutation({
  args: {
    email: v.string(),
    name: v.string(),
    referredByCode: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    // Check if email already exists
    const existing = await ctx.db
      .query("sellers")
      .withIndex("by_email", (q) => q.eq("email", args.email))
      .first();

    if (existing) {
      throw new Error("Email already registered");
    }

    // Generate unique referral code
    let referralCode = generateReferralCode();
    let attempts = 0;
    while (attempts < 10) {
      const codeExists = await ctx.db
        .query("sellers")
        .withIndex("by_referral_code", (q) => q.eq("referralCode", referralCode))
        .first();
      if (!codeExists) break;
      referralCode = generateReferralCode();
      attempts++;
    }

    // Find referrer if code provided
    let referredBy = undefined;
    if (args.referredByCode) {
      const referrer = await ctx.db
        .query("sellers")
        .withIndex("by_referral_code", (q) =>
          q.eq("referralCode", args.referredByCode)
        )
        .first();
      if (referrer) {
        referredBy = referrer._id;
      }
    }

    const sellerId = await ctx.db.insert("sellers", {
      email: args.email,
      name: args.name,
      coins: 0,
      xp: 0,
      level: 1,
      salesCount: 0,
      referralCode,
      referredBy,
      streak: 0,
      avatar: args.name.split(" ")[0], // Use first name for avatar seed
      savingsGoalId: undefined,
      createdAt: Date.now(),
    });

    // Create referral record if referred
    if (referredBy) {
      await ctx.db.insert("referrals", {
        referrerId: referredBy,
        referredId: sellerId,
        bonusEarned: 0,
        triggeredAt: undefined,
      });
    }

    return { sellerId, referralCode };
  },
});

/**
 * Get seller by ID
 */
export const get = query({
  args: { id: v.id("sellers") },
  handler: async (ctx, args) => {
    return await ctx.db.get(args.id);
  },
});

/**
 * Get seller by email
 */
export const getByEmail = query({
  args: { email: v.string() },
  handler: async (ctx, args) => {
    return await ctx.db
      .query("sellers")
      .withIndex("by_email", (q) => q.eq("email", args.email))
      .first();
  },
});

/**
 * Get seller by referral code
 */
export const getByReferralCode = query({
  args: { code: v.string() },
  handler: async (ctx, args) => {
    return await ctx.db
      .query("sellers")
      .withIndex("by_referral_code", (q) => q.eq("referralCode", args.code))
      .first();
  },
});

/**
 * Get leaderboard (top sellers by XP)
 */
export const getLeaderboard = query({
  args: { limit: v.optional(v.number()) },
  handler: async (ctx, args) => {
    const sellers = await ctx.db.query("sellers").collect();

    // Sort by XP descending
    return sellers
      .sort((a, b) => b.xp - a.xp)
      .slice(0, args.limit || 10)
      .map((s, index) => ({
        rank: index + 1,
        id: s._id,
        name: s.name,
        avatar: s.avatar,
        xp: s.xp,
        level: s.level,
        salesCount: s.salesCount,
        coins: s.coins,
      }));
  },
});

/**
 * Update seller's savings goal
 */
export const setSavingsGoal = mutation({
  args: {
    sellerId: v.id("sellers"),
    goalId: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    await ctx.db.patch(args.sellerId, {
      savingsGoalId: args.goalId,
    });
  },
});

/**
 * Add coins to seller (internal use)
 */
export const addCoins = mutation({
  args: {
    sellerId: v.id("sellers"),
    coins: v.number(),
    xp: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const seller = await ctx.db.get(args.sellerId);
    if (!seller) throw new Error("Seller not found");

    const newCoins = seller.coins + args.coins;
    const newXp = seller.xp + (args.xp || XP_PER_SALE);
    const newLevel = calculateLevel(newXp);

    await ctx.db.patch(args.sellerId, {
      coins: newCoins,
      xp: newXp,
      level: newLevel,
      salesCount: seller.salesCount + 1,
    });

    return { newCoins, newXp, newLevel, leveledUp: newLevel > seller.level };
  },
});

/**
 * Spend coins (for shop purchases)
 */
export const spendCoins = mutation({
  args: {
    sellerId: v.id("sellers"),
    amount: v.number(),
  },
  handler: async (ctx, args) => {
    const seller = await ctx.db.get(args.sellerId);
    if (!seller) throw new Error("Seller not found");
    if (seller.coins < args.amount) throw new Error("Insufficient coins");

    const newCoins = seller.coins - args.amount;
    await ctx.db.patch(args.sellerId, { coins: newCoins });

    // Clear savings goal if purchased
    if (seller.savingsGoalId) {
      await ctx.db.patch(args.sellerId, { savingsGoalId: undefined });
    }

    return { newCoins };
  },
});

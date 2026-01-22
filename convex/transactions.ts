import { v } from "convex/values";
import { mutation, query, internalMutation } from "./_generated/server";
import { internal } from "./_generated/api";
import {
  calculateCoins,
  REFERRAL_SALES_THRESHOLD,
  REFERRAL_BONUS_COINS,
  XP_PER_SALE,
} from "./lib/coins";

/**
 * Record a sale from Quickbutik webhook
 * Called via HTTP action
 */
export const recordSale = mutation({
  args: {
    sellerCode: v.string(),
    amount: v.number(), // SEK
    productName: v.string(),
    orderId: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    // Find seller by referral code (used as discount code in Quickbutik)
    const seller = await ctx.db
      .query("sellers")
      .withIndex("by_referral_code", (q) => q.eq("referralCode", args.sellerCode))
      .first();

    if (!seller) {
      throw new Error(`Seller not found for code: ${args.sellerCode}`);
    }

    // Calculate coins: 100 SEK = 200 coins
    const coinsAwarded = calculateCoins(args.amount);

    // Record transaction
    await ctx.db.insert("transactions", {
      sellerId: seller._id,
      productName: args.productName,
      amount: args.amount,
      coinsAwarded,
      quickbutikOrderId: args.orderId,
      createdAt: Date.now(),
    });

    // Update seller stats
    const newCoins = seller.coins + coinsAwarded;
    const newXp = seller.xp + XP_PER_SALE;
    const newSalesCount = seller.salesCount + 1;

    await ctx.db.patch(seller._id, {
      coins: newCoins,
      xp: newXp,
      salesCount: newSalesCount,
    });

    // Check referral bonus
    if (seller.referredBy && newSalesCount === REFERRAL_SALES_THRESHOLD) {
      // Award bonus to referrer
      const referrer = await ctx.db.get(seller.referredBy);
      if (referrer) {
        await ctx.db.patch(referrer._id, {
          coins: referrer.coins + REFERRAL_BONUS_COINS,
        });

        // Update referral record
        const referral = await ctx.db
          .query("referrals")
          .withIndex("by_referred", (q) => q.eq("referredId", seller._id))
          .first();

        if (referral) {
          await ctx.db.patch(referral._id, {
            bonusEarned: REFERRAL_BONUS_COINS,
            triggeredAt: Date.now(),
          });
        }
      }
    }

    return {
      success: true,
      sellerId: seller._id,
      coinsAwarded,
      newTotal: newCoins,
      salesCount: newSalesCount,
    };
  },
});

/**
 * Get transactions for a seller
 */
export const getBySeller = query({
  args: {
    sellerId: v.id("sellers"),
    limit: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const transactions = await ctx.db
      .query("transactions")
      .withIndex("by_seller", (q) => q.eq("sellerId", args.sellerId))
      .collect();

    // Sort by date descending and limit
    return transactions
      .sort((a, b) => b.createdAt - a.createdAt)
      .slice(0, args.limit || 50);
  },
});

/**
 * Get seller stats
 */
export const getSellerStats = query({
  args: { sellerId: v.id("sellers") },
  handler: async (ctx, args) => {
    const transactions = await ctx.db
      .query("transactions")
      .withIndex("by_seller", (q) => q.eq("sellerId", args.sellerId))
      .collect();

    const now = Date.now();
    const oneWeekAgo = now - 7 * 24 * 60 * 60 * 1000;
    const oneMonthAgo = now - 30 * 24 * 60 * 60 * 1000;

    const weeklyTransactions = transactions.filter((t) => t.createdAt > oneWeekAgo);
    const monthlyTransactions = transactions.filter((t) => t.createdAt > oneMonthAgo);

    return {
      totalSales: transactions.length,
      totalRevenue: transactions.reduce((sum, t) => sum + t.amount, 0),
      totalCoins: transactions.reduce((sum, t) => sum + t.coinsAwarded, 0),
      weeklySales: weeklyTransactions.length,
      weeklyRevenue: weeklyTransactions.reduce((sum, t) => sum + t.amount, 0),
      weeklyCoins: weeklyTransactions.reduce((sum, t) => sum + t.coinsAwarded, 0),
      monthlySales: monthlyTransactions.length,
      monthlyRevenue: monthlyTransactions.reduce((sum, t) => sum + t.amount, 0),
    };
  },
});

/**
 * Get all transactions (admin)
 */
export const getAll = query({
  args: { limit: v.optional(v.number()) },
  handler: async (ctx, args) => {
    const transactions = await ctx.db.query("transactions").collect();

    return transactions
      .sort((a, b) => b.createdAt - a.createdAt)
      .slice(0, args.limit || 100);
  },
});

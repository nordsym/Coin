import { v } from "convex/values";
import { mutation, query } from "./_generated/server";

/**
 * Get all badges
 */
export const getAll = query({
  args: {},
  handler: async (ctx) => {
    return await ctx.db.query("badges").collect();
  },
});

/**
 * Get seller's unlocked badges
 */
export const getForSeller = query({
  args: { sellerId: v.id("sellers") },
  handler: async (ctx, args) => {
    const sellerBadges = await ctx.db
      .query("sellerBadges")
      .withIndex("by_seller", (q) => q.eq("sellerId", args.sellerId))
      .collect();

    const badges = await Promise.all(
      sellerBadges.map(async (sb) => {
        const badge = await ctx.db.get(sb.badgeId);
        return badge
          ? {
              ...badge,
              unlockedAt: sb.unlockedAt,
            }
          : null;
      })
    );

    return badges.filter(Boolean);
  },
});

/**
 * Award badge to seller
 */
export const award = mutation({
  args: {
    sellerId: v.id("sellers"),
    badgeId: v.id("badges"),
  },
  handler: async (ctx, args) => {
    // Check if already awarded
    const existing = await ctx.db
      .query("sellerBadges")
      .withIndex("by_seller", (q) => q.eq("sellerId", args.sellerId))
      .filter((q) => q.eq(q.field("badgeId"), args.badgeId))
      .first();

    if (existing) return { alreadyAwarded: true };

    await ctx.db.insert("sellerBadges", {
      sellerId: args.sellerId,
      badgeId: args.badgeId,
      unlockedAt: Date.now(),
    });

    return { awarded: true };
  },
});

/**
 * Check and award badges based on seller stats
 */
export const checkAndAward = mutation({
  args: { sellerId: v.id("sellers") },
  handler: async (ctx, args) => {
    const seller = await ctx.db.get(args.sellerId);
    if (!seller) return { awarded: [] };

    const badges = await ctx.db.query("badges").collect();
    const awarded: string[] = [];

    for (const badge of badges) {
      // Check if already has badge
      const existing = await ctx.db
        .query("sellerBadges")
        .withIndex("by_seller", (q) => q.eq("sellerId", args.sellerId))
        .filter((q) => q.eq(q.field("badgeId"), badge._id))
        .first();

      if (existing) continue;

      // Check requirement
      let shouldAward = false;

      if (badge.requirement === "sales_1" && seller.salesCount >= 1) {
        shouldAward = true;
      } else if (badge.requirement === "sales_5" && seller.salesCount >= 5) {
        shouldAward = true;
      } else if (badge.requirement === "sales_10" && seller.salesCount >= 10) {
        shouldAward = true;
      } else if (badge.requirement === "coins_1000" && seller.coins >= 1000) {
        shouldAward = true;
      } else if (badge.requirement === "coins_5000" && seller.coins >= 5000) {
        shouldAward = true;
      } else if (badge.requirement === "streak_3" && seller.streak >= 3) {
        shouldAward = true;
      } else if (badge.requirement === "streak_7" && seller.streak >= 7) {
        shouldAward = true;
      }

      if (shouldAward) {
        await ctx.db.insert("sellerBadges", {
          sellerId: args.sellerId,
          badgeId: badge._id,
          unlockedAt: Date.now(),
        });
        awarded.push(badge.name);
      }
    }

    return { awarded };
  },
});

/**
 * Seed badges (dev helper)
 */
export const seed = mutation({
  args: {},
  handler: async (ctx) => {
    const existing = await ctx.db.query("badges").first();
    if (existing) return { message: "Badges already seeded" };

    const badges = [
      {
        name: "Första Säljet",
        icon: "🚀",
        description: "Du har gjort din första affär!",
        requirement: "sales_1",
      },
      {
        name: "Fem i Rad",
        icon: "⭐",
        description: "Sålt 5 produkter totalt",
        requirement: "sales_5",
      },
      {
        name: "Tio-klubben",
        icon: "🏆",
        description: "Sålt 10 produkter totalt",
        requirement: "sales_10",
      },
      {
        name: "Tusenlansen",
        icon: "💰",
        description: "Tjänat över 1000 coins",
        requirement: "coins_1000",
      },
      {
        name: "Rich Kid",
        icon: "💎",
        description: "Tjänat över 5000 coins",
        requirement: "coins_5000",
      },
      {
        name: "Streaker",
        icon: "🔥",
        description: "Sålt 3 dagar i rad",
        requirement: "streak_3",
      },
      {
        name: "Veckokriget",
        icon: "⚡",
        description: "Sålt 7 dagar i rad",
        requirement: "streak_7",
      },
    ];

    for (const badge of badges) {
      await ctx.db.insert("badges", badge);
    }

    return { message: `Seeded ${badges.length} badges` };
  },
});

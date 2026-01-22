import { v } from "convex/values";
import { query } from "./_generated/server";
import { REFERRAL_SALES_THRESHOLD } from "./lib/coins";

/**
 * Get referral stats for a seller (as referrer)
 */
export const getStats = query({
  args: { sellerId: v.id("sellers") },
  handler: async (ctx, args) => {
    const referrals = await ctx.db
      .query("referrals")
      .withIndex("by_referrer", (q) => q.eq("referrerId", args.sellerId))
      .collect();

    const totalReferred = referrals.length;
    const bonusTriggered = referrals.filter((r) => r.triggeredAt).length;
    const totalBonusEarned = referrals.reduce((sum, r) => sum + r.bonusEarned, 0);
    const pendingReferrals = totalReferred - bonusTriggered;

    return {
      totalReferred,
      bonusTriggered,
      pendingReferrals,
      totalBonusEarned,
    };
  },
});

/**
 * Get friends progress (referred users and their stats)
 */
export const getFriendsProgress = query({
  args: { sellerId: v.id("sellers") },
  handler: async (ctx, args) => {
    const referrals = await ctx.db
      .query("referrals")
      .withIndex("by_referrer", (q) => q.eq("referrerId", args.sellerId))
      .collect();

    const friends = await Promise.all(
      referrals.map(async (r) => {
        const friend = await ctx.db.get(r.referredId);
        if (!friend) return null;

        const progress = Math.min(
          (friend.salesCount / REFERRAL_SALES_THRESHOLD) * 100,
          100
        );
        const bonusUnlocked = friend.salesCount >= REFERRAL_SALES_THRESHOLD;

        return {
          id: friend._id,
          name: friend.name,
          avatar: friend.avatar,
          salesCount: friend.salesCount,
          progress,
          bonusUnlocked,
          bonusEarned: r.bonusEarned,
          salesNeeded: Math.max(0, REFERRAL_SALES_THRESHOLD - friend.salesCount),
        };
      })
    );

    return friends.filter(Boolean);
  },
});

/**
 * Check if seller was referred by someone
 */
export const getReferrer = query({
  args: { sellerId: v.id("sellers") },
  handler: async (ctx, args) => {
    const seller = await ctx.db.get(args.sellerId);
    if (!seller?.referredBy) return null;

    const referrer = await ctx.db.get(seller.referredBy);
    if (!referrer) return null;

    return {
      id: referrer._id,
      name: referrer.name,
      avatar: referrer.avatar,
    };
  },
});

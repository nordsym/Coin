import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { coinsToSEK } from "./lib/coins";

/**
 * Get all shop items
 */
export const getAll = query({
  args: {},
  handler: async (ctx) => {
    return await ctx.db
      .query("shopItems")
      .filter((q) => q.eq(q.field("active"), true))
      .collect();
  },
});

/**
 * Purchase a shop item
 */
export const purchase = mutation({
  args: {
    sellerId: v.id("sellers"),
    itemId: v.id("shopItems"),
  },
  handler: async (ctx, args) => {
    const seller = await ctx.db.get(args.sellerId);
    if (!seller) throw new Error("Seller not found");

    const item = await ctx.db.get(args.itemId);
    if (!item) throw new Error("Item not found");

    if (seller.coins < item.price) {
      throw new Error("Insufficient coins");
    }

    // Deduct coins
    const newCoins = seller.coins - item.price;
    await ctx.db.patch(args.sellerId, {
      coins: newCoins,
      // Clear savings goal if purchased
      savingsGoalId: seller.savingsGoalId === item._id.toString() ? undefined : seller.savingsGoalId,
    });

    // For cash type, calculate SEK amount
    let cashAmount = undefined;
    if (item.type === "cash") {
      cashAmount = coinsToSEK(item.price);
    }

    return {
      success: true,
      itemName: item.name,
      coinsSpent: item.price,
      newBalance: newCoins,
      type: item.type,
      cashAmount,
    };
  },
});

/**
 * Seed shop items (dev helper)
 */
export const seed = mutation({
  args: {},
  handler: async (ctx) => {
    const existing = await ctx.db.query("shopItems").first();
    if (existing) return { message: "Shop items already seeded" };

    const items = [
      {
        name: "Biobiljett",
        price: 1500,
        image: "https://images.unsplash.com/photo-1489599849927-2ee91cede3ba?auto=format&fit=crop&q=80&w=300",
        type: "item" as const,
        active: true,
      },
      {
        name: "Spotify Giftcard",
        price: 1000,
        image: "https://images.unsplash.com/photo-1614680376593-902f74cf0d41?auto=format&fit=crop&q=80&w=300",
        type: "item" as const,
        active: true,
      },
      {
        name: "Swish 50 kr",
        price: 500,
        image: "https://upload.wikimedia.org/wikipedia/commons/thumb/2/22/Swish_logo_%282020%29.svg/2048px-Swish_logo_%282020%29.svg.png",
        type: "cash" as const,
        cashRate: 0.1,
        active: true,
      },
      {
        name: "Swish 100 kr",
        price: 1000,
        image: "https://upload.wikimedia.org/wikipedia/commons/thumb/2/22/Swish_logo_%282020%29.svg/2048px-Swish_logo_%282020%29.svg.png",
        type: "cash" as const,
        cashRate: 0.1,
        active: true,
      },
      {
        name: "AirPods Pro",
        price: 25000,
        image: "https://images.unsplash.com/photo-1588423771073-b8903fbb85b5?auto=format&fit=crop&q=80&w=300",
        type: "item" as const,
        active: true,
      },
      {
        name: "MacBook Air M2",
        price: 80000,
        image: "https://images.unsplash.com/photo-1517336714731-489689fd1ca4?auto=format&fit=crop&q=80&w=300",
        type: "item" as const,
        active: true,
      },
      {
        name: "Klassresa Bidrag",
        price: 15000,
        image: "https://images.unsplash.com/photo-1533850595620-7b1711221751?auto=format&fit=crop&q=80&w=300",
        type: "goal" as const,
        active: true,
      },
    ];

    for (const item of items) {
      await ctx.db.insert("shopItems", item);
    }

    return { message: `Seeded ${items.length} shop items` };
  },
});

import { v } from "convex/values";
import { mutation, query } from "./_generated/server";

/**
 * Get all active products
 */
export const getAll = query({
  args: {},
  handler: async (ctx) => {
    return await ctx.db
      .query("products")
      .filter((q) => q.eq(q.field("active"), true))
      .collect();
  },
});

/**
 * Get products by category
 */
export const getByCategory = query({
  args: { category: v.string() },
  handler: async (ctx, args) => {
    const products = await ctx.db
      .query("products")
      .filter((q) => q.eq(q.field("active"), true))
      .collect();

    if (args.category === "Alla") return products;
    return products.filter((p) => p.category === args.category);
  },
});

/**
 * Get product by Quickbutik variant ID
 */
export const getByQBVariant = query({
  args: { variantId: v.string() },
  handler: async (ctx, args) => {
    return await ctx.db
      .query("products")
      .withIndex("by_qb_variant", (q) => q.eq("qbVariantId", args.variantId))
      .first();
  },
});

/**
 * Add/update product (admin)
 */
export const upsert = mutation({
  args: {
    qbVariantId: v.string(),
    name: v.string(),
    price: v.number(),
    sellerCut: v.number(),
    image: v.string(),
    category: v.string(),
  },
  handler: async (ctx, args) => {
    const existing = await ctx.db
      .query("products")
      .withIndex("by_qb_variant", (q) => q.eq("qbVariantId", args.qbVariantId))
      .first();

    if (existing) {
      await ctx.db.patch(existing._id, {
        name: args.name,
        price: args.price,
        sellerCut: args.sellerCut,
        image: args.image,
        category: args.category,
      });
      return existing._id;
    }

    return await ctx.db.insert("products", {
      ...args,
      active: true,
    });
  },
});

/**
 * Seed initial products (dev helper)
 */
export const seed = mutation({
  args: {},
  handler: async (ctx) => {
    const existing = await ctx.db.query("products").first();
    if (existing) return { message: "Products already seeded" };

    const products = [
      {
        name: "Mysiga Vinterstrumpor",
        qbVariantId: "12345",
        price: 199,
        sellerCut: 130, // 65 SEK × 2 = 130 coins
        image: "https://images.unsplash.com/photo-1552902865-b72c031ac5ea?auto=format&fit=crop&q=80&w=300",
        category: "Strumpor",
        active: true,
      },
      {
        name: "Doftljus Vanilj",
        qbVariantId: "12346",
        price: 149,
        sellerCut: 90, // 45 SEK × 2 = 90 coins
        image: "https://images.unsplash.com/photo-1603006905003-be475563bc59?auto=format&fit=crop&q=80&w=300",
        category: "Ljus",
        active: true,
      },
      {
        name: "Chokladflarn Lyx",
        qbVariantId: "12347",
        price: 129,
        sellerCut: 80, // 40 SEK × 2 = 80 coins
        image: "https://images.unsplash.com/photo-1499195333224-3ce974eecb47?auto=format&fit=crop&q=80&w=300",
        category: "Kakor",
        active: true,
      },
      {
        name: "Grillkrydda BBQ",
        qbVariantId: "12348",
        price: 99,
        sellerCut: 60, // 30 SEK × 2 = 60 coins
        image: "https://images.unsplash.com/photo-1596040033229-a9821ebd058d?auto=format&fit=crop&q=80&w=300",
        category: "Kryddor",
        active: true,
      },
      {
        name: "Powerbank Slim",
        qbVariantId: "12349",
        price: 299,
        sellerCut: 160, // 80 SEK × 2 = 160 coins
        image: "https://images.unsplash.com/photo-1609091839311-d5365f9ff1c5?auto=format&fit=crop&q=80&w=300",
        category: "Gadgets",
        active: true,
      },
    ];

    for (const product of products) {
      await ctx.db.insert("products", product);
    }

    return { message: `Seeded ${products.length} products` };
  },
});

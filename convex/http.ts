import { httpRouter } from "convex/server";
import { httpAction } from "./_generated/server";
import { api } from "./_generated/api";

const http = httpRouter();

/**
 * Quickbutik Webhook Endpoint
 *
 * Expected payload from n8n (transformed from Quickbutik):
 * {
 *   seller_code: string,  // Discount code = seller's referral code
 *   amount: number,       // Order total in SEK
 *   product_name: string, // Main product name
 *   order_id: string      // Quickbutik order ID
 * }
 */
http.route({
  path: "/webhook/quickbutik",
  method: "POST",
  handler: httpAction(async (ctx, request) => {
    try {
      const body = await request.json();
      const { seller_code, amount, product_name, order_id } = body;

      // Validate required fields
      if (!seller_code || !amount) {
        return new Response(
          JSON.stringify({ error: "Missing required fields: seller_code, amount" }),
          { status: 400, headers: { "Content-Type": "application/json" } }
        );
      }

      // Record the sale
      const result = await ctx.runMutation(api.transactions.recordSale, {
        sellerCode: seller_code,
        amount: Number(amount),
        productName: product_name || "Unknown Product",
        orderId: order_id,
      });

      return new Response(JSON.stringify(result), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    } catch (error: any) {
      console.error("Webhook error:", error);
      return new Response(
        JSON.stringify({ error: error.message || "Internal error" }),
        { status: 500, headers: { "Content-Type": "application/json" } }
      );
    }
  }),
});

/**
 * Health check endpoint
 */
http.route({
  path: "/health",
  method: "GET",
  handler: httpAction(async () => {
    return new Response(
      JSON.stringify({ status: "ok", service: "coinflow", timestamp: Date.now() }),
      { status: 200, headers: { "Content-Type": "application/json" } }
    );
  }),
});

export default http;

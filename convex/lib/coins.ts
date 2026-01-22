/**
 * Coinflow Coin Economics
 *
 * Simple model:
 * - 100 SEK sale = 200 coins (2x rate)
 * - Cash out: 10 coins = 1 SEK
 * - No hidden "real" vs "display" - what you see is what you have
 */

export const SEK_TO_COINS_RATE = 2; // 100 SEK = 200 coins
export const CASH_OUT_RATE = 0.1; // 10 coins = 1 SEK

// Referral system
export const REFERRAL_SALES_THRESHOLD = 5; // Sales needed to trigger bonus
export const REFERRAL_BONUS_COINS = 100; // Bonus coins for referrer

// XP and leveling
export const XP_PER_SALE = 100;
export const XP_PER_LEVEL = 1000;

/**
 * Calculate coins earned from a sale
 * 100 SEK × 2 = 200 coins
 */
export function calculateCoins(amountSEK: number): number {
  return Math.floor(amountSEK * SEK_TO_COINS_RATE);
}

/**
 * Calculate SEK value for cash out
 * 100 coins × 0.1 = 10 SEK
 */
export function coinsToSEK(coins: number): number {
  return coins * CASH_OUT_RATE;
}

/**
 * Format coins for display (with thousands separator)
 */
export function formatCoins(coins: number): string {
  return coins.toLocaleString("sv-SE");
}

/**
 * Calculate level from XP
 */
export function calculateLevel(xp: number): number {
  return Math.floor(xp / XP_PER_LEVEL) + 1;
}

/**
 * Generate unique referral code (6 chars)
 */
export function generateReferralCode(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // No confusing chars (0/O, 1/I/L)
  let code = "";
  for (let i = 0; i < 6; i++) {
    code += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return code;
}

// Feature flags. Payments are OFF by default so the app runs with zero paid
// dependencies (registration becomes a free RSVP). Set
// EXPO_PUBLIC_PAYMENTS_ENABLED=true (and configure Razorpay keys in the Edge
// Functions) to turn on the real checkout.
export const PAYMENTS_ENABLED = process.env.EXPO_PUBLIC_PAYMENTS_ENABLED === 'true';

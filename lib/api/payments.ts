import { supabase } from '../supabase';

export interface RazorpayOrder {
  orderId: string;
  amountInr: number;
  keyId: string;
}

// Ask the Edge Function (which holds the Razorpay secret) to create an order for a
// pending registration. The client then opens Razorpay checkout with the returned
// order + public keyId; the razorpay-webhook function verifies + confirms server-side.
export async function createRazorpayOrder(registrationId: string): Promise<RazorpayOrder> {
  const { data, error } = await supabase.functions.invoke('razorpay-order', {
    body: { registrationId },
  });
  if (error) throw error;
  return data as RazorpayOrder;
}

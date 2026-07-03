// Razorpay webhook — verifies the HMAC signature, then (idempotently) marks the
// payment captured and confirms the registration. Server-only (service role).
//
// Secrets: SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, RAZORPAY_WEBHOOK_SECRET.
// Configure the webhook in the Razorpay dashboard for payment.captured / order.paid.
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

async function hmacSha256Hex(secret: string, msg: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(msg));
  return [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}

Deno.serve(async (req: Request) => {
  const secret = Deno.env.get('RAZORPAY_WEBHOOK_SECRET')!;
  const sig = req.headers.get('x-razorpay-signature') ?? '';
  const body = await req.text();

  const expected = await hmacSha256Hex(secret, body);
  if (!timingSafeEqual(sig, expected)) return new Response('bad signature', { status: 400 });

  const event = JSON.parse(body);
  if (event.event === 'payment.captured' || event.event === 'order.paid') {
    const payment = event.payload?.payment?.entity;
    const orderId = payment?.order_id;
    const paymentId = payment?.id;
    if (orderId) {
      const admin = createClient(
        Deno.env.get('SUPABASE_URL')!,
        Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
      );
      const { data: pay } = await admin
        .from('payments')
        .select('id,registration_id,amount_inr,status')
        .eq('order_id', orderId)
        .single();
      // Unknown order, or a row that isn't awaiting capture (already captured =
      // idempotent replay; failed/refunded must not be resurrected): ack and stop.
      if (!pay || pay.status !== 'created') return new Response('ok', { status: 200 });

      // The captured amount must match what our order was created for (paise).
      if (typeof payment?.amount !== 'number' || payment.amount !== pay.amount_inr * 100) {
        await admin.from('payments').update({ status: 'failed' }).eq('id', pay.id);
        console.error(
          `[razorpay-webhook] amount mismatch on order ${orderId}: got ${payment?.amount}, expected ${pay.amount_inr * 100}`,
        );
        return new Response('ok', { status: 200 });
      }

      const { data: captured } = await admin
        .from('payments')
        .update({ status: 'captured', payment_id: paymentId, signature: sig })
        .eq('id', pay.id)
        .eq('status', 'created') // guard the transition against concurrent deliveries
        .select('registration_id')
        .maybeSingle();
      if (captured?.registration_id) {
        await admin
          .from('registrations')
          .update({ status: 'confirmed' })
          .eq('id', captured.registration_id)
          .eq('status', 'pending');
      }
    }
  }
  return new Response('ok', { status: 200 });
});

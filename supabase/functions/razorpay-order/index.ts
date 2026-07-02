// Razorpay order creation (test mode). Holds the secret key server-side; the client
// only ever receives the public keyId + orderId. Verifies the registration belongs to
// the caller, then upserts a `payments` row (service role) as 'created'.
//
// Secrets (supabase secrets set ...): SUPABASE_URL, SUPABASE_ANON_KEY,
// SUPABASE_SERVICE_ROLE_KEY, RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET.
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

Deno.serve(async (req: Request) => {
  if (req.method !== 'POST') return json({ error: 'method not allowed' }, 405);

  const authHeader = req.headers.get('Authorization') ?? '';
  const { registrationId } = await req.json().catch(() => ({ registrationId: undefined }));
  if (!registrationId) return json({ error: 'registrationId required' }, 400);

  const url = Deno.env.get('SUPABASE_URL')!;
  const anon = Deno.env.get('SUPABASE_ANON_KEY')!;
  const service = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
  const keyId = Deno.env.get('RAZORPAY_KEY_ID')!;
  const keySecret = Deno.env.get('RAZORPAY_KEY_SECRET')!;

  // Identify the caller from their JWT.
  const asUser = createClient(url, anon, { global: { headers: { Authorization: authHeader } } });
  const { data: userData } = await asUser.auth.getUser();
  const userId = userData.user?.id;
  if (!userId) return json({ error: 'unauthorized' }, 401);

  const admin = createClient(url, service);
  const { data: reg } = await admin
    .from('registrations')
    .select('id,user_id,amount_inr')
    .eq('id', registrationId)
    .single();
  if (!reg || reg.user_id !== userId) return json({ error: 'registration not found' }, 404);

  // Create the Razorpay order (amount in paise).
  const orderRes = await fetch('https://api.razorpay.com/v1/orders', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: 'Basic ' + btoa(`${keyId}:${keySecret}`),
    },
    body: JSON.stringify({
      amount: reg.amount_inr * 100,
      currency: 'INR',
      receipt: reg.id,
      notes: { registration_id: reg.id },
    }),
  });
  if (!orderRes.ok) return json({ error: 'razorpay order failed' }, 502);
  const order = await orderRes.json();

  await admin.from('payments').upsert(
    {
      registration_id: reg.id,
      provider: 'razorpay',
      order_id: order.id,
      amount_inr: reg.amount_inr,
      currency: 'INR',
      status: 'created',
    },
    { onConflict: 'registration_id' },
  );

  return json({ orderId: order.id, amountInr: reg.amount_inr, keyId });
});

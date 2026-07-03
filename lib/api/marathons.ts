import { supabase } from '../supabase';
import type { Marathon, MarathonDistance, Registration } from '../types';
import { previewMarathons, previewMarathon, previewRegistrations } from '../preview';

type MarathonRow = {
  id: string;
  organizer_id: string;
  title: string;
  city: string;
  venue: string | null;
  start_at: string;
  distances: unknown;
  price_inr: number;
  capacity: number | null;
  banner_url: string | null;
  description: string | null;
  status: string;
};

function toMarathon(r: MarathonRow): Marathon {
  return {
    id: r.id,
    organizer_id: r.organizer_id,
    title: r.title,
    city: r.city,
    venue: r.venue,
    start_at: r.start_at,
    distances: (r.distances ?? []) as MarathonDistance[],
    price_inr: r.price_inr,
    capacity: r.capacity,
    banner_url: r.banner_url,
    description: r.description,
    status: r.status,
  };
}

export async function fetchMarathons(preview: boolean, city?: string): Promise<Marathon[]> {
  if (preview) {
    const all = previewMarathons();
    return city ? all.filter((m) => m.city === city) : all;
  }
  let q = supabase
    .from('marathons')
    .select('*')
    .eq('status', 'published')
    .order('start_at', { ascending: true });
  if (city) q = q.eq('city', city);
  const { data, error } = await q;
  if (error) throw error;
  return ((data ?? []) as unknown as MarathonRow[]).map(toMarathon);
}

export async function fetchMarathon(id: string, preview: boolean): Promise<Marathon | null> {
  if (preview) return previewMarathon(id) ?? null;
  const { data, error } = await supabase.from('marathons').select('*').eq('id', id).single();
  if (error) throw error;
  return data ? toMarathon(data as unknown as MarathonRow) : null;
}

export async function fetchMyRegistrations(
  userId: string,
  preview: boolean,
): Promise<Registration[]> {
  if (preview) return previewRegistrations();
  const { data, error } = await supabase
    .from('registrations')
    .select('id,marathon_id,ticket_type,amount_inr,status,created_at')
    .eq('user_id', userId)
    .order('created_at', { ascending: false });
  if (error) throw error;
  return (data ?? []) as Registration[];
}

export async function fetchMyOrganizer(
  userId: string,
): Promise<{ org_name: string; verified: boolean } | null> {
  const { data, error } = await supabase
    .from('organizers')
    .select('org_name,verified')
    .eq('user_id', userId)
    .maybeSingle();
  if (error) throw error;
  return data ?? null;
}

export async function becomeOrganizer(userId: string, orgName: string): Promise<void> {
  const { error } = await supabase
    .from('organizers')
    .insert({ user_id: userId, org_name: orgName });
  if (error) throw error;
}

export async function createMarathon(args: {
  organizerId: string;
  title: string;
  city: string;
  venue: string;
  startAt: string;
  distances: MarathonDistance[];
  priceInr: number;
}): Promise<string> {
  const { data, error } = await supabase
    .from('marathons')
    .insert({
      organizer_id: args.organizerId,
      title: args.title,
      city: args.city,
      venue: args.venue,
      start_at: args.startAt,
      distances: args.distances,
      price_inr: args.priceInr,
      status: 'published',
    })
    .select('id')
    .single();
  if (error || !data) throw error ?? new Error('create failed');
  return data.id;
}

// Create a pending registration. RLS pins amount_inr to the published tier price
// and forces status='pending' — confirmation only ever happens server-side (the
// payment webhook, or confirm_free_rsvp below while payments are off). PII (if
// collected) is encrypted server-side; this row carries no plaintext contact info.
export async function createRegistration(args: {
  marathonId: string;
  userId: string;
  ticketType: string;
  amountInr: number;
}): Promise<string> {
  const { data, error } = await supabase
    .from('registrations')
    .insert({
      marathon_id: args.marathonId,
      user_id: args.userId,
      ticket_type: args.ticketType,
      amount_inr: args.amountInr,
      status: 'pending',
    })
    .select('id')
    .single();
  if (error || !data) throw error ?? new Error('registration failed');
  return data.id;
}

// Free-RSVP confirmation. The RPC refuses if the server says payments are live,
// so a stale client build can't hand out free confirmed tickets.
export async function confirmFreeRsvp(registrationId: string): Promise<void> {
  const { error } = await supabase.rpc('confirm_free_rsvp', {
    p_registration_id: registrationId,
  });
  if (error) throw error;
}

import { useState } from 'react';
import { View, ScrollView, TouchableOpacity, Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../lib/auth';
import { isPreview } from '../lib/preview';
import { useTheme } from '../lib/ui';
import { Text, Box, Row, DataState, PrimaryButton, Badge, CloseButton } from '../lib/ui/components';
import { useMarathon } from '../lib/hooks/queries';
import { createRegistration, confirmFreeRsvp, createRazorpayOrder } from '../lib/api';
import type { RazorpayOrder } from '../lib/api/payments';
import { PAYMENTS_ENABLED } from '../lib/config';

function fmtDate(iso: string): string {
  return new Date(iso).toLocaleString(undefined, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

function loadScript(src: string): Promise<void> {
  return new Promise((resolve, reject) => {
    if (typeof document === 'undefined') return reject(new Error('no dom'));
    if (document.querySelector(`script[src="${src}"]`)) return resolve();
    const s = document.createElement('script');
    s.src = src;
    s.onload = () => resolve();
    s.onerror = () => reject(new Error('script load failed'));
    document.head.appendChild(s);
  });
}

// Web Razorpay checkout. (Native would use react-native-razorpay in a dev build.)
async function openRazorpay(order: RazorpayOrder, name: string): Promise<void> {
  if (Platform.OS !== 'web') return; // native checkout wired in a later native build
  await loadScript('https://checkout.razorpay.com/v1/checkout.js');
  await new Promise<void>((resolve, reject) => {
    const RZ = (window as any).Razorpay;
    if (!RZ) return reject(new Error('razorpay unavailable'));
    const rz = new RZ({
      key: order.keyId,
      amount: order.amountInr * 100,
      currency: 'INR',
      name,
      order_id: order.orderId,
      handler: () => resolve(),
      modal: { ondismiss: () => reject(new Error('dismissed')) },
    });
    rz.open();
  });
}

export default function MarathonDetail({ route, navigation }: any) {
  const { marathonId } = route.params;
  const { session } = useAuth();
  const preview = isPreview(session);
  const { palette, radii } = useTheme();
  const insets = useSafeAreaInsets();
  const { data: m, isLoading, error, refetch } = useMarathon(marathonId, preview);
  const [ticket, setTicket] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const selected = m?.distances.find((d) => d.label === ticket) ?? m?.distances[0];

  async function register() {
    if (!m || !selected) return;
    setBusy(true);
    setMsg(null);
    try {
      if (preview || !session) {
        await new Promise((r) => setTimeout(r, 700)); // simulate in preview
        setDone(true);
        setMsg('Registered (demo). No real charge in preview.');
      } else if (!PAYMENTS_ENABLED) {
        // Payments off → free RSVP: insert pending, confirm via the server-side
        // RPC (which refuses if the DB says payments are actually live).
        const regId = await createRegistration({
          marathonId: m.id,
          userId: session.user.id,
          ticketType: selected.label,
          amountInr: selected.price_inr,
        });
        await confirmFreeRsvp(regId);
        setDone(true);
        setMsg("You're in — free RSVP confirmed.");
      } else {
        const regId = await createRegistration({
          marathonId: m.id,
          userId: session.user.id,
          ticketType: selected.label,
          amountInr: selected.price_inr,
        });
        const order = await createRazorpayOrder(regId);
        await openRazorpay(order, m.title);
        setDone(true);
        setMsg('Payment submitted — confirmation arrives once verified.');
      }
    } catch {
      setMsg('Checkout did not complete. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <View style={{ flex: 1, backgroundColor: palette.bg }}>
      <DataState loading={isLoading} error={error} empty={!m} onRetry={() => refetch()}>
        {m && (
          <ScrollView
            contentContainerStyle={{
              padding: 20,
              paddingTop: insets.top + 20,
              paddingBottom: insets.bottom + 60,
            }}
          >
            <CloseButton onPress={() => navigation.goBack()} style={{ alignSelf: 'flex-end' }} />

            <Box gap={2} pb={4}>
              <Row gap={2}>
                <Badge label={m.city} tone="blue" variant="soft" />
                <Text variant="captionBold" color="muted">
                  {fmtDate(m.start_at)}
                </Text>
              </Row>
              <Text variant="hero" color="text" numberOfLines={3}>
                {m.title}
              </Text>
              {m.venue ? (
                <Text variant="body" color="muted">
                  {m.venue}
                </Text>
              ) : null}
            </Box>

            {m.description ? (
              <Text variant="body" color="textDim" style={{ marginBottom: 20 }}>
                {m.description}
              </Text>
            ) : null}

            <Text variant="caption" color="muted" style={{ marginBottom: 10 }}>
              Choose distance
            </Text>
            <Box gap={2} pb={5}>
              {m.distances.map((d) => {
                const active = (selected?.label ?? '') === d.label;
                return (
                  <TouchableOpacity
                    key={d.label}
                    onPress={() => setTicket(d.label)}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                    style={{
                      flexDirection: 'row',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      padding: 14,
                      borderRadius: radii.md,
                      borderWidth: 1.5,
                      borderColor: active ? palette.blue : palette.line,
                      backgroundColor: active ? palette.surfaceAlt : 'transparent',
                    }}
                  >
                    <Text variant="rowName" color="text">
                      {d.label} · {d.km} km
                    </Text>
                    <Text variant="badge" color="blueText">
                      ₹{d.price_inr}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </Box>

            <PrimaryButton
              label={
                done
                  ? 'Registered'
                  : PAYMENTS_ENABLED
                    ? `Register · ₹${selected?.price_inr ?? m.price_inr}`
                    : 'RSVP · Free'
              }
              onPress={register}
              loading={busy}
              disabled={done}
            />
            <Text variant="caption" color="muted" style={{ textAlign: 'center', marginTop: 12 }}>
              {msg ??
                (PAYMENTS_ENABLED
                  ? 'Secure payment via Razorpay · test mode'
                  : 'Free RSVP · paid tickets open later')}
            </Text>
          </ScrollView>
        )}
      </DataState>
    </View>
  );
}

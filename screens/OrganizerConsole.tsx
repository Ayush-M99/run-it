import { useEffect, useState } from 'react';
import { ScrollView, KeyboardAvoidingView, KeyboardTypeOptions, Platform } from 'react-native';
import { useAuth } from '../lib/auth';
import { isPreview } from '../lib/preview';
import { useTheme } from '../lib/ui';
import { Text, Box, PrimaryButton, Badge, TextField, DataState } from '../lib/ui/components';
import { fetchMyOrganizer, becomeOrganizer, createMarathon } from '../lib/api';

export default function OrganizerConsole() {
  const { session } = useAuth();
  const preview = isPreview(session);
  const { palette } = useTheme();
  const [org, setOrg] = useState<{ org_name: string; verified: boolean } | null>(null);
  const [orgLoading, setOrgLoading] = useState(!preview);
  const [orgError, setOrgError] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [orgName, setOrgName] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [msgIsError, setMsgIsError] = useState(false);

  const [title, setTitle] = useState('');
  const [city, setCity] = useState('');
  const [venue, setVenue] = useState('');
  const [date, setDate] = useState('');
  const [price, setPrice] = useState('');

  useEffect(() => {
    if (preview || !session) {
      setOrgLoading(false);
      return;
    }
    let cancelled = false;
    setOrgLoading(true);
    setOrgError(false);
    fetchMyOrganizer(session.user.id)
      .then((o) => {
        if (!cancelled) setOrg(o);
      })
      .catch(() => {
        // A failed lookup must not masquerade as "you're a new organizer" —
        // that renders the signup form to an existing, verified organizer.
        if (!cancelled) setOrgError(true);
      })
      .finally(() => {
        if (!cancelled) setOrgLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [preview, session, reloadKey]);

  // In preview show the "awaiting verification" state so the flow is visible.
  const view = preview ? { org_name: 'Demo Org', verified: false } : org;

  async function become() {
    if (preview) return setMsg('Preview: writes are disabled.');
    if (!session) return;
    setBusy(true);
    setMsg(null);
    setMsgIsError(false);
    try {
      await becomeOrganizer(session.user.id, orgName || 'My Org');
      setOrg({ org_name: orgName || 'My Org', verified: false });
      setMsg('Request sent — an admin verifies organizers before you can publish.');
    } catch {
      setMsgIsError(true);
      setMsg('Could not submit the request. Check your connection and try again.');
    } finally {
      setBusy(false);
    }
  }

  async function create() {
    if (preview) return setMsg('Preview: writes are disabled.');
    if (!session) return;
    setBusy(true);
    setMsg(null);
    setMsgIsError(false);
    try {
      await createMarathon({
        organizerId: session.user.id,
        title,
        city,
        venue,
        startAt: new Date(date || Date.now()).toISOString(),
        distances: [{ label: '10K', km: 10, price_inr: Number(price) || 500 }],
        priceInr: Number(price) || 500,
      });
      setMsg('Marathon published.');
      setTitle('');
      setCity('');
      setVenue('');
      setDate('');
      setPrice('');
    } catch {
      setMsgIsError(true);
      setMsg('Publish failed — organizer must be verified, and all fields valid.');
    } finally {
      setBusy(false);
    }
  }

  const field = (ph: string, val: string, set: (s: string) => void, kb?: KeyboardTypeOptions) => (
    <TextField
      placeholder={ph}
      value={val}
      onChangeText={set}
      keyboardType={kb}
      autoCapitalize="words"
    />
  );

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={{ flex: 1, backgroundColor: palette.bg }}
    >
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ padding: 20, paddingBottom: 60 }}
        keyboardShouldPersistTaps="handled"
      >
        <Text variant="caption" color="muted">
          Organizer
        </Text>
        <Text variant="title" color="text" style={{ marginBottom: 16 }}>
          Host console
        </Text>

        <DataState
          loading={orgLoading}
          error={orgError ? new Error('organizer lookup failed') : undefined}
          errorTitle="Couldn’t load your organizer status"
          onRetry={() => setReloadKey((k) => k + 1)}
        >
          {!view && (
            <Box gap={2}>
              <Text variant="body" color="muted">
                Become a verified organizer to publish marathons on Miles.
              </Text>
              {field('Organization name', orgName, setOrgName)}
              <PrimaryButton label="Request organizer access" onPress={become} loading={busy} />
            </Box>
          )}

          {view && !view.verified && (
            <Box gap={3}>
              <Badge label="Awaiting verification" tone="gold" variant="outline" />
              <Text variant="body" color="muted">
                Registered as “{view.org_name}”. An admin verifies organizers before you can publish
                — payments and listings unlock after that.
              </Text>
            </Box>
          )}

          {view && view.verified && (
            <Box gap={2}>
              <Text variant="rowName" color="text">
                New marathon
              </Text>
              {field('Title', title, setTitle)}
              {field('City', city, setCity)}
              {field('Venue', venue, setVenue)}
              {field('Date (YYYY-MM-DD)', date, setDate)}
              {field('Price ₹ (10K)', price, setPrice, 'number-pad')}
              <PrimaryButton label="Publish marathon" onPress={create} loading={busy} />
            </Box>
          )}
        </DataState>

        {msg ? (
          <Text variant="caption" color={msgIsError ? 'red' : 'muted'} style={{ marginTop: 14 }}>
            {msg}
          </Text>
        ) : null}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

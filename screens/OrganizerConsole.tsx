import { useEffect, useState } from 'react';
import { ScrollView, KeyboardTypeOptions } from 'react-native';
import { useAuth } from '../lib/auth';
import { isPreview } from '../lib/preview';
import { useTheme } from '../lib/ui';
import { Text, Box, PrimaryButton, Badge, TextField } from '../lib/ui/components';
import { fetchMyOrganizer, becomeOrganizer, createMarathon } from '../lib/api';

export default function OrganizerConsole() {
  const { session } = useAuth();
  const preview = isPreview(session);
  const { palette } = useTheme();
  const [org, setOrg] = useState<{ org_name: string; verified: boolean } | null>(null);
  const [orgName, setOrgName] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const [title, setTitle] = useState('');
  const [city, setCity] = useState('');
  const [venue, setVenue] = useState('');
  const [date, setDate] = useState('');
  const [price, setPrice] = useState('');

  useEffect(() => {
    if (preview || !session) return;
    fetchMyOrganizer(session.user.id)
      .then(setOrg)
      .catch(() => {});
  }, [preview, session]);

  // In preview show the "awaiting verification" state so the flow is visible.
  const view = preview ? { org_name: 'Demo Org', verified: false } : org;

  async function become() {
    if (preview) return setMsg('Preview: writes are disabled.');
    if (!session) return;
    setBusy(true);
    setMsg(null);
    try {
      await becomeOrganizer(session.user.id, orgName || 'My Org');
      setOrg({ org_name: orgName || 'My Org', verified: false });
      setMsg('Request sent — an admin verifies organizers before you can publish.');
    } catch {
      setMsg('Could not submit request.');
    } finally {
      setBusy(false);
    }
  }

  async function create() {
    if (preview) return setMsg('Preview: writes are disabled.');
    if (!session) return;
    setBusy(true);
    setMsg(null);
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
      setMsg('Publish failed — needs a verified organizer.');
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
    <ScrollView
      style={{ flex: 1, backgroundColor: palette.bg }}
      contentContainerStyle={{ padding: 20, paddingBottom: 60 }}
    >
      <Text variant="caption" color="muted">
        Organizer
      </Text>
      <Text variant="title" color="text" style={{ marginBottom: 16 }}>
        Host console
      </Text>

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
            Registered as “{view.org_name}”. An admin verifies organizers before you can publish —
            payments and listings unlock after that.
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

      {msg ? (
        <Text variant="caption" color="muted" style={{ marginTop: 14 }}>
          {msg}
        </Text>
      ) : null}
    </ScrollView>
  );
}

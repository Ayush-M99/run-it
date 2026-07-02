// useSupabaseChannel — subscribe to Postgres changes and auto-remove the channel
// on unmount, so screens stop hand-rolling channel lifecycle (and leaking them).
// Pass name=null to disable (e.g. in preview mode). The callback is held in a ref
// so changing its identity each render doesn't churn the subscription.
import { useEffect, useRef } from 'react';
import type { RealtimePostgresChangesPayload } from '@supabase/supabase-js';
import { supabase } from '../supabase';

type ChangeEvent = 'INSERT' | 'UPDATE' | 'DELETE' | '*';

interface ChannelConfig {
  table: string;
  filter?: string;
  event?: ChangeEvent;
  schema?: string;
}

export function useSupabaseChannel(
  name: string | null,
  config: ChannelConfig,
  onChange: (payload: RealtimePostgresChangesPayload<Record<string, unknown>>) => void,
) {
  const cbRef = useRef(onChange);
  cbRef.current = onChange;
  const { table, filter, event = '*', schema = 'public' } = config;

  useEffect(() => {
    if (!name) return;
    const channel = supabase
      .channel(name)
      .on(
        'postgres_changes',
        { event, schema, table, filter } as never,
        (payload: RealtimePostgresChangesPayload<Record<string, unknown>>) =>
          cbRef.current(payload),
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [name, table, filter, event, schema]);
}

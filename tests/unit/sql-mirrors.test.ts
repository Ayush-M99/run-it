import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

// Drift gate: the SQL the README/Studio path pastes (supabase/*.sql) must stay
// byte-identical to the canonical migrations under supabase/migrations/. The
// integration tests load the mirrors with a real auth bootstrap, so keeping the
// migrations identical means they're validated transitively (no separate
// migration dry-run, which would fail on the auth.users FK without that setup).
const root = process.cwd();
const read = (p: string) => readFileSync(join(root, p), 'utf8');

describe('SQL mirror <-> migration drift gate', () => {
  const pairs: [string, string][] = [
    ['supabase/schema.sql', 'supabase/migrations/20260425000001_schema.sql'],
    ['supabase/functions.sql', 'supabase/migrations/20260425000002_functions.sql'],
    ['supabase/cron.sql', 'supabase/migrations/20260425000003_cron.sql'],
  ];
  it.each(pairs)('%s matches %s', (mirror, migration) => {
    expect(read(mirror)).toBe(read(migration));
  });
});

# Contributing to Miles

Thanks for helping! Keep changes small, typed, and verified.

## Setup

```bash
npm install
npm run web          # instant browser preview (no backend) → "Preview app UI"
```

Full backend (optional): see [README.md](README.md) → Quick start and [PUBLISHING.md](PUBLISHING.md).

## Before every PR

```bash
npm run check        # typecheck · eslint · prettier · unit (+ integration in CI)
```

- Go through the **API layer** (`lib/api/*`) for any Supabase access — screens never import the
  client directly.
- Use **design tokens + primitives** (`lib/ui/`), not hardcoded colors/spacing/fonts.
- Keep `supabase/*.sql` **byte-identical** to their `supabase/migrations/*.sql` (a unit test gates
  this).
- New DB columns/RPCs → update [lib/database.types.ts](lib/database.types.ts).
- Never commit secrets; `.env` and `.claude/` are git-ignored.

## Conventions

TypeScript strict · functional React components · Conventional-ish commit messages
(`feat:`, `fix:`, `chore:`, `docs:`). Architecture: [ARCHITECTURE.md](ARCHITECTURE.md).
Every external dependency: [TECHSTACK.md](TECHSTACK.md).

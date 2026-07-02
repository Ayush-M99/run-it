-- Add per-user marker color override (nullable → falls back to a neutral tag color).
-- Safe for existing databases; the base schema.sql already includes the column for
-- fresh installs.
alter table profiles add column if not exists marker_color text;

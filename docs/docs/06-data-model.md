# 06 — Data Model (Postgres)

All money = integer paise. All timestamps `timestamptz`. UUID PKs. Soft-delete via `deleted_at` where noted.

```sql
create type user_role as enum ('buyer','dealer','admin');
create type pool_state as enum ('draft','open','locked','bidding','awarded','booking','fulfilled','cancelled','expired');
create type dealer_status as enum ('pending','approved','rejected','suspended');
create type bid_status as enum ('submitted','withdrawn','won','lost');

create table users (
  id uuid primary key default gen_random_uuid(),
  phone text unique not null,
  role user_role not null default 'buyer',
  full_name text not null,
  email text,
  city_id uuid references cities(id),
  consent_at timestamptz not null,
  created_at timestamptz default now(), deleted_at timestamptz
);

create table cities (id uuid primary key default gen_random_uuid(), name text, state text, slug text unique);

create table brands (id uuid primary key default gen_random_uuid(), name text unique, slug text unique);
create table models (id uuid primary key default gen_random_uuid(), brand_id uuid references brands, name text, segment text, slug text unique, body_type text);
create table variants (
  id uuid primary key default gen_random_uuid(), model_id uuid references models,
  name text, fuel text, transmission text, seating int
);
create table variant_prices (
  variant_id uuid references variants, city_id uuid references cities,
  ex_showroom_paise bigint not null, effective_from date not null,
  primary key (variant_id, city_id, effective_from)
);

create table dealers (
  id uuid primary key default gen_random_uuid(), owner_user_id uuid references users,
  legal_name text, display_name text, gstin text unique, city_id uuid references cities,
  address text, status dealer_status default 'pending', rating_avg numeric(3,2), rating_count int default 0,
  verified_at timestamptz
);
create table dealer_brands (dealer_id uuid references dealers, brand_id uuid references brands, auth_doc_path text, primary key (dealer_id, brand_id));

create table pools (
  id uuid primary key default gen_random_uuid(),
  city_id uuid references cities, model_id uuid references models,
  state pool_state default 'draft',
  min_size int not null check (min_size >= 3), target_size int, max_size int,
  opens_at timestamptz, closes_at timestamptz, bidding_ends_at timestamptz,
  created_by uuid references users, created_at timestamptz default now()
);
create table pool_variants (pool_id uuid references pools, variant_id uuid references variants, primary key (pool_id, variant_id));
create table pool_members (
  pool_id uuid references pools, user_id uuid references users,
  variant_id uuid references variants, color_pref text, joined_at timestamptz default now(),
  left_at timestamptz, confirmed_at timestamptz, primary key (pool_id, user_id)
);

create table bids (
  id uuid primary key default gen_random_uuid(),
  pool_id uuid references pools, dealer_id uuid references dealers,
  status bid_status default 'submitted', delivery_days int not null, valid_until date not null,
  terms text, no_hidden_charges_attested boolean not null,
  submitted_at timestamptz default now(), unique (pool_id, dealer_id)
);
create table bid_tiers (
  bid_id uuid references bids, min_buyers int not null, discount_paise bigint not null,
  primary key (bid_id, min_buyers)  -- discounts must increase with min_buyers (validated in app + trigger)
);
create table bid_line_items (
  id uuid primary key default gen_random_uuid(), bid_id uuid references bids, variant_id uuid references variants,
  kind text check (kind in ('ex_showroom','rto','insurance','tcs','handling','fastag','accessory','warranty','other')),
  label text, amount_paise bigint, included boolean default true
);
create table bid_scores (bid_id uuid primary key references bids, total numeric, breakdown jsonb, computed_at timestamptz);

create table deliveries (
  pool_id uuid, user_id uuid, bid_id uuid references bids, invoice_path text, delivered_on date,
  verified_by uuid references users, verified_at timestamptz, primary key (pool_id, user_id)
);
create table reviews (id uuid primary key default gen_random_uuid(), dealer_id uuid references dealers, user_id uuid references users, pool_id uuid, rating int check (rating between 1 and 5), body text, created_at timestamptz default now());

create table notifications (id uuid primary key default gen_random_uuid(), user_id uuid, channel text, template text, payload jsonb, idempotency_key text unique, sent_at timestamptz, status text);
create table audit_log (id bigserial primary key, actor_id uuid, action text, entity text, entity_id uuid, diff jsonb, at timestamptz default now());
create table ranking_weights (id int primary key default 1, price int, delivery int, rating int, freebies int);
create table referrals (id uuid primary key default gen_random_uuid(), referrer_id uuid, pool_id uuid, referred_user_id uuid, created_at timestamptz default now());
-- Phase 2: tokens(id, pool_id, user_id, amount_paise, provider_ref, status, refunded_at)
```

## Indexes
`pools(city_id, model_id, state)`, `pool_members(user_id)`, `bids(pool_id)`, `notifications(idempotency_key)`.

## RLS summary
- users: self read/update; admin all.
- pools/models/variants: public read of open pools (no member identities).
- pool_members: member reads own row; dealer reads only after `confirmed_at` and bid won.
- bids: dealer reads/writes own; buyers read ranked bids only when pool state >= `awarded`; admin all.

## Additional tables (privacy layer, see docs/14)
```sql
create table consents (
  id uuid primary key default gen_random_uuid(), user_id uuid references users,
  purpose text not null, policy_version text not null, granted boolean not null,
  ip_hash text, at timestamptz default now()
);
create table contact_reveals (
  id bigserial primary key, pool_id uuid, bid_id uuid, dealer_id uuid references dealers,
  buyer_id uuid references users, mode text check (mode in ('masked_call','direct')),
  consent_id uuid references consents, at timestamptz default now()
);
create table call_sessions (
  id uuid primary key default gen_random_uuid(), reveal_id bigint references contact_reveals,
  virtual_number text, provider_ref text, started_at timestamptz, duration_s int
);
create table honeytokens (
  id uuid primary key default gen_random_uuid(), dealer_id uuid references dealers,
  virtual_number text unique, label text, created_at timestamptz default now(), triggered_at timestamptz
);
create table pool_questions (
  id uuid primary key default gen_random_uuid(), pool_id uuid, author_handle text, role user_role,
  body text, moderated boolean default false, created_at timestamptz default now()
);
```
Store `users.phone` encrypted (app-level) plus `phone_hmac` for lookup; never select raw phone outside the reveal service.

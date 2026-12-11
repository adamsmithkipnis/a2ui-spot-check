-- A2UI spot check: storage for picks.
-- Reviewers can add picks and nothing else. They cannot read, change or delete rows, and they
-- cannot read which screen is which. The tally is exposed only as aggregate counts.

create table if not exists public.pairs (
  pair_id      text primary key,
  code         text not null unique,          -- opaque code the review page uses
  scenario     text not null,
  pair_type    text not null check (pair_type in ('attribute', 'before-after')),
  label        text not null,                 -- attribute name, or 'before and after'
  change       text,
  user_message text not null,
  a_label      text not null,
  b_label      text not null
);

create table if not exists public.variants (
  token     text primary key,                 -- opaque token the review page uses
  pair_code text not null references public.pairs (code) on delete cascade,
  variant   text not null check (variant in ('a', 'b')),
  unique (pair_code, variant),
  unique (pair_code, token)
);

create table if not exists public.picks (
  id           uuid primary key default gen_random_uuid(),
  created_at   timestamptz not null default now(),
  session_id   uuid not null,
  tag          text not null check (tag in ('author', 'designer', 'renter', 'guest', 'test')),
  pair_code    text not null references public.pairs (code) on delete cascade,
  choice_token text,                          -- null means "about the same"
  first_token  text not null,                 -- the screen shown first (left, or top on a phone)
  position     int  not null check (position between 1 and 200),
  reason       text check (reason in ('fewer-steps', 'clearer', 'less-to-read', 'more-trustworthy', 'other')),
  duration_ms  int  check (duration_ms between 0 and 86400000),
  unique (session_id, pair_code),
  foreign key (pair_code, choice_token) references public.variants (pair_code, token),
  foreign key (pair_code, first_token)  references public.variants (pair_code, token),
  check (choice_token is not null or reason is null)
);

alter table public.pairs    enable row level security;
alter table public.variants enable row level security;
alter table public.picks    enable row level security;

revoke all on public.pairs, public.variants, public.picks from anon, authenticated;
grant insert on public.picks to anon, authenticated;

drop policy if exists "anyone can add a pick" on public.picks;
create policy "anyone can add a pick" on public.picks
  for insert to anon, authenticated with check (true);

-- Aggregate counts per pair and audience tag. Rows tagged 'test' are left out.
create or replace function public.tally()
returns json language sql stable security definer set search_path = public as $$
  select coalesce(json_agg(row_to_json(t) order by t.pair_id), '[]'::json)
  from (
    select p.pair_id, p.scenario, p.pair_type, p.label, p.change, p.user_message, p.a_label, p.b_label,
      (select v.token from variants v where v.pair_code = p.code and v.variant = 'a') as a_token,
      (select v.token from variants v where v.pair_code = p.code and v.variant = 'b') as b_token,
      (select coalesce(json_agg(row_to_json(x) order by x.tag), '[]'::json) from (
         select k.tag, count(*)::int as n,
           (count(*) filter (where v.variant = 'a'))::int as a,
           (count(*) filter (where v.variant = 'b'))::int as b,
           (count(*) filter (where k.choice_token is null))::int as same,
           (count(*) filter (where k.choice_token = k.first_token))::int as chose_first
         from picks k left join variants v on v.token = k.choice_token
         where k.pair_code = p.code and k.tag <> 'test' group by k.tag) x) as by_tag,
      (select coalesce(json_agg(row_to_json(y) order by y.tag, y.variant, y.reason), '[]'::json) from (
         select k.tag, v.variant, k.reason, count(*)::int as n
         from picks k join variants v on v.token = k.choice_token
         where k.pair_code = p.code and k.tag <> 'test' and k.reason is not null
         group by k.tag, v.variant, k.reason) y) as reasons
    from pairs p
  ) t
$$;

revoke all on function public.tally() from public;
grant execute on function public.tally() to anon, authenticated;

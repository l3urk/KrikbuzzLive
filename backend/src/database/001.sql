create table if not exists users (
 id uuid primary key default gen_random_uuid(), email text unique not null, name text not null,
 hash text not null, role text not null default 'fan' check(role in ('fan','admin')), created_at timestamptz default now()
);
create table if not exists matches (
 id text primary key, seq integer not null default 0, state jsonb, due timestamptz default now(), running boolean default true
);
insert into matches(id) values('demo') on conflict do nothing;
create table if not exists cycles (
 id uuid primary key, match_id text not null references matches, started timestamptz default now(), result text
);
create table if not exists innings (
 cycle uuid references cycles, number smallint check(number in(1,2)), snapshot jsonb not null, summary jsonb,
 primary key(cycle,number)
);
create table if not exists balls (
 match_id text references matches, seq integer check(seq>0), cycle uuid not null, innings smallint not null,
 event jsonb not null, created_at timestamptz default clock_timestamp(), primary key(match_id,seq),
 foreign key(cycle,innings) references innings
);
create index if not exists by_cycle on balls(cycle,innings,seq);
create table if not exists predictions (
 fan uuid references users, cycle uuid references cycles, innings smallint, over_no smallint check(over_no between 1 and 20),
 bucket text not null check(bucket in ('0-5','6-10','11+')), points integer check(points in (0,3,10)), created_at timestamptz default now(),
 primary key(fan,cycle,innings,over_no)
);
create index if not exists by_over on predictions(cycle,innings,over_no);
create table if not exists chat (
 id serial primary key, fan uuid references users, match_id text references matches, body text not null, created_at timestamptz default now()
);
create index if not exists by_match on chat(match_id,id);
create table if not exists attempts (fan uuid references users, at timestamptz default clock_timestamp());
create index if not exists by_fan on attempts(fan,at);
create table if not exists commentary (
 match_id text,seq integer, line text not null, generated boolean default false, retry timestamptz default now(), attempts int default 0,
 primary key(match_id,seq), foreign key(match_id,seq) references balls
);
create index if not exists pending on commentary(retry) where not generated;
create table if not exists outbox(id serial primary key,payload jsonb not null,created_at timestamptz default now());
create table if not exists alerts(
 endpoint text primary key, subscription jsonb not null, fan uuid references users, cycle uuid references cycles, created_at timestamptz default now()
);
create index if not exists alert_cycle on alerts(cycle);
alter table commentary add column if not exists reused boolean not null default false;

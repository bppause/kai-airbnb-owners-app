-- Supabase schema for Propietarios Airbnb KAI
-- v80: multi-community foundation — adds communities, community_memberships, community_config tables;
--      adds community_id column to listings, incidents, notifications, audit_logs, email_delivery_logs;
--      adds community_id to email_templates with updated composite PK (community_id, key, language);
--      per-community unique index on listings(community_id, apt).
--      Previous: v74: notification_email on app_users; co_owners JSONB on listings; owner directory search.
--      v73: owner_resolution_at on incidents; SLA continues through verified-without-resolution;
--      ui_labels_es / ui_labels_en in app_config for admin-editable UI text; guest_state field.
--      Older: v45 owner WhatsApp, v43 role/permission controls, v42 multi-guest jsonb,
--      v37 guest city/country, v34 email delivery logs, v27 audit_logs, v26 analytics indexes.
-- Run this in Supabase Dashboard → SQL Editor → New query → Run.
-- Safe to run on an existing database — all statements use IF NOT EXISTS / ON CONFLICT DO NOTHING.
-- No demo/test data is inserted.

-- ─────────────────────────────────────────────────────────────────────────────
-- COMMUNITIES (v80)
-- ─────────────────────────────────────────────────────────────────────────────

create table if not exists public.communities (
  id text primary key,                     -- slug, e.g. 'kai', 'sol-caribe'
  name text not null,                      -- display name
  name_en text not null default '',
  tower text not null default '',          -- building identifier (e.g. 'KAI')
  city text not null default '',
  state text not null default '',
  country text not null default 'Colombia',
  logo_url text not null default '',
  background_url text not null default '/morros-kai-bg.jpg',
  description text not null default '',
  description_en text not null default '',
  is_active boolean not null default true,
  created_by_uid text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- v83: state field for filtering communities by state/province
alter table public.communities add column if not exists state text not null default '';

-- Seed the default KAI community
insert into public.communities (id, name, name_en, tower, city, country, background_url, description, description_en) values (
  'kai',
  'Propietarios Airbnb KAI',
  'KAI Airbnb Owners',
  'KAI',
  'Cartagena',
  'Colombia',
  '/morros-kai-bg.jpg',
  'Crear una comunidad organizada, informada y proactiva que proteja el valor de nuestras propiedades y eleve la experiencia en Morros KAI.',
  'Create an organized, informed, and proactive community that protects property value and improves the Morros KAI guest experience.'
) on conflict (id) do nothing;

-- ─────────────────────────────────────────────────────────────────────────────
-- COMMUNITY MEMBERSHIPS (v80)
-- ─────────────────────────────────────────────────────────────────────────────

create table if not exists public.community_memberships (
  id text primary key,
  community_id text not null references public.communities(id) on delete cascade,
  user_uid text not null,
  user_email text not null default '',
  role text not null default 'member' check (role in ('member', 'community_admin')),
  invited_by_uid text not null default '',
  joined_at timestamptz not null default now(),
  unique (community_id, user_uid)
);

-- Phase 5: per-community-admin permission flags (v81)
alter table public.community_memberships add column if not exists permissions jsonb not null default '{"canApproveRegistrations":true,"canResolveIncidents":true,"canManageListings":false}'::jsonb;

-- ─────────────────────────────────────────────────────────────────────────────
-- COMMUNITY CONFIG (v80)
-- Per-community overrides for app_config keys; server falls back to app_config
-- for any missing community_config keys.
-- ─────────────────────────────────────────────────────────────────────────────

create table if not exists public.community_config (
  community_id text not null references public.communities(id) on delete cascade,
  key text not null,
  value text not null default '',
  updated_at timestamptz not null default now(),
  primary key (community_id, key)
);

-- No initial rows needed; server falls back to app_config for missing community_config keys.

-- ─────────────────────────────────────────────────────────────────────────────
-- LISTINGS
-- ─────────────────────────────────────────────────────────────────────────────

create table if not exists public.listings (
  id text primary key,
  community_id text not null default 'kai' references public.communities(id),
  owner_uid text not null,
  owner text,
  user_email text not null default '',
  registration_id text,
  status text not null default 'approved' check (status in ('pending','approved','declined')),
  reason text not null default '',
  reviewed_by_uid text not null default '',
  reviewed_by_name text not null default '',
  reviewed_at timestamptz,
  apt text not null,
  tower text not null default 'KAI',
  rooms text not null,
  guests integer not null default 0,
  operator text default '',
  operator_email text not null default '',
  operator_whatsapp text not null default '',
  contact text not null default '',
  email text not null default '',
  airbnb text default '',
  co_owners jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

alter table public.listings add column if not exists community_id text not null default 'kai' references public.communities(id);
alter table public.listings add column if not exists user_email text not null default '';
alter table public.listings add column if not exists registration_id text;
alter table public.listings add column if not exists status text not null default 'approved';
alter table public.listings add column if not exists reason text not null default '';
alter table public.listings add column if not exists reviewed_by_uid text not null default '';
alter table public.listings add column if not exists reviewed_by_name text not null default '';
alter table public.listings add column if not exists reviewed_at timestamptz;
alter table public.listings add column if not exists email text not null default '';
alter table public.listings add column if not exists operator_email text not null default '';
alter table public.listings add column if not exists operator_whatsapp text not null default '';
alter table public.listings alter column contact set default '';
alter table public.listings alter column contact set not null;
alter table public.listings add column if not exists co_owners jsonb not null default '[]'::jsonb;

-- Someone asking to be a co-owner of a unit that already has an owner
-- (they typed its number in the registration or add-unit form and said
-- they co-own it). Only the unit's main owner approves — which adds them
-- to listings.co_owners — or declines. status: pending | approved |
-- declined | cancelled (withdrawn by them, or settled by another answer).
create table if not exists public.co_owner_requests (
  id text primary key,
  community_id text not null default 'kai',
  listing_id text not null references public.listings(id) on delete cascade,
  requester_uid text not null,
  requester_email text not null default '',
  first_name text not null default '',
  middle_name text not null default '',
  last_name text not null default '',
  whatsapp text not null default '',
  status text not null default 'pending',
  reason text not null default '',
  decided_by_uid text,
  decided_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_co_owner_requests_listing
  on public.co_owner_requests(listing_id, status);
create index if not exists idx_co_owner_requests_requester
  on public.co_owner_requests(requester_uid, created_at);
alter table public.co_owner_requests disable row level security;

-- Constraint guards
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'listings_status_valid') then
    alter table public.listings add constraint listings_status_valid check (status in ('pending','approved','declined')) not valid;
  end if;
  if not exists (select 1 from pg_constraint where conname = 'listings_apt_three_digits') then
    alter table public.listings add constraint listings_apt_three_digits check (apt ~ '^[0-9]{3}$') not valid;
  end if;
end $$;

-- If v15/v16 registration tables already exist, migrate their rows into listings.
-- After this, server.js reads/writes registration state only from public.listings.
do $$
begin
  if to_regclass('public.registrations') is not null and to_regclass('public.registration_listings') is not null then
    insert into public.listings (
      id, owner_uid, owner, user_email, registration_id, status, reason,
      reviewed_by_uid, reviewed_by_name, reviewed_at,
      apt, tower, rooms, guests, operator, operator_email, operator_whatsapp, contact, email, airbnb, created_at
    )
    select
      rl.id,
      r.user_uid,
      r.user_name,
      r.user_email,
      r.id,
      case when r.status = 'approved' then 'approved' when r.status = 'declined' then 'declined' else 'pending' end,
      coalesce(r.reason,''),
      coalesce(r.reviewed_by_uid,''),
      coalesce(r.reviewed_by_name,''),
      r.reviewed_at,
      rl.apt,
      coalesce(rl.tower,'KAI'),
      rl.rooms,
      rl.guests,
      coalesce(rl.operator,''),
      '',
      '',
      coalesce(rl.contact,''),
      coalesce(nullif(rl.email,''), r.user_email),
      coalesce(rl.airbnb,''),
      r.created_at
    from public.registration_listings rl
    join public.registrations r on r.id = rl.registration_id
    where not exists (select 1 from public.listings l where l.id = rl.id)
      and not exists (
        select 1 from public.listings l2
        where l2.apt = rl.apt and l2.status in ('pending','approved') and r.status in ('pending','approved')
      );
  end if;
end $$;

-- ─────────────────────────────────────────────────────────────────────────────
-- INCIDENTS
-- v73: owner_resolution_at tracks when owner adds their resolution/answer.
--      guest_state added to guest info.
--      SLA reminders continue until owner provides resolution (owner_resolution_at is set).
-- ─────────────────────────────────────────────────────────────────────────────

create table if not exists public.incidents (
  id text primary key,
  community_id text not null default 'kai' references public.communities(id),
  reporter_uid text not null,
  reporter_name text,
  apt_id text references public.listings(id) on delete cascade,
  apt_label text,
  guest_name text not null,
  guest_city text default '',
  guest_state text default '',
  guest_country text default '',
  incident_date date not null default current_date,
  type text not null default 'other',
  category text not null default 'minor',
  description text not null,
  status text not null default 'open' check (status in ('open', 'verified', 'resolved')),
  owner_guest_names text not null default '',
  owner_comments text not null default '',
  owner_resolution text not null default '',
  owner_resolution_at timestamptz,
  owner_email_opened_at timestamptz,
  owner_viewed_at timestamptz,
  owner_verified_at timestamptz,
  resolved_at timestamptz,
  resolved_by text not null default '',
  resolution_comments text not null default '',
  sla_hours integer not null default 24,
  next_sla_reminder_at timestamptz,
  sla_cycle_count integer not null default 0,
  owner_guest_city text not null default '',
  owner_guest_country text not null default '',
  owner_guests jsonb not null default '[]'::jsonb,
  photos jsonb not null default '[]'::jsonb,
  is_general boolean not null default false,
  created_at timestamptz not null default now()
);

-- Backfill columns for existing databases (all idempotent)
alter table public.incidents add column if not exists community_id text not null default 'kai' references public.communities(id);
alter table public.incidents add column if not exists guest_state text default '';
alter table public.incidents add column if not exists owner_resolution_at timestamptz;
alter table public.incidents add column if not exists owner_guest_names text not null default '';
alter table public.incidents add column if not exists owner_comments text not null default '';
alter table public.incidents add column if not exists owner_resolution text not null default '';
alter table public.incidents add column if not exists owner_email_opened_at timestamptz;
alter table public.incidents add column if not exists owner_viewed_at timestamptz;
alter table public.incidents add column if not exists owner_verified_at timestamptz;
alter table public.incidents add column if not exists resolved_at timestamptz;
alter table public.incidents add column if not exists resolved_by text not null default '';
alter table public.incidents add column if not exists resolution_comments text not null default '';
alter table public.incidents add column if not exists sla_hours integer not null default 24;
alter table public.incidents add column if not exists next_sla_reminder_at timestamptz;
alter table public.incidents add column if not exists sla_cycle_count integer not null default 0;
-- v37: guest city/country
alter table public.incidents add column if not exists owner_guest_city text not null default '';
alter table public.incidents add column if not exists owner_guest_country text not null default '';
-- v42: multi-guest jsonb
alter table public.incidents add column if not exists owner_guests jsonb not null default '[]'::jsonb;
-- v80: photo attachments (up to 3, base64-compressed) and general (non-unit) incident flag
alter table public.incidents add column if not exists photos jsonb not null default '[]'::jsonb;
alter table public.incidents add column if not exists is_general boolean not null default false;
-- Per-event SLA: which clock is currently active on this incident.
-- NULL = no clock (terminal). Values: 'step1_verify' (open, awaiting owner verify),
-- 'step2_resolve' (verified, awaiting owner resolution), 'admin_close' (resolution
-- added, awaiting admin close).
alter table public.incidents add column if not exists sla_event text;
update public.incidents set sla_event =
  case
    when status = 'resolved' then null
    when status = 'verified' and coalesce(owner_resolution,'') = '' then 'step2_resolve'
    when status = 'verified' and coalesce(owner_resolution,'') <> '' then 'admin_close'
    else 'step1_verify'
  end
where sla_event is null;

-- Status constraint (drop old, add updated)
alter table public.incidents drop constraint if exists incidents_status_check;
alter table public.incidents add constraint incidents_status_check check (status in ('open','verified','resolved')) not valid;

-- ─────────────────────────────────────────────────────────────────────────────
-- APP CONFIG
-- ─────────────────────────────────────────────────────────────────────────────

create table if not exists public.app_config (
  key text primary key,
  value text not null default '',
  updated_at timestamptz not null default now()
);

insert into public.app_config(key, value) values
  ('sla_hours', '24'),
  -- Per-event SLA policies. JSON shape:
  --   { "step1_verify": {"enabled":true,"hours":24,"maxReminders":3},
  --     "step2_resolve": {"enabled":true,"hours":24,"maxReminders":3},
  --     "admin_close":  {"enabled":true,"hours":48,"maxReminders":3} }
  -- enabled=false halts the SLA clock for that event entirely (no reminder
  -- is scheduled at the transition; existing rows with that event clear
  -- next_sla_reminder_at on the next cron pass). maxReminders caps how
  -- many escalation cycles the SLA cron will fire before clearing
  -- next_sla_reminder_at — prevents indefinite reminders.
  -- Per-community overrides (community_config table) may override only the
  -- owner-facing events: step1_verify and step2_resolve. admin_close is
  -- platform-wide and ignored from community_config.
  ('sla_policies', '{"step1_verify":{"enabled":true,"hours":24,"maxReminders":3},"step2_resolve":{"enabled":true,"hours":24,"maxReminders":3},"admin_close":{"enabled":true,"hours":48,"maxReminders":3}}'),
  ('escalation_cc_emails', ''),
  ('mission_title', 'Misión y normas de la comunidad'),
  ('mission_body', 'Crear una comunidad organizada, informada y proactiva que proteja el valor de nuestras propiedades y eleve la experiencia en Morros KAI.'),
  -- v27 bilingual mission content
  ('mission_title_es', 'Misión y normas de la comunidad'),
  ('mission_body_es', 'Crear una comunidad organizada, informada y proactiva que proteja el valor de nuestras propiedades y eleve la experiencia en Morros KAI.'),
  ('mission_title_en', 'Mission and community rules'),
  ('mission_body_en', 'Create an organized, informed, and proactive community that protects property value and improves the Morros KAI guest experience.'),
  -- v26 analytics
  ('analytics_enabled','false'),
  -- v43 role/permission defaults
  ('standard_menu_permissions','{"dashboard":true,"listings":true,"incidents":true,"notifications":true,"about":true,"my":true,"analytics":false}'),
  ('default_delegate_permissions','{"canApproveRegistrations":true,"canResolveIncidents":true,"canUpdateGlobalListings":false,"canDeleteGlobalListings":false,"canUpdateGlobalIncidents":false,"canDeleteGlobalIncidents":false}'),
  -- v73 admin-editable UI label overrides (JSON objects mapping i18n key → custom text)
  ('ui_labels_es', '{}'),
  ('ui_labels_en', '{}'),
  -- v74 admin-configurable nav order and default landing per role
  ('nav_config', '{"user":{"landing":"my","primary":["my","incidents","general","listings","dashboard"]},"delegate":{"landing":"my","primary":["my","incidents","general","listings","dashboard"]},"global":{"landing":"my","primary":["my","incidents","general","listings","dashboard"]}}')
on conflict (key) do nothing;

-- v27 bilingual mission/rules detailed content
insert into public.app_config(key, value) values ('mission_sections_es', '{"title": "Misión y normas de la comunidad", "subtitle": "Referencia para propietarios aprobados · Propietarios Airbnb KAI", "sectionLabel": "Nuestra misión", "heading": "Crear una comunidad organizada, informada y proactiva.", "body": "La aplicación ayuda a proteger el valor de nuestras propiedades, mejorar la coordinación entre propietarios y elevar la experiencia de los huéspedes en Morros KAI.", "cards": [{"icon": "🏡", "title": "Gestión centralizada", "text": "Organizar apartamentos, contactos, emails de notificación y enlaces importantes en un solo lugar."}, {"icon": "⚠️", "title": "Reportes transparentes", "text": "Documentar incidentes de manera rápida para que el propietario correcto reciba aviso y pueda tomar acción."}, {"icon": "🤝", "title": "Colaboración comunitaria", "text": "Compartir información útil entre propietarios aprobados para operar mejor y prevenir problemas repetidos."}, {"icon": "📊", "title": "Mejora continua", "text": "Usar datos y tendencias para elevar la calidad del servicio, la comunicación y la experiencia del huésped."}], "participationTitle": "📌 Reglas de participación", "participationRules": ["Reportar incidentes con información clara, objetiva y verificable.", "Incluir detalles útiles: apartamento, huésped, fecha, tipo de incidente y descripción.", "Mantener respeto y confidencialidad en los comentarios.", "No publicar contenido ofensivo, especulativo o no relacionado con la operación.", "Usar los reportes para prevenir, corregir y mejorar; no para conflictos personales."], "accessTitle": "🔐 Acceso y responsabilidad", "accessRules": ["El acceso requiere Google Sign-In.", "Cada apartamento solo puede pertenecer a una cuenta aprobada.", "Los nuevos registros quedan pendientes hasta revisión.", "Los propietarios aprobados pueden revisar solicitudes pendientes y aprobar o rechazar con motivo.", "Las notificaciones se envían al email de Google y al email del listing cuando son diferentes."]}') on conflict (key) do nothing;

-- v45 email notification routing config (per-type, per-role toggles)
insert into public.app_config(key, value) values (
  'email_notification_config',
  '{
    "incident_new":              {"enabled":true,  "reporter":true, "owner":true,  "operator":true,  "globalAdmin":true,  "delegateAdmin":true },
    "incident_sla_notification": {"enabled":true,  "reporter":true, "owner":true,  "operator":true,  "globalAdmin":false, "delegateAdmin":false},
    "incident_sla_reminder":     {"enabled":true,  "reporter":true, "owner":true,  "operator":true,  "globalAdmin":false, "delegateAdmin":false},
    "incident_sla":              {"enabled":true,  "reporter":true, "owner":true,  "operator":true,  "globalAdmin":true,  "delegateAdmin":false},
    "incident_verified":           {"enabled":true,  "reporter":true, "owner":true,  "operator":true,  "globalAdmin":true,  "delegateAdmin":true },
    "incident_resolution_added":   {"enabled":true,  "reporter":true, "owner":true,  "operator":true,  "globalAdmin":true,  "delegateAdmin":true },
    "incident_resolved":           {"enabled":true,  "reporter":true, "owner":true,  "operator":true,  "globalAdmin":true,  "delegateAdmin":true },
    "registration_submitted":    {"enabled":true,  "owner":true,  "operator":false, "globalAdmin":false, "delegateAdmin":false},
    "registration_approved":     {"enabled":true,  "owner":true,  "operator":false, "globalAdmin":true,  "delegateAdmin":true },
    "registration_declined":     {"enabled":true,  "owner":true,  "operator":false, "globalAdmin":true,  "delegateAdmin":true },
    "registration_status_admin": {"enabled":true,  "owner":false, "operator":false, "globalAdmin":true,  "delegateAdmin":true },
    "registration_reviewer":     {"enabled":true,  "owner":true,  "operator":false, "globalAdmin":true,  "delegateAdmin":true },
    "listing_created":           {"enabled":true,  "owner":true,  "operator":false, "globalAdmin":false, "delegateAdmin":false},
    "listing_updated":           {"enabled":true,  "owner":true,  "operator":false, "globalAdmin":false, "delegateAdmin":false},
    "listing_deleted":           {"enabled":true,  "owner":true,  "operator":false, "globalAdmin":false, "delegateAdmin":false}
  }'
) on conflict (key) do nothing;

-- ─────────────────────────────────────────────────────────────────────────────
-- APP USERS
-- ─────────────────────────────────────────────────────────────────────────────

create table if not exists public.app_users (
  uid text primary key,
  email text not null unique,
  name text not null default '',
  role text not null default 'user' check (role in ('user','delegate_admin','global_admin')),
  permissions jsonb not null default '{}'::jsonb,
  language_preference text not null default 'es-CO' check (language_preference in ('es-CO','en')),
  whatsapp text not null default '',
  country text not null default 'Colombia',
  notification_email text not null default '',
  updated_at timestamptz not null default now()
);

-- Backfill columns for existing databases
alter table public.app_users add column if not exists permissions jsonb not null default '{}'::jsonb;
alter table public.app_users add column if not exists language_preference text not null default 'es-CO';
alter table public.app_users add column if not exists whatsapp text not null default '';
alter table public.app_users add column if not exists country text not null default 'Colombia';
alter table public.app_users add column if not exists notification_email text not null default '';

-- ─────────────────────────────────────────────────────────────────────────────
-- NOTIFICATIONS
-- ─────────────────────────────────────────────────────────────────────────────

create table if not exists public.notifications (
  id text primary key,
  community_id text not null default 'kai' references public.communities(id),
  owner_uid text not null,
  listing_id text references public.listings(id) on delete cascade,
  incident_id text references public.incidents(id) on delete cascade,
  title text not null,
  message text not null default '',
  is_read boolean not null default false,
  email_sent boolean not null default false,
  email_error text not null default '',
  kind text not null default 'incident',
  registration_id text,
  created_at timestamptz not null default now()
);

alter table public.notifications add column if not exists community_id text not null default 'kai' references public.communities(id);
alter table public.notifications add column if not exists kind text not null default 'incident';
alter table public.notifications add column if not exists registration_id text;
alter table public.notifications drop constraint if exists notifications_registration_id_fkey;
alter table public.notifications alter column listing_id drop not null;
alter table public.notifications alter column incident_id drop not null;

-- ─────────────────────────────────────────────────────────────────────────────
-- LISTING AUDIT EVENTS (legacy per-listing audit trail)
-- ─────────────────────────────────────────────────────────────────────────────

create table if not exists public.listing_audit_events (
  id text primary key,
  listing_id text,
  registration_id text,
  actor_uid text not null default '',
  actor_name text not null default '',
  action text not null,
  reason text not null default '',
  before_data jsonb,
  after_data jsonb,
  created_at timestamptz not null default now()
);

-- ─────────────────────────────────────────────────────────────────────────────
-- AUDIT LOGS (v27 unified audit log for all mutable entities)
-- ─────────────────────────────────────────────────────────────────────────────

create table if not exists public.audit_logs (
  id text primary key,
  community_id text not null default 'kai' references public.communities(id),
  entity text not null,
  entity_id text not null default '',
  action text not null,
  actor_uid text not null default '',
  actor_email text not null default '',
  actor_name text not null default '',
  reason text not null default '',
  before_data jsonb,
  after_data jsonb,
  created_at timestamptz not null default now()
);

alter table public.audit_logs add column if not exists community_id text not null default 'kai' references public.communities(id);

-- ─────────────────────────────────────────────────────────────────────────────
-- EMAIL TEMPLATES
-- v80: community_id added as sentinel-value column (not FK; '__global__' = applies to all communities).
--      PK is now (community_id, key, language).
-- ─────────────────────────────────────────────────────────────────────────────

create table if not exists public.email_templates (
  community_id text not null default '__global__',
  key text not null,
  label text not null default '',
  subject text not null default '',
  text text not null default '',
  html text not null default '',
  updated_at timestamptz not null default now(),
  updated_by_email text not null default '',
  language text not null default 'es-CO' check (language in ('es-CO','en')),
  primary key (community_id, key, language)
);

-- Backfill community_id column and migrate PK for existing databases
alter table public.email_templates add column if not exists community_id text not null default '__global__';
alter table public.email_templates add column if not exists language text not null default 'es-CO';
-- Drop old PKs and recreate with community_id included
alter table public.email_templates drop constraint if exists email_templates_pkey;
alter table public.email_templates add constraint email_templates_pkey primary key (community_id, key, language);

-- Default Spanish template for incident_verified event
insert into public.email_templates(community_id, key, language, label, subject, text, html)
values (
  '__global__',
  'incident_verified',
  'es-CO',
  'Incidente verificado',
  'Incidente verificado - Apto {{apt}} Torre KAI',
  'Hola,\n\nEl propietario verificó el incidente.\n\nApartamento: {{apt}} - Torre KAI\nPropietario: {{owner}}\nOperador: {{operator}}\nHuésped(es): {{ownerGuestNames}}\nComentarios del propietario: {{ownerComments}}\n\nVer incidente: {{incidentLink}}\n',
  '<div style="font-family:Arial,sans-serif;line-height:1.5;color:#17313a"><h2 style="color:#2F4F3A">Incidente verificado</h2><p>El propietario verificó el incidente y completó la información requerida.</p><p><strong>Apartamento:</strong> {{apt}} · Torre KAI<br/><strong>Propietario:</strong> {{owner}}<br/><strong>Operador:</strong> {{operator}}<br/><strong>Huésped(es):</strong> {{ownerGuestNames}}</p><p><strong>Comentarios del propietario:</strong></p><p style="background:#f6f1e7;border-left:4px solid #d9b45a;padding:12px">{{ownerComments}}</p><p style="margin:18px 0"><a href="{{incidentLink}}" style="background:#2F4F3A;color:#fff;text-decoration:none;padding:10px 16px;border-radius:10px;display:inline-block;font-weight:700">Ver incidente</a></p></div>'
)
on conflict (community_id, key, language) do nothing;

-- ─────────────────────────────────────────────────────────────────────────────
-- EMAIL DELIVERY LOGS (v34)
-- ─────────────────────────────────────────────────────────────────────────────

create table if not exists public.email_delivery_logs (
  id text primary key,
  community_id text not null default 'kai' references public.communities(id),
  event_type text not null default '',
  recipients text[] not null default '{}',
  subject text not null default '',
  status text not null default '',
  error_message text not null default '',
  related_entity text not null default '',
  related_id text not null default '',
  created_at timestamptz not null default now()
);

alter table public.email_delivery_logs add column if not exists community_id text not null default 'kai' references public.communities(id);

-- Phase 4n: open / click tracking via Resend webhook. resend_id is the message
-- id returned by `resend.emails.send`; the webhook receiver matches on it and
-- stamps the corresponding event column. open_count / click_count tally repeat
-- events (Resend fires `email.opened` each time the pixel loads).
alter table public.email_delivery_logs add column if not exists resend_id text;
alter table public.email_delivery_logs add column if not exists delivered_at timestamptz;
alter table public.email_delivery_logs add column if not exists opened_at timestamptz;
alter table public.email_delivery_logs add column if not exists clicked_at timestamptz;
alter table public.email_delivery_logs add column if not exists bounced_at timestamptz;
alter table public.email_delivery_logs add column if not exists complained_at timestamptz;
alter table public.email_delivery_logs add column if not exists open_count int not null default 0;
alter table public.email_delivery_logs add column if not exists click_count int not null default 0;
alter table public.email_delivery_logs add column if not exists customer_id text;
-- Phase 4n.27: capture the SMTP Message-ID of outbound mail so the inbound
-- webhook can match `In-Reply-To` headers back to the originating outbound
-- row (and thus the customer + optional thread). thread_id is stamped when
-- the outbound email is itself a thread reply.
alter table public.email_delivery_logs add column if not exists outbound_message_id text;
alter table public.email_delivery_logs add column if not exists thread_id text;
create index if not exists idx_email_delivery_logs_resend_id on public.email_delivery_logs(resend_id) where resend_id is not null;
create index if not exists idx_email_delivery_logs_customer_event on public.email_delivery_logs(customer_id, event_type, created_at desc) where customer_id is not null;
create index if not exists idx_email_delivery_logs_msgid on public.email_delivery_logs(outbound_message_id) where outbound_message_id is not null;

-- ─────────────────────────────────────────────────────────────────────────────
-- INDEXES
-- ─────────────────────────────────────────────────────────────────────────────

-- Listings: enforce one active record per apartment, now scoped per community (v80)
drop index if exists public.idx_listings_unique_active_kai_apt;
drop index if exists public.idx_listings_unique_kai_apt;
drop index if exists public.unique_apartment;
drop index if exists public.unique_apartment_active;
create unique index if not exists idx_listings_unique_active_community_apt
  on public.listings(community_id, apt)
  where status in ('pending','approved');

create index if not exists idx_listings_community_id on public.listings(community_id);
create index if not exists idx_listings_owner_uid on public.listings(owner_uid);
create index if not exists idx_listings_status_created on public.listings(status, created_at desc);
create index if not exists idx_listings_registration_id on public.listings(registration_id);

create index if not exists idx_incidents_community_id on public.incidents(community_id);
create index if not exists idx_incidents_reporter_uid on public.incidents(reporter_uid);
create index if not exists idx_incidents_apt_id on public.incidents(apt_id);

-- v73: SLA index now includes 'verified' incidents (SLA fires until owner adds resolution).
-- Drop old partial index that excluded 'verified', recreate covering all non-resolved.
drop index if exists public.idx_incidents_sla_due;
create index if not exists idx_incidents_sla_due
  on public.incidents(next_sla_reminder_at)
  where status != 'resolved';

create index if not exists idx_incidents_created_at on public.incidents(created_at desc);
-- v26 analytics / dashboard indexes
create index if not exists idx_incidents_created_status on public.incidents(created_at desc, status);
create index if not exists idx_incidents_owner_verified_at on public.incidents(owner_verified_at) where owner_verified_at is not null;
create index if not exists idx_incidents_type_category on public.incidents(type, category);
-- v73: fast lookup of incidents pending owner resolution
create index if not exists idx_incidents_pending_resolution
  on public.incidents(owner_resolution_at)
  where status = 'verified' and owner_resolution_at is null;

create index if not exists idx_notifications_community_id on public.notifications(community_id);
create index if not exists idx_notifications_owner_uid on public.notifications(owner_uid);
create index if not exists idx_notifications_read on public.notifications(owner_uid, is_read);
create index if not exists idx_notifications_created_at on public.notifications(created_at desc);
create index if not exists idx_notifications_registration_id on public.notifications(registration_id);

create index if not exists idx_listing_audit_registration_id on public.listing_audit_events(registration_id);
create index if not exists idx_listing_audit_listing_id on public.listing_audit_events(listing_id);
create index if not exists idx_listing_audit_created_at on public.listing_audit_events(created_at desc);

create index if not exists idx_audit_logs_entity on public.audit_logs(entity, entity_id, created_at desc);
create index if not exists idx_audit_logs_actor on public.audit_logs(actor_email, created_at desc);

create index if not exists idx_email_delivery_logs_created_at on public.email_delivery_logs(created_at desc);
create index if not exists idx_email_delivery_logs_status on public.email_delivery_logs(status);

-- v80: community membership indexes
create index if not exists idx_community_memberships_user on public.community_memberships(user_uid);
create index if not exists idx_community_memberships_community on public.community_memberships(community_id);

-- ─────────────────────────────────────────────────────────────────────────────
-- UNIT INVENTORY (module: unit-inventory)
-- ─────────────────────────────────────────────────────────────────────────────
-- What belongs in a unit, described in English and Spanish and grouped by
-- area. baseline_count is what the owner says should be there;
-- current_count is what was last counted, by the owner or by the cleaning
-- service through the unit's share link. Counting never changes the
-- baseline — only the owner's re-baseline does. See
-- docs/modules/unit-inventory/README.md.
create table if not exists public.unit_inventory_items (
  id text primary key,
  listing_id text not null references public.listings(id) on delete cascade,
  community_id text not null default 'kai',
  area_en text not null default '',
  area_es text not null default '',
  name_en text not null default '',
  name_es text not null default '',
  note_en text not null default '',
  note_es text not null default '',
  baseline_count integer not null default 0 check (baseline_count >= 0),
  baseline_set_at timestamptz not null default now(),
  current_count integer not null default 0 check (current_count >= 0),
  current_note text not null default '',
  count_updated_at timestamptz,
  count_updated_by text not null default '',
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
-- The cleaning service's confirmation, during a visit, that an item it
-- must count (count_required) was checked: counted and looked at for
-- damage. checked_status is 'ok' (all there, no open damage) or 'issue'.
-- A count can't be completed through the share link until every such
-- item was confirmed since the visit began.
alter table public.unit_inventory_items add column if not exists checked_at timestamptz;
alter table public.unit_inventory_items add column if not exists checked_by text not null default '';
alter table public.unit_inventory_items add column if not exists checked_status text not null default '';
-- Whether the item must be counted at every checkout. Off by default: the
-- list is the owner's record of everything in the unit, and the owner
-- flags the items the cleaning service has to count each time.
alter table public.unit_inventory_items add column if not exists count_required boolean not null default false;
-- How many photos the owner has attached (kept in step with
-- unit_inventory_item_photos, below).
alter table public.unit_inventory_items add column if not exists photo_count integer not null default 0;
-- The count note in the other language, translated when it was saved
-- (empty when translation is off or failed), and the language the note
-- was written in ('es' / 'en'). Shown read-only under the note.
alter table public.unit_inventory_items add column if not exists current_note_lang text not null default '';
alter table public.unit_inventory_items add column if not exists current_note_translation text not null default '';
create index if not exists idx_unit_inventory_items_listing
  on public.unit_inventory_items(listing_id, sort_order);

-- Photos the owner attaches to an item: what it looks like, for their
-- own record and so the cleaning service can recognise it. JPEG data
-- URLs, like incident photos, in their own table so item lists stay
-- small — an item's photos are read only when someone opens them.
create table if not exists public.unit_inventory_item_photos (
  id text primary key,
  listing_id text not null references public.listings(id) on delete cascade,
  community_id text not null default 'kai',
  item_id text not null,
  data text not null,
  created_by text not null default '',
  created_at timestamptz not null default now()
);
create index if not exists idx_unit_inventory_item_photos_item
  on public.unit_inventory_item_photos(item_id, created_at);

-- Append-only history of every change to a count, a note or a baseline.
-- item_id deliberately has no foreign key, and the item's names are copied
-- onto each row, so the history of a deleted item stays readable.
create table if not exists public.unit_inventory_events (
  id text primary key,
  listing_id text not null references public.listings(id) on delete cascade,
  community_id text not null default 'kai',
  item_id text not null,
  item_name_en text not null default '',
  item_name_es text not null default '',
  event_type text not null check (event_type in ('created','edited','count','rebaseline','deleted')),
  count_before integer,
  count_after integer,
  baseline_before integer,
  baseline_after integer,
  note_before text not null default '',
  note_after text not null default '',
  -- For 'edited' events: the descriptive fields that changed, as
  -- { "nameEn": { "before": "…", "after": "…" }, … }.
  changes jsonb not null default '{}'::jsonb,
  actor_type text not null check (actor_type in ('owner','cleaner')),
  actor_name text not null default '',
  actor_uid text not null default '',
  created_at timestamptz not null default now()
);
alter table public.unit_inventory_events add column if not exists changes jsonb not null default '{}'::jsonb;
create index if not exists idx_unit_inventory_events_listing
  on public.unit_inventory_events(listing_id, created_at desc);
create index if not exists idx_unit_inventory_events_item
  on public.unit_inventory_events(item_id, created_at desc);

-- Completed counts: one row each time the owner or the cleaning service
-- marks a pass through the unit as complete, with how the unit stood
-- against its baseline at that moment. This is what records a count that
-- found nothing changed — unit_inventory_events only has rows for changes.
create table if not exists public.unit_inventory_checks (
  id text primary key,
  listing_id text not null references public.listings(id) on delete cascade,
  community_id text not null default 'kai',
  actor_type text not null check (actor_type in ('owner','cleaner')),
  actor_name text not null default '',
  actor_uid text not null default '',
  items_total integer not null default 0,
  items_missing integer not null default 0,
  items_extra integer not null default 0,
  created_at timestamptz not null default now()
);
-- How many items were flagged to count at every checkout when this count
-- was completed (0 = none flagged; the pass covered the whole list).
alter table public.unit_inventory_checks add column if not exists items_required integer not null default 0;
-- What a completed count found, kept as it stood: the items that were off
-- their baseline or carried a note ([{ itemId, nameEn, nameEs, areaEn,
-- areaEs, baseline, count, note, required }]), and how many damage
-- reports came with it. This is the unit's dated report for a checkout.
alter table public.unit_inventory_checks add column if not exists results jsonb not null default '[]'::jsonb;
-- The cleaning service's comments at this count: one general comment
-- on the apartment (areas_note), or per area: [{ areaEn, areaEs,
-- status: 'ok' | 'issue', note }] (area_notes).
alter table public.unit_inventory_checks add column if not exists areas_note text not null default '';
alter table public.unit_inventory_checks add column if not exists area_notes jsonb not null default '[]'::jsonb;
alter table public.unit_inventory_checks add column if not exists damages_count integer not null default 0;
-- How many proof photos the cleaning service attached to this count.
alter table public.unit_inventory_checks add column if not exists photos_count integer not null default 0;
-- How many checkout videos came with this count.
alter table public.unit_inventory_checks add column if not exists videos_count integer not null default 0;
-- The working checks answered at this count, as they stood
-- ([{ id, labelEn, labelEs, status: ok|fail, note, by }]), and how many
-- did not work.
alter table public.unit_inventory_checks add column if not exists function_results jsonb not null default '[]'::jsonb;
alter table public.unit_inventory_checks add column if not exists functions_failed integer not null default 0;
create index if not exists idx_unit_inventory_checks_listing
  on public.unit_inventory_checks(listing_id, created_at desc);

-- Item photos the cleaning service takes at a checkout (optional; useful
-- above all for an item that is missing or damaged). check_id is empty
-- while the visit is under way and set when its count is completed. JPEG
-- data URLs; kept only for the unit's most recent completed counts (the
-- server prunes older ones).
create table if not exists public.unit_inventory_count_photos (
  id text primary key,
  listing_id text not null references public.listings(id) on delete cascade,
  community_id text not null default 'kai',
  item_id text not null,
  check_id text,
  data text not null,
  taken_by text not null default '',
  created_at timestamptz not null default now()
);
create index if not exists idx_unit_inventory_count_photos_visit
  on public.unit_inventory_count_photos(listing_id, check_id, created_at);
create index if not exists idx_unit_inventory_count_photos_item
  on public.unit_inventory_count_photos(item_id, created_at);

-- The checkout video: after cleaning, the cleaning service records a
-- short walk through the apartment; a count can't be completed through
-- the share link without one. The file lives in Supabase Storage (bucket
-- inventory-videos, below) at `path`; this row records it. status is
-- 'uploading' until the server has seen the file arrive, then 'ready'.
-- check_id is set when the visit's count is completed. Kept for the
-- unit's latest 10 completed counts (the server prunes older ones).
create table if not exists public.unit_inventory_videos (
  id text primary key,
  listing_id text not null references public.listings(id) on delete cascade,
  community_id text not null default 'kai',
  check_id text,
  path text not null,
  content_type text not null default '',
  size_bytes bigint not null default 0,
  duration_seconds integer not null default 0,
  status text not null default 'uploading' check (status in ('uploading','ready')),
  taken_by text not null default '',
  created_at timestamptz not null default now()
);
-- Marked by the owner as evidence for an Airbnb damage claim: never
-- deleted by storage recycling until released.
alter table public.unit_inventory_videos add column if not exists keep boolean not null default false;
alter table public.unit_inventory_videos add column if not exists kept_by text not null default '';
alter table public.unit_inventory_videos add column if not exists kept_at timestamptz;
create index if not exists idx_unit_inventory_videos_visit
  on public.unit_inventory_videos(listing_id, check_id, created_at);

-- The private storage bucket the videos go in: 50 MB per file, video types
-- only. Only the server (service role) and signed links reach it.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('inventory-videos', 'inventory-videos', false, 52428800, array['video/mp4','video/webm','video/quicktime'])
on conflict (id) do nothing;

-- Working checks: the owner's list of things the cleaning service tests
-- at every visit ("Estufa: los 4 puestos prenden", "Aire se apaga al
-- abrir la puerta corrediza"…), in both languages, each optionally tied
-- to an inventory item. `how_*` says how to test it. Ordered by position.
create table if not exists public.unit_inventory_function_checks (
  id text primary key,
  listing_id text not null references public.listings(id) on delete cascade,
  community_id text not null default 'kai',
  label_en text not null default '',
  label_es text not null default '',
  how_en text not null default '',
  how_es text not null default '',
  item_id text,
  position integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_unit_inventory_function_checks_listing
  on public.unit_inventory_function_checks(listing_id, position);
-- Whether the thing tested runs on batteries (a remote, the door lock):
-- the cleaning service can then answer "worked after changing the
-- batteries", so the owner knows to buy more.
alter table public.unit_inventory_function_checks add column if not exists uses_batteries boolean not null default false;

-- The answers of the visit under way: works ('ok') or not ('fail'),
-- with an optional note. A count can't be completed through the share
-- link until every working check has an answer from the visit (the 12
-- hours before); completing copies them into the count's record
-- (unit_inventory_checks.function_results) and clears them. A later
-- answer replaces an earlier one.
create table if not exists public.unit_inventory_function_results (
  id text primary key,
  listing_id text not null references public.listings(id) on delete cascade,
  community_id text not null default 'kai',
  function_check_id text not null,
  status text not null check (status in ('ok','fail')),
  note text not null default '',
  answered_by text not null default '',
  created_at timestamptz not null default now()
);
create index if not exists idx_unit_inventory_function_results_visit
  on public.unit_inventory_function_results(listing_id, created_at);
-- The batteries were changed to make it work (or to try to).
alter table public.unit_inventory_function_results add column if not exists batteries boolean not null default false;

-- Damage reported by the cleaning service: what, where (an area, a
-- free-text spot, and the item if it concerns one — its names copied so
-- the report survives the item) and photos, stored as JPEG data URLs
-- like incident photos. check_id is the completed count of the visit it
-- was reported in, once there is one. Reports are closed by the owner,
-- never deleted.
create table if not exists public.unit_inventory_damages (
  id text primary key,
  listing_id text not null references public.listings(id) on delete cascade,
  community_id text not null default 'kai',
  check_id text,
  item_id text,
  item_name_en text not null default '',
  item_name_es text not null default '',
  area_en text not null default '',
  area_es text not null default '',
  location text not null default '',
  description text not null default '',
  photos jsonb not null default '[]'::jsonb,
  photo_count integer not null default 0,
  reported_by text not null default '',
  actor_type text not null default 'cleaner' check (actor_type in ('owner','cleaner')),
  status text not null default 'open' check (status in ('open','resolved')),
  created_at timestamptz not null default now(),
  resolved_at timestamptz,
  resolved_by text not null default ''
);
create index if not exists idx_unit_inventory_damages_listing
  on public.unit_inventory_damages(listing_id, status, created_at desc);
create index if not exists idx_unit_inventory_damages_check
  on public.unit_inventory_damages(check_id);
-- How the owner closed a report ('repaired', 'replaced', 'other' or '')
-- and what they answered; the cleaning service sees both for a week.
alter table public.unit_inventory_damages add column if not exists resolution text not null default '';
alter table public.unit_inventory_damages add column if not exists owner_reply text not null default '';

-- Items the cleaning service proposed through the share link. A proposal
-- is not part of the inventory: the owner approves it (it becomes a row
-- in unit_inventory_items, recorded in item_id, with `count` as its
-- baseline) or rejects it. Decided rows are kept as the record of what
-- was asked and what the owner answered.
create table if not exists public.unit_inventory_proposals (
  id text primary key,
  listing_id text not null references public.listings(id) on delete cascade,
  community_id text not null default 'kai',
  area_en text not null default '',
  area_es text not null default '',
  name_en text not null default '',
  name_es text not null default '',
  note text not null default '',
  count integer not null default 1 check (count >= 0),
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  proposed_by text not null default '',
  created_at timestamptz not null default now(),
  decided_at timestamptz,
  decided_by text not null default '',
  item_id text
);
create index if not exists idx_unit_inventory_proposals_listing
  on public.unit_inventory_proposals(listing_id, status, created_at);

-- The cleaning service's no-login link, one per unit. The token is the
-- only credential, so it lives here rather than on listings, whose rows
-- are returned to every signed-in user.
create table if not exists public.unit_inventory_links (
  listing_id text primary key references public.listings(id) on delete cascade,
  community_id text not null default 'kai',
  token text not null unique,
  enabled boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
-- When the general link was last opened, and the name the person had
-- typed on that phone (blank until they type one), so the owner sees
-- when the checklist was last opened.
alter table public.unit_inventory_links add column if not exists last_opened_at timestamptz;
alter table public.unit_inventory_links add column if not exists last_opened_name text not null default '';

-- One link per person of the cleaning service: the owner adds each person
-- and sends them their own link, so whatever is done through it carries
-- their name. A person is switched off, not deleted, so their name stays
-- on what they did. The unit's general link above keeps working beside
-- these (the person then types a name).
create table if not exists public.unit_inventory_people (
  id text primary key,
  listing_id text not null references public.listings(id) on delete cascade,
  community_id text not null default 'kai',
  name text not null default '',
  phone text not null default '',
  token text not null unique,
  enabled boolean not null default true,
  last_seen_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_unit_inventory_people_listing
  on public.unit_inventory_people(listing_id, created_at);

-- Per-unit inventory settings. area_mode: how the cleaning service
-- confirms the areas — 'each' (by area: each "todo bien" or "hay un
-- problema" with a comment) or 'all' (general: all at once, with one
-- comment on the apartment).
create table if not exists public.unit_inventory_settings (
  listing_id text primary key references public.listings(id) on delete cascade,
  community_id text not null default 'kai',
  area_mode text not null default 'each',
  updated_at timestamptz not null default now()
);

-- A person of a cleaning service across every owner and unit, known by
-- their WhatsApp number (digits with the country code, e.g.
-- 573001234567). Each owner still adds them to their own units
-- (unit_inventory_people, linked here by cleaner_id); the same number
-- added by another owner is the same cleaner. When they register from
-- one of their links (registered_at), their phone gets `token`: a private
-- page listing all their units, which no owner ever sees.
create table if not exists public.unit_inventory_cleaners (
  id text primary key,
  phone text not null unique,
  name text not null default '',
  token text not null unique,
  registered_at timestamptz,
  last_seen_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
-- Confirmed by the cleaner when registering, and theirs to change later.
alter table public.unit_inventory_cleaners add column if not exists email text not null default '';
alter table public.unit_inventory_people add column if not exists cleaner_id text references public.unit_inventory_cleaners(id) on delete set null;
-- When the owner last tapped "send by WhatsApp" for this person.
alter table public.unit_inventory_people add column if not exists invited_at timestamptz;
-- When the server last reminded the owner that this person hasn't
-- registered yet (every few days until they do).
alter table public.unit_inventory_people add column if not exists owner_reminded_at timestamptz;
-- The language the owner picked for this person: 'es' (the default) or
-- 'en'. Their WhatsApp invitation, reminders and link messages are
-- written in it, and their inventory page opens in it.
alter table public.unit_inventory_people add column if not exists lang text not null default 'es';
create index if not exists idx_unit_inventory_people_cleaner
  on public.unit_inventory_people(cleaner_id);

-- The owner's notes for the next visit ("Cambié las pilas del control
-- Niños, verifica"), optionally about one item. Written in the owner's
-- language (text_lang) and translated into the other (text_translation)
-- when translation is on. 'open' until the cleaning service answers it —
-- 'done', or 'blocked' (couldn't be done; done_note says why) — which
-- they must do for every open note before finishing a count; the owner
-- then archives it.
create table if not exists public.unit_inventory_tasks (
  id text primary key,
  listing_id text not null references public.listings(id) on delete cascade,
  community_id text not null default 'kai',
  text text not null default '',
  text_lang text not null default '',
  text_translation text not null default '',
  item_id text,
  status text not null default 'open' check (status in ('open','done','blocked','archived')),
  created_by text not null default '',
  created_at timestamptz not null default now(),
  done_by text not null default '',
  done_at timestamptz,
  done_note text not null default ''
);
create index if not exists idx_unit_inventory_tasks_listing
  on public.unit_inventory_tasks(listing_id, status, created_at);
-- 'blocked' came later: widen the check on a table made before it.
alter table public.unit_inventory_tasks drop constraint if exists unit_inventory_tasks_status_check;
alter table public.unit_inventory_tasks add constraint unit_inventory_tasks_status_check
  check (status in ('open','done','blocked','archived'));

-- Which areas the cleaning service must confirm at every visit ("✓ Todo
-- bien en esta área" / "Área revisada"). Every area must be, by default:
-- a row with confirm_required = false lets one off. Areas are named by
-- their two names, as on the items.
create table if not exists public.unit_inventory_area_rules (
  listing_id text not null references public.listings(id) on delete cascade,
  community_id text not null default 'kai',
  area_en text not null default '',
  area_es text not null default '',
  confirm_required boolean not null default true,
  updated_at timestamptz not null default now(),
  primary key (listing_id, area_en, area_es)
);

-- Each person does their own visit: what they type and confirm stays
-- theirs until they complete the count (then their counts become the
-- unit's and the visit a report everyone sees). Who: 'p:' + their
-- personal link's person id, or 'n:' + the name typed on the unit's
-- general link. count / note null: not changed by them.
create table if not exists public.unit_inventory_visit_items (
  listing_id text not null references public.listings(id) on delete cascade,
  visitor text not null,
  item_id text not null,
  count integer,
  note text,
  checked_at timestamptz,
  checked_by text not null default '',
  checked_status text not null default '',
  updated_at timestamptz not null default now(),
  primary key (listing_id, visitor, item_id)
);
-- Their working-check answers, photos, video and damage reports of the
-- visit carry the same `visitor`.
alter table public.unit_inventory_function_results add column if not exists visitor text not null default '';
alter table public.unit_inventory_count_photos add column if not exists visitor text not null default '';
alter table public.unit_inventory_videos add column if not exists visitor text not null default '';
alter table public.unit_inventory_damages add column if not exists visitor text not null default '';
-- Each person answers every one of the owner's notes; the note shows the
-- owner the latest answer.
create table if not exists public.unit_inventory_task_answers (
  task_id text not null references public.unit_inventory_tasks(id) on delete cascade,
  listing_id text not null references public.listings(id) on delete cascade,
  visitor text not null,
  status text not null check (status in ('done','blocked')),
  answered_by text not null default '',
  note text not null default '',
  answered_at timestamptz not null default now(),
  primary key (task_id, visitor)
);
create index if not exists idx_unit_inventory_task_answers_listing
  on public.unit_inventory_task_answers(listing_id, visitor);

-- ─────────────────────────────────────────────────────────────────────────────
-- ROW LEVEL SECURITY — disabled (server uses service role key)
-- ─────────────────────────────────────────────────────────────────────────────

alter table public.listings disable row level security;
alter table public.incidents disable row level security;
alter table public.notifications disable row level security;
alter table public.listing_audit_events disable row level security;
alter table public.app_config disable row level security;
alter table public.app_users disable row level security;
alter table public.audit_logs disable row level security;
alter table public.email_templates disable row level security;
alter table public.email_delivery_logs disable row level security;
alter table public.communities disable row level security;
alter table public.community_memberships disable row level security;
alter table public.community_config disable row level security;
alter table public.unit_inventory_items disable row level security;
alter table public.unit_inventory_events disable row level security;
alter table public.unit_inventory_links disable row level security;
alter table public.unit_inventory_checks disable row level security;
alter table public.unit_inventory_proposals disable row level security;
alter table public.unit_inventory_damages disable row level security;
alter table public.unit_inventory_item_photos disable row level security;
alter table public.unit_inventory_count_photos disable row level security;
alter table public.unit_inventory_videos disable row level security;
alter table public.unit_inventory_function_checks disable row level security;
alter table public.unit_inventory_function_results disable row level security;
alter table public.unit_inventory_people disable row level security;
alter table public.unit_inventory_cleaners disable row level security;
alter table public.unit_inventory_settings disable row level security;
alter table public.unit_inventory_tasks disable row level security;
alter table public.unit_inventory_area_rules disable row level security;
alter table public.unit_inventory_visit_items disable row level security;
alter table public.unit_inventory_task_answers disable row level security;


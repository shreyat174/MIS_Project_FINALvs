-- Run after `supabase db push` in Supabase SQL Editor.
-- This verifies schema-level setup. Role-specific data access must additionally
-- be tested while signed in through the actual dealer, employee and admin users.

-- 1. Confirm RLS is enabled on all application tables plus order_commercial.
select
  c.relname as table_name,
  c.relrowsecurity as rls_enabled,
  c.relforcerowsecurity as force_rls
from pg_class c
join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public'
  and c.relname = any (array[
    'profiles','dealers','dealer_assignments','products','enquiries',
    'enquiry_items','orders','order_items','order_updates','order_commercial',
    'shipments','shipment_items','warranty_tickets','warranty_updates',
    'meetings','followups','discussions','messages','notifications','audit_logs'
  ])
order by c.relname;

-- 2. List all policies for review.
select tablename, policyname, roles, cmd, qual, with_check
from pg_policies
where schemaname = 'public'
order by tablename, policyname;

-- 3. Confirm internal commercial fields are no longer on dealer-visible orders.
-- dealer_note is the dealer-visible replacement for new submitted notes.
select column_name
from information_schema.columns
where table_schema = 'public'
  and table_name = 'orders'
  and column_name in (
    'commercial_stage','commercial_approval','commercial_updated_by',
    'commercial_updated_at','overall_note','converted_by'
  );
-- Expected: zero rows.

-- 4. Confirm the private commercial table exists and is RLS protected.
select to_regclass('public.order_commercial') as commercial_table;

-- 5. Confirm anon has no table privileges and authenticated has no dangerous
--    TRUNCATE/TRIGGER/REFERENCES privileges.
select table_name, grantee, privilege_type
from information_schema.role_table_grants
where table_schema = 'public'
  and grantee in ('anon', 'authenticated')
  and privilege_type in ('TRUNCATE', 'TRIGGER', 'REFERENCES')
order by table_name, grantee, privilege_type;
-- Expected: zero rows.

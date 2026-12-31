-- Lets Super Admin fully remove a test hotel's account and profile. Nothing saved changes.
grant delete on public.ayaale_hotel_accounts to service_role;
grant delete on public.ayaale_hotel_profiles to service_role;

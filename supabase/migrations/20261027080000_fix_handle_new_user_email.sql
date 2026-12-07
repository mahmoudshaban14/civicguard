-- Fix: handle_new_user was not storing email in profiles during sign-up.
-- We now explicitly set email = new.email inside handle_new_user.

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  user_full_name text;
  nid            text;
  digits         text;
  phone          text;
begin
  user_full_name := coalesce(
    new.raw_user_meta_data->>'full_name',
    new.raw_user_meta_data->>'display_name',
    new.raw_user_meta_data->>'name',
    ''
  );

  nid := nullif(regexp_replace(
    translate(coalesce(new.raw_user_meta_data->>'national_id', ''), '0123456789\u0660\u0661\u0662\u0663\u0664\u0665\u0666\u0667\u0668\u0669', '0123456789'),
    '[^0-9]', '', 'g'), '');
  if nid is not null and nid !~ '^[0-9]{14}$' then
    raise exception 'invalid national_id format';
  end if;

  digits := regexp_replace(
    translate(
      coalesce(
        new.raw_user_meta_data->>'phone_number',
        new.raw_user_meta_data->>'phone',
        ''
      ),
      '\u0660\u0661\u0662\u0663\u0664\u0665\u0666\u0667\u0668\u0669', '0123456789'
    ),
    '[^0-9]', '', 'g'
  );

  if digits = '' then
    phone := null;
  elsif digits ~ '^01[0125][0-9]{8}$' then
    phone := '+2' || digits;
  elsif digits ~ '^201[0125][0-9]{8}$' then
    phone := '+' || digits;
  elsif digits ~ '^00201[0125][0-9]{8}$' then
    phone := '+' || substr(digits, 3);
  else
    raise exception 'invalid phone number format';
  end if;

  insert into public.profiles (id, role, full_name, display_name, national_id, phone_number, email)
  values (
    new.id,
    'citizen',
    nullif(trim(user_full_name), ''),
    nullif(trim(user_full_name), ''),
    nid,
    phone,
    new.email
  )
  on conflict (id) do update set
    full_name    = coalesce(excluded.full_name,    public.profiles.full_name),
    display_name = coalesce(excluded.display_name, public.profiles.display_name),
    national_id  = coalesce(excluded.national_id,  public.profiles.national_id),
    phone_number = coalesce(excluded.phone_number,  public.profiles.phone_number),
    email        = coalesce(excluded.email,         public.profiles.email);

  return new;
end;
$$;

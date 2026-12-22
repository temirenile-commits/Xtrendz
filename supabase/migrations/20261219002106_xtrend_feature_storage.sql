create table if not exists public.user_media (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  bucket_id text not null,
  object_path text not null,
  feature text not null check (feature in ('avatar','post','story','message','marketplace','rtc')),
  related_id uuid,
  visibility text not null default 'private' check (visibility in ('public','private')),
  mime_type text,
  byte_size bigint check (byte_size is null or byte_size >= 0),
  created_at timestamptz not null default now(),
  unique (bucket_id, object_path)
);

alter table public.user_media enable row level security;

do $$ begin
  if not exists (select 1 from pg_policies where schemaname='public' and tablename='user_media' and policyname='user_media_owner_all') then
    create policy user_media_owner_all on public.user_media for all using (owner_id = auth.uid()) with check (owner_id = auth.uid());
  end if;
  if not exists (select 1 from pg_policies where schemaname='public' and tablename='user_media' and policyname='user_media_public_read') then
    create policy user_media_public_read on public.user_media for select using (visibility = 'public');
  end if;
end $$;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('profile-avatars','profile-avatars',true,10485760,array['image/*']::text[]),
  ('post-media','post-media',false,52428800,array['image/*','video/*','audio/*']::text[]),
  ('story-media','story-media',false,52428800,array['image/*','video/*']::text[]),
  ('message-attachments','message-attachments',false,104857600,array['image/*','video/*','audio/*','application/pdf','text/*']::text[]),
  ('marketplace-media','marketplace-media',true,52428800,array['image/*','video/*']::text[]),
  ('rtc-media','rtc-media',false,209715200,array['audio/*','video/*']::text[])
on conflict (id) do update set public=excluded.public, file_size_limit=excluded.file_size_limit, allowed_mime_types=excluded.allowed_mime_types;

do $$ begin
  if not exists (select 1 from pg_policies where schemaname='storage' and tablename='objects' and policyname='xtrend_public_media_read') then
    create policy xtrend_public_media_read on storage.objects for select using (bucket_id in ('profile-avatars','marketplace-media'));
  end if;
  if not exists (select 1 from pg_policies where schemaname='storage' and tablename='objects' and policyname='xtrend_user_media_insert') then
    create policy xtrend_user_media_insert on storage.objects for insert to authenticated with check (
      bucket_id in ('profile-avatars','post-media','story-media','message-attachments','marketplace-media','rtc-media')
      and (storage.foldername(name))[1] = (select auth.uid()::text)
    );
  end if;
  if not exists (select 1 from pg_policies where schemaname='storage' and tablename='objects' and policyname='xtrend_user_private_media_read') then
    create policy xtrend_user_private_media_read on storage.objects for select to authenticated using (
      bucket_id in ('post-media','story-media','message-attachments','rtc-media')
      and (storage.foldername(name))[1] = (select auth.uid()::text)
    );
  end if;
  if not exists (select 1 from pg_policies where schemaname='storage' and tablename='objects' and policyname='xtrend_user_media_update') then
    create policy xtrend_user_media_update on storage.objects for update to authenticated using ((storage.foldername(name))[1] = (select auth.uid()::text)) with check ((storage.foldername(name))[1] = (select auth.uid()::text));
  end if;
  if not exists (select 1 from pg_policies where schemaname='storage' and tablename='objects' and policyname='xtrend_user_media_delete') then
    create policy xtrend_user_media_delete on storage.objects for delete to authenticated using ((storage.foldername(name))[1] = (select auth.uid()::text));
  end if;
end $$;

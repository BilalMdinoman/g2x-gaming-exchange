-- =====================================================================
-- 0030 — G2X SOCIAL LAYER
-- Follows, posts, likes, comments, private messaging. Real data only.
-- Reuses the existing notify_user() notification system + profiles identity.
-- Photo posts: 1 per user per rolling 24h, enforced server-side (SECURITY
-- DEFINER create_post), delete-proof (counts by created_at incl soft-deleted).
-- Messaging: text only, follow-gated, block-aware, participants-only RLS.
-- Additive + idempotent.
-- =====================================================================

-- ---------- FOLLOWS ----------
create table if not exists public.follows (
  follower_id uuid not null references public.profiles(id) on delete cascade,
  following_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (follower_id, following_id),
  constraint follows_no_self check (follower_id <> following_id)
);
create index if not exists follows_following_idx on public.follows(following_id);
alter table public.follows enable row level security;

drop policy if exists "follows read" on public.follows;
create policy "follows read" on public.follows for select using (true);
drop policy if exists "follows insert own" on public.follows;
create policy "follows insert own" on public.follows for insert with check (follower_id = auth.uid());
drop policy if exists "follows delete own" on public.follows;
create policy "follows delete own" on public.follows for delete using (follower_id = auth.uid());

-- notify the followed player
create or replace function public.tg_notify_follow()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_name text;
begin
  select coalesce(display_name, username, 'A player') into v_name from public.profiles where id = new.follower_id;
  perform public.notify_user(new.following_id, 'follow', v_name || ' started following you.', null, '/players/' || new.follower_id::text);
  return new;
end; $$;
drop trigger if exists follows_notify on public.follows;
create trigger follows_notify after insert on public.follows for each row execute function public.tg_notify_follow();

-- ---------- POSTS ----------
create table if not exists public.posts (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references public.profiles(id) on delete cascade,
  content text,
  image_path text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  constraint posts_len check (content is null or char_length(content) <= 2000),
  constraint posts_nonempty check (content is not null or image_path is not null)
);
create index if not exists posts_created_idx on public.posts(created_at desc);
create index if not exists posts_author_idx on public.posts(author_id, created_at desc);
alter table public.posts enable row level security;

drop policy if exists "posts read" on public.posts;
create policy "posts read" on public.posts for select using (deleted_at is null or author_id = auth.uid() or public.is_admin());
-- No direct INSERT policy: posts are created only via create_post() so the
-- photo/char limits can't be bypassed. Authors may edit/soft-delete their own.
drop policy if exists "posts update own" on public.posts;
create policy "posts update own" on public.posts for update using (author_id = auth.uid() or public.is_admin());

-- Create a post with server-side limits (2000 chars + 1 photo / 24h).
create or replace function public.create_post(p_content text, p_image_path text default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_uid uuid := auth.uid(); v_id uuid; v_content text;
begin
  if v_uid is null then raise exception 'Not signed in'; end if;
  v_content := nullif(btrim(coalesce(p_content, '')), '');
  if v_content is null and p_image_path is null then raise exception 'Write something or add a photo'; end if;
  if v_content is not null and char_length(v_content) > 2000 then raise exception 'Post is too long (max 2000 characters)'; end if;

  if p_image_path is not null then
    -- Delete-proof: count ALL photo posts (incl. soft-deleted) in the last 24h.
    if exists (
      select 1 from public.posts
      where author_id = v_uid and image_path is not null and created_at > now() - interval '24 hours'
    ) then
      raise exception 'Photo limit reached. You can upload another photo after 24 hours.';
    end if;
  end if;

  insert into public.posts (author_id, content, image_path)
  values (v_uid, v_content, p_image_path)
  returning id into v_id;
  return v_id;
end; $$;
grant execute on function public.create_post(text, text) to authenticated;

-- notify followers when a post is published
create or replace function public.tg_notify_new_post()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_name text;
begin
  select coalesce(display_name, username, 'A player') into v_name from public.profiles where id = new.author_id;
  insert into public.notifications (user_id, type, title, body, link)
  select f.follower_id, 'post', v_name || ' shared a new post.', null, '/community?post=' || new.id::text
  from public.follows f where f.following_id = new.author_id;
  return new;
end; $$;
drop trigger if exists posts_notify_followers on public.posts;
create trigger posts_notify_followers after insert on public.posts for each row execute function public.tg_notify_new_post();

-- ---------- POST LIKES ----------
create table if not exists public.post_likes (
  post_id uuid not null references public.posts(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);
alter table public.post_likes enable row level security;
drop policy if exists "likes read" on public.post_likes;
create policy "likes read" on public.post_likes for select using (true);
drop policy if exists "likes insert own" on public.post_likes;
create policy "likes insert own" on public.post_likes for insert with check (user_id = auth.uid());
drop policy if exists "likes delete own" on public.post_likes;
create policy "likes delete own" on public.post_likes for delete using (user_id = auth.uid());

create or replace function public.tg_notify_like()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_author uuid; v_name text;
begin
  select author_id into v_author from public.posts where id = new.post_id;
  if v_author is null or v_author = new.user_id then return new; end if;
  select coalesce(display_name, username, 'A player') into v_name from public.profiles where id = new.user_id;
  perform public.notify_user(v_author, 'post', v_name || ' liked your post.', null, '/community?post=' || new.post_id::text);
  return new;
end; $$;
drop trigger if exists likes_notify on public.post_likes;
create trigger likes_notify after insert on public.post_likes for each row execute function public.tg_notify_like();

-- ---------- POST COMMENTS ----------
create table if not exists public.post_comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  content text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint comment_len check (char_length(content) between 1 and 1000)
);
create index if not exists comments_post_idx on public.post_comments(post_id, created_at);
alter table public.post_comments enable row level security;
drop policy if exists "comments read" on public.post_comments;
create policy "comments read" on public.post_comments for select using (true);
drop policy if exists "comments insert own" on public.post_comments;
create policy "comments insert own" on public.post_comments for insert with check (user_id = auth.uid());
drop policy if exists "comments delete own or admin" on public.post_comments;
create policy "comments delete own or admin" on public.post_comments for delete using (user_id = auth.uid() or public.is_admin());

create or replace function public.tg_notify_comment()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_author uuid; v_name text;
begin
  select author_id into v_author from public.posts where id = new.post_id;
  if v_author is null or v_author = new.user_id then return new; end if;
  select coalesce(display_name, username, 'A player') into v_name from public.profiles where id = new.user_id;
  perform public.notify_user(v_author, 'post', v_name || ' commented on your post.', null, '/community?post=' || new.post_id::text);
  return new;
end; $$;
drop trigger if exists comments_notify on public.post_comments;
create trigger comments_notify after insert on public.post_comments for each row execute function public.tg_notify_comment();

-- ---------- BLOCKS ----------
create table if not exists public.blocks (
  blocker_id uuid not null references public.profiles(id) on delete cascade,
  blocked_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  constraint blocks_no_self check (blocker_id <> blocked_id)
);
alter table public.blocks enable row level security;
drop policy if exists "blocks own" on public.blocks;
create policy "blocks own" on public.blocks for all using (blocker_id = auth.uid()) with check (blocker_id = auth.uid());

-- ---------- MESSAGING ----------
create table if not exists public.conversations (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists public.conversation_participants (
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  primary key (conversation_id, user_id)
);
create index if not exists conv_part_user_idx on public.conversation_participants(user_id);
create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  sender_id uuid not null references public.profiles(id) on delete cascade,
  content text not null,
  created_at timestamptz not null default now(),
  read_at timestamptz,
  constraint message_len check (char_length(content) between 1 and 2000)
);
create index if not exists messages_conv_idx on public.messages(conversation_id, created_at);

alter table public.conversations enable row level security;
alter table public.conversation_participants enable row level security;
alter table public.messages enable row level security;

-- Am I a participant of this conversation?
create or replace function public.is_conversation_participant(p_conv uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.conversation_participants where conversation_id = p_conv and user_id = auth.uid());
$$;

drop policy if exists "conv read" on public.conversations;
create policy "conv read" on public.conversations for select using (public.is_conversation_participant(id));
drop policy if exists "conv_part read" on public.conversation_participants;
create policy "conv_part read" on public.conversation_participants for select using (public.is_conversation_participant(conversation_id));
drop policy if exists "messages read" on public.messages;
create policy "messages read" on public.messages for select using (public.is_conversation_participant(conversation_id));
-- mark-as-read: a participant may update messages in their conversation
drop policy if exists "messages update read" on public.messages;
create policy "messages update read" on public.messages for update using (public.is_conversation_participant(conversation_id));
-- No direct insert: messages are sent only via send_message() (follow-gated + block-aware).

-- Send a text message. Rule: you may message a player you FOLLOW, and only if
-- they haven't blocked you. Reuses/creates one persistent conversation per pair.
create or replace function public.send_message(p_recipient uuid, p_content text)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_uid uuid := auth.uid(); v_conv uuid; v_body text; v_name text;
begin
  if v_uid is null then raise exception 'Not signed in'; end if;
  if p_recipient is null or p_recipient = v_uid then raise exception 'Invalid recipient'; end if;
  v_body := nullif(btrim(coalesce(p_content, '')), '');
  if v_body is null then raise exception 'Message is empty'; end if;
  if char_length(v_body) > 2000 then raise exception 'Message is too long (max 2000 characters)'; end if;

  if not exists (select 1 from public.follows where follower_id = v_uid and following_id = p_recipient) then
    raise exception 'You can only message players you follow';
  end if;
  if exists (select 1 from public.blocks where blocker_id = p_recipient and blocked_id = v_uid) then
    raise exception 'You can''t message this player';
  end if;

  -- find the existing 1:1 conversation between the two, else create it
  select cp.conversation_id into v_conv
  from public.conversation_participants cp
  join public.conversation_participants cp2 on cp2.conversation_id = cp.conversation_id
  where cp.user_id = v_uid and cp2.user_id = p_recipient
  limit 1;

  if v_conv is null then
    insert into public.conversations default values returning id into v_conv;
    insert into public.conversation_participants (conversation_id, user_id) values (v_conv, v_uid), (v_conv, p_recipient);
  end if;

  insert into public.messages (conversation_id, sender_id, content) values (v_conv, v_uid, v_body);
  update public.conversations set updated_at = now() where id = v_conv;

  select coalesce(display_name, username, 'A player') into v_name from public.profiles where id = v_uid;
  perform public.notify_user(p_recipient, 'message', v_name || ' sent you a message.', null, '/messages/' || v_conv::text);
  return v_conv;
end; $$;
grant execute on function public.send_message(uuid, text) to authenticated;

-- Mark all messages in a conversation as read for the current user (messages
-- from the other participant). Participant-guarded.
create or replace function public.mark_conversation_read(p_conv uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_conversation_participant(p_conv) then return; end if;
  update public.messages set read_at = now()
  where conversation_id = p_conv and sender_id <> auth.uid() and read_at is null;
end; $$;
grant execute on function public.mark_conversation_read(uuid) to authenticated;

-- ---------- STORAGE: g2x-post-images ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('g2x-post-images', 'g2x-post-images', true, 5242880,
  array['image/png','image/jpeg','image/jpg','image/webp'])
on conflict (id) do nothing;

drop policy if exists "post-images public read" on storage.objects;
create policy "post-images public read" on storage.objects for select using (bucket_id = 'g2x-post-images');
drop policy if exists "post-images auth insert" on storage.objects;
create policy "post-images auth insert" on storage.objects for insert to authenticated
  with check (bucket_id = 'g2x-post-images' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "post-images auth delete" on storage.objects;
create policy "post-images auth delete" on storage.objects for delete to authenticated
  using (bucket_id = 'g2x-post-images' and (storage.foldername(name))[1] = auth.uid()::text);

notify pgrst, 'reload schema';

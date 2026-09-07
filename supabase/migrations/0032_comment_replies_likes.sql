-- =====================================================================
-- 0032 — COMMENT REPLIES + COMMENT LIKES
-- Threaded replies (one level) on comments + likes on comments, with
-- notifications. Additive + idempotent. Requires 0030.
-- =====================================================================

alter table public.post_comments add column if not exists parent_id uuid references public.post_comments(id) on delete cascade;
create index if not exists comments_parent_idx on public.post_comments(parent_id);

-- ---- comment likes ----
create table if not exists public.comment_likes (
  comment_id uuid not null references public.post_comments(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (comment_id, user_id)
);
alter table public.comment_likes enable row level security;
drop policy if exists "comment_likes read" on public.comment_likes;
create policy "comment_likes read" on public.comment_likes for select using (true);
drop policy if exists "comment_likes insert own" on public.comment_likes;
create policy "comment_likes insert own" on public.comment_likes for insert with check (user_id = auth.uid());
drop policy if exists "comment_likes delete own" on public.comment_likes;
create policy "comment_likes delete own" on public.comment_likes for delete using (user_id = auth.uid());

create or replace function public.tg_notify_comment_like()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_author uuid; v_post uuid; v_name text;
begin
  select user_id, post_id into v_author, v_post from public.post_comments where id = new.comment_id;
  if v_author is null or v_author = new.user_id then return new; end if;
  select coalesce(display_name, username, 'A player') into v_name from public.profiles where id = new.user_id;
  perform public.notify_user(v_author, 'post', v_name || ' liked your comment.', null, '/community?post=' || v_post::text);
  return new;
end; $$;
drop trigger if exists comment_likes_notify on public.comment_likes;
create trigger comment_likes_notify after insert on public.comment_likes for each row execute function public.tg_notify_comment_like();

-- ---- reply notifications: notify the post author AND (on a reply) the parent
-- comment's author. Redefines the 0030 comment trigger.
create or replace function public.tg_notify_comment()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_post_author uuid; v_parent_author uuid; v_name text;
begin
  select coalesce(display_name, username, 'A player') into v_name from public.profiles where id = new.user_id;
  select author_id into v_post_author from public.posts where id = new.post_id;
  if v_post_author is not null and v_post_author <> new.user_id then
    perform public.notify_user(v_post_author, 'post', v_name || ' commented on your post.', null, '/community?post=' || new.post_id::text);
  end if;
  if new.parent_id is not null then
    select user_id into v_parent_author from public.post_comments where id = new.parent_id;
    if v_parent_author is not null and v_parent_author <> new.user_id and v_parent_author is distinct from v_post_author then
      perform public.notify_user(v_parent_author, 'post', v_name || ' replied to your comment.', null, '/community?post=' || new.post_id::text);
    end if;
  end if;
  return new;
end; $$;

notify pgrst, 'reload schema';

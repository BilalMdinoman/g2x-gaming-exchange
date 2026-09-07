-- =====================================================================
-- 0031 — CHAT UPGRADE
-- Reply-to-message, edit + soft-delete (sender only). send_message gains an
-- optional reply target. Online status uses the existing profiles.last_seen_at
-- (touch_last_seen from 0015). Typing indicator is realtime-broadcast only
-- (no DB). Additive + idempotent.
-- =====================================================================

alter table public.messages add column if not exists reply_to uuid references public.messages(id) on delete set null;
alter table public.messages add column if not exists edited_at timestamptz;
alter table public.messages add column if not exists deleted_at timestamptz;

-- send_message now accepts an optional reply target.
drop function if exists public.send_message(uuid, text);
create or replace function public.send_message(p_recipient uuid, p_content text, p_reply_to uuid default null)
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

  select cp.conversation_id into v_conv
  from public.conversation_participants cp
  join public.conversation_participants cp2 on cp2.conversation_id = cp.conversation_id
  where cp.user_id = v_uid and cp2.user_id = p_recipient
  limit 1;

  if v_conv is null then
    insert into public.conversations default values returning id into v_conv;
    insert into public.conversation_participants (conversation_id, user_id) values (v_conv, v_uid), (v_conv, p_recipient);
  end if;

  insert into public.messages (conversation_id, sender_id, content, reply_to) values (v_conv, v_uid, v_body, p_reply_to);
  update public.conversations set updated_at = now() where id = v_conv;

  select coalesce(display_name, username, 'A player') into v_name from public.profiles where id = v_uid;
  perform public.notify_user(p_recipient, 'message', v_name || ' sent you a message.', null, '/messages/' || v_uid::text);
  return v_conv;
end; $$;
grant execute on function public.send_message(uuid, text, uuid) to authenticated;

-- Edit your own message.
create or replace function public.edit_message(p_msg uuid, p_content text)
returns void language plpgsql security definer set search_path = public as $$
declare v_body text;
begin
  v_body := nullif(btrim(coalesce(p_content, '')), '');
  if v_body is null then raise exception 'Message is empty'; end if;
  if char_length(v_body) > 2000 then raise exception 'Too long'; end if;
  update public.messages set content = v_body, edited_at = now()
  where id = p_msg and sender_id = auth.uid() and deleted_at is null;
end; $$;
grant execute on function public.edit_message(uuid, text) to authenticated;

-- Soft-delete your own message.
create or replace function public.delete_message(p_msg uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  update public.messages set deleted_at = now(), content = ''
  where id = p_msg and sender_id = auth.uid();
end; $$;
grant execute on function public.delete_message(uuid) to authenticated;

notify pgrst, 'reload schema';

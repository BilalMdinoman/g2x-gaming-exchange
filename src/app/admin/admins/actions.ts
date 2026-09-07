"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

// Change an existing admin's status (make super / remove super / revoke).
// Authorisation is enforced inside set_user_admin() (super admin only).
export async function setAdminRole(input: {
  targetId: string;
  makeAdmin: boolean;
  makeSuper: boolean;
}): Promise<{ error?: string }> {
  const supabase = await createClient();
  const { error } = await supabase.rpc("set_user_admin", {
    p_target: input.targetId,
    p_make_admin: input.makeAdmin,
    p_make_super: input.makeSuper,
  });
  if (error) return { error: error.message };
  revalidatePath("/admin/admins");
  return {};
}

// Promote a user to admin by their @username.
export async function addAdminByUsername(input: {
  username: string;
  makeSuper: boolean;
}): Promise<{ error?: string }> {
  const uname = input.username.trim().replace(/^@/, "");
  if (!uname) return { error: "Enter a username" };

  const supabase = await createClient();
  const { data: prof } = await supabase
    .from("profiles")
    .select("id, role")
    .eq("username", uname)
    .maybeSingle();
  if (!prof) return { error: `No user found with username @${uname}` };
  if ((prof as { role?: string }).role === "admin") return { error: `@${uname} is already an admin` };

  const { error } = await supabase.rpc("set_user_admin", {
    p_target: (prof as { id: string }).id,
    p_make_admin: true,
    p_make_super: input.makeSuper,
  });
  if (error) return { error: error.message };
  revalidatePath("/admin/admins");
  return {};
}

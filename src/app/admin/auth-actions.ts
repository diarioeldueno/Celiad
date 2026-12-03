"use server";

import { redirect } from "next/navigation";
import { clearAdminSession } from "@/lib/admin-auth";

export async function logoutAction() {
  await clearAdminSession();
  redirect("/login?cerrada=1");
}

import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";

export async function requireOwner() {
  const user = await getCurrentUser();
  const configuredOwner = process.env.OWNER_EMAIL?.trim().toLowerCase();
  if (!user || !user.owner || !configuredOwner || user.email.toLowerCase() !== configuredOwner) {
    redirect("/dashboard/");
  }
  return user;
}

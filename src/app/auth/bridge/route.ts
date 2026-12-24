import { NextResponse } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

export const dynamic = "force-dynamic";
export async function GET(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code") ?? "";
  const digital = process.env.DIGITAL_BRIDGE_REDEEM_URL;
  const secret = process.env.ELEVATE_BRIDGE_SHARED_SECRET;
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!digital || !secret || !supabaseUrl || !supabaseKey || code.length < 32) {
    return NextResponse.redirect(new URL("/?bridge=unavailable", url.origin));
  }
  const redeemed = await fetch(digital, {
    method: "POST", cache: "no-store",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${secret}` },
    body: JSON.stringify({ code })
  });
  if (!redeemed.ok) return NextResponse.redirect(new URL("/?bridge=expired", url.origin));
  const session = await redeemed.json();
  const cookieStore = await cookies();
  const supabase = createServerClient(supabaseUrl, supabaseKey, {
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll: (items) => items.forEach(({ name, value, options }) => cookieStore.set(name, value, options))
    }
  });
  const { error } = await supabase.auth.setSession({ access_token: session.access_token, refresh_token: session.refresh_token });
  if (error) return NextResponse.redirect(new URL("/?bridge=failed", url.origin));
  return NextResponse.redirect(new URL("/workspace", url.origin));
}

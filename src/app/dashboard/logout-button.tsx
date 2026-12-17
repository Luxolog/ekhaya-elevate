"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function LogoutButton(){
  const router=useRouter();
  const [busy,setBusy]=useState(false);
  async function signOut(){
    setBusy(true);
    try{await fetch("/elevate/api/auth/logout/",{method:"POST"});}
    finally{router.replace("/login/");router.refresh();setBusy(false);}
  }
  return <button className="auth-button auth-button-secondary" onClick={signOut} disabled={busy}>{busy?"Signing out…":"Sign out"}</button>;
}

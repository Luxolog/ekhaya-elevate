import Link from "next/link";
import { requireOwner } from "@/lib/owner";
import DeploymentControl from "@/components/deployment-control";

export const dynamic = "force-dynamic";

export default async function DeploymentControlPage() {
  await requireOwner();
  return <main className="auth-shell"><section className="auth-card auth-dashboard owner-dashboard">
    <Link className="auth-brand" href="/">ekhaya<span>elevate</span></Link>
    <p className="auth-eyebrow">EKHAYA OWNER ADMINISTRATION</p>
    <h1>Deployment Control</h1>
    <p className="auth-muted">Request and verify a one-time deployment approval using your configured owner email.</p>
    <DeploymentControl />
    <p><Link className="auth-link" href="/owner/">Back to owner administration</Link></p>
  </section></main>;
}

import VerifyEmailForm from "@/components/VerifyEmailForm";

export default async function VerifyEmailPage({ searchParams }: { searchParams: Promise<{ email?: string }> }) {
  const params = await searchParams;
  return <VerifyEmailForm initialEmail={params.email || ""} />;
}

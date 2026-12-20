import VerifyClient from "./verify-client";

export default async function VerifyPage({
  searchParams,
}: {
  searchParams: Promise<{ purchaseId?: string }>;
}) {
  const { purchaseId } = await searchParams;
  return <VerifyClient purchaseId={purchaseId} />;
}

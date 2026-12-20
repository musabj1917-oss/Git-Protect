import ReviewsClient from "./reviews-client";

export default async function ReviewsPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const { tab } = await searchParams;
  return <ReviewsClient tab={tab ?? "history"} />;
}

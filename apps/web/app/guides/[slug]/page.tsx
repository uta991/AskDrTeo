import { GuideView } from '../GuideView';

export const metadata = { title: 'გზამკვლევი — AskDrTeo' };

/** ადმინის შექმნილი გზამკვლევი — ფერი და ხატულა ბაზიდან მოდის. */
export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return <GuideView slug={slug} />;
}

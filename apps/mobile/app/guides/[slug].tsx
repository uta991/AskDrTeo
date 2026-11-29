import React from 'react';
import { useLocalSearchParams } from 'expo-router';
import GuideScreen from '@/screens/guide';

/** ადმინის შექმნილი გზამკვლევი — ფერი და ხატულა სერვერიდან მოდის. */
export default function Page() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  return <GuideScreen slug={String(slug)} />;
}

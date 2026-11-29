import type { Metadata, Viewport } from 'next';
import { getSessionUser } from '@/lib/session';
import { aiAssistantEnabled } from '@/lib/ai';
import { SearchDock } from './components/SearchDock';
import { THEME_BOOT_SCRIPT } from './components/theme-boot';
import './globals.css';

export const metadata: Metadata = {
  title: 'AskDrTeo — პედიატრი ყოველთვის ხელთ',
  description:
    'სპეციალისტის რჩევები, ვიდეო ბიბლიოთეკა და კონსულტაცია — ბავშვის ასაკის მიხედვით.',
  openGraph: {
    title: 'AskDrTeo',
    description: 'პედიატრი ყოველთვის ხელთ',
    type: 'website',
    locale: 'ka_GE',
  },
};

export const viewport: Viewport = {
  // ბრაუზერის ზოლის ფერი თემას მიჰყვება
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#FFFFFF' },
    { media: '(prefers-color-scheme: dark)', color: '#121417' },
  ],
  width: 'device-width',
  initialScale: 1,
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  // ძებნის ღილაკი მხოლოდ მშობელს — ძებნა ავტორიზაციას ითხოვს
  const user = await getSessionUser();
  const showAssistant = user?.role === 'PARENT' && (await aiAssistantEnabled());

  return (
    // data-theme-ს სკრიპტი ჰიდრატაციამდე სვამს — React-ს ეს არ უნდა აფრთხობდეს
    <html lang="ka" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_BOOT_SCRIPT }} />
      </head>
      <body>
        {children}
        {user?.role === 'PARENT' && <SearchDock showAssistant={showAssistant} />}
      </body>
    </html>
  );
}

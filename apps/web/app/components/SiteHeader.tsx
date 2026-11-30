import Link from 'next/link';
import { getSessionUser } from '@/lib/session';
import { aiAssistantEnabled } from '@/lib/ai';
import { SunLogo } from './Brand';
import { NotificationBell } from './NotificationBell';
import { UserMenu } from './UserMenu';
import styles from './site-header.module.css';

/**
 * ზედა ნავიგაცია.
 *
 * ღილაკი კონტექსტს მიჰყვება: შესულს „პანელი" ხვდება, შეუსვლელს —
 * „შესვლა". ასე ადმინს ყოველ ჯერზე login-ის გავლა აღარ სჭირდება.
 */
export async function SiteHeader() {
  const user = await getSessionUser();
  const showAssistant = !!user && (await aiAssistantEnabled());
  const isStaff = !!user && user.role !== 'PARENT';

  return (
    <header className={styles.header}>
      <div className={styles.inner}>
        {/* შესულ მომხმარებელს ლოგო თავის პანელში აბრუნებს, არა landing-ზე */}
        <Link href={!user ? '/' : isStaff ? '/admin' : '/account'} className={styles.brand}>
          <SunLogo size={44} />
          <span className={styles.name}>AskDrTeo</span>
        </Link>

        <nav className={`${styles.nav} ${user ? styles.navLong : ''}`}>
          {/* მთავარი გვერდის ნაწილები — მხოლოდ შეუსვლელს. შესულს საკუთარი
              ბმულები აქვს და სხვა გვერდიდან ეს ღუზები არც მუშაობს */}
          {!user && <a href="#about">ჩვენ შესახებ</a>}
          {!user && <a href="#features">შესაძლებლობები</a>}
          {!user && <a href="#stages">ასაკები</a>}
          {/* პაკეტები ყველას ეხება — შესვლამდეც უნდა ჩანდეს, რა შედის რაში */}
          <Link href="/plans">პაკეტები</Link>
          {/* დოზირება სამედიცინო ინფორმაციაა — მხოლოდ შესულს */}
          {!!user && <Link href="/development">განვითარება</Link>}
          {!!user && <Link href="/videos">ვიდეოები</Link>}
          {!!user && <Link href="/calculator">კალკულატორი</Link>}
          {showAssistant && <Link href="/assistant">ასისტენტი</Link>}
          {!!user && <Link href="/medications">მედიკამენტი</Link>}
          {!!user && <Link href={isStaff ? '/admin/chat' : '/chat'}>ჩატი</Link>}
        </nav>

        <div className={styles.actions}>
          {!!user && <NotificationBell isStaff={isStaff} />}
          <UserMenu user={user} />
        </div>
      </div>
    </header>
  );
}

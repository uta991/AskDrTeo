'use client';

import { useEffect, useState, useTransition } from 'react';
import { previewCampaign, sendCampaign } from './actions';
import type { Audience, CampaignPreview } from './types';
import styles from './contacts.module.css';

/**
 * SMS-ის შედგენა და გაგზავნა.
 *
 * ტექსტის წერისას ქვემოთ ჩანს, რამდენ მშობელს მიუვა (მხოლოდ თანხმობის
 * მქონეს) და რამდენი SMS დაიხარჯება — ქართული ასოებით ერთ SMS-ში 70
 * სიმბოლო ეტევა. გაგზავნამდე ერთხელ კიდევ ეკითხება.
 */
export function Composer({
  bulkConfigured,
  bulkChannel,
}: {
  bulkConfigured: boolean;
  bulkChannel: 'smsoffice' | 'phone' | null;
}) {
  const [body, setBody] = useState('');
  const [plan, setPlan] = useState<Audience['plan']>('all');
  const [minAge, setMinAge] = useState('');
  const [maxAge, setMaxAge] = useState('');
  const [preview, setPreview] = useState<CampaignPreview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [sending, startSending] = useTransition();

  const audience: Audience = {
    plan,
    minAgeMonths: minAge === '' ? undefined : Number(minAge),
    maxAgeMonths: maxAge === '' ? undefined : Number(maxAge),
  };
  const audienceKey = JSON.stringify(audience);

  // ყოველ ცვლილებაზე არა — წერის შეჩერებიდან ცოტა ხანში
  useEffect(() => {
    if (body.trim().length < 2) {
      setPreview(null);
      return;
    }
    const timer = setTimeout(async () => {
      const result = await previewCampaign(body, JSON.parse(audienceKey) as Audience);
      setPreview(result.preview ?? null);
      setError(result.error ?? null);
    }, 400);
    return () => clearTimeout(timer);
  }, [body, audienceKey]);

  const send = () => {
    if (!preview?.recipients) return;
    const ok = window.confirm(
      `გავუგზავნოთ ${preview.recipients} მშობელს?\n` +
        `სულ ${preview.totalSms} SMS. გაგზავნილს უკან ვეღარ დავაბრუნებთ.`,
    );
    if (!ok) return;

    setError(null);
    setNotice(null);
    startSending(async () => {
      const result = await sendCampaign(body, audience);
      if (result.error) {
        setError(result.error);
        return;
      }
      setNotice('გაგზავნა დაიწყო — პროგრესი ქვემოთ, ისტორიაში ჩანს.');
      setBody('');
      setPreview(null);
    });
  };

  return (
    <section className={styles.composer}>
      <h3 className={styles.blockTitle}>SMS-ის გაგზავნა</h3>

      {!bulkConfigured && (
        <p className={styles.warn}>
          SMS-ის გაგზავნის არხი არ არის გამართული — ტექსტის მომზადება და ადრესატების
          დათვლა შეიძლება, გაგზავნა კი არა.
        </p>
      )}
      {bulkChannel === 'phone' && (
        <p className={styles.warn}>
          SMS იგზავნება Android ტელეფონიდან, სათითაოდ — დაახლოებით 15 შეტყობინება
          წუთში (100 მშობელს ~7 წუთი). გაგზავნის დროს ტელეფონი ჩართული და
          ინტერნეტთან დაკავშირებული უნდა იყოს.
        </p>
      )}

      <textarea
        className={styles.textarea}
        value={body}
        onChange={(e) => setBody(e.target.value)}
        placeholder="მაგ.: გილოცავთ ახალ წელს! ჯანმრთელობას გისურვებთ — AskDrTeo-ს გუნდი"
        maxLength={600}
        rows={4}
      />

      <div className={styles.filters}>
        <label className={styles.filter}>
          <span>პაკეტი</span>
          <select value={plan} onChange={(e) => setPlan(e.target.value as Audience['plan'])}>
            <option value="all">ყველა</option>
            <option value="paid">ფასიანი</option>
            <option value="free">უფასო</option>
          </select>
        </label>
        <label className={styles.filter}>
          <span>ბავშვის ასაკი, თვე — დან</span>
          <input type="number" min={0} max={240} value={minAge} onChange={(e) => setMinAge(e.target.value)} />
        </label>
        <label className={styles.filter}>
          <span>მდე</span>
          <input type="number" min={0} max={240} value={maxAge} onChange={(e) => setMaxAge(e.target.value)} />
        </label>
      </div>

      {preview && (
        <div className={styles.preview}>
          <p>
            მიუვა <strong>{preview.recipients}</strong> მშობელს (მხოლოდ თანხმობის მქონეს) ·{' '}
            {preview.segments} SMS თითოზე · სულ <strong>{preview.totalSms}</strong> SMS
          </p>
          <p className={styles.previewText}>{preview.text}</p>
          <p className={styles.small}>
            ბოლო სტრიქონი — გამორთვის გზა — თავისით ემატება, კანონის მოთხოვნაა.
          </p>
        </div>
      )}

      {!!error && <p className={styles.error}>{error}</p>}
      {!!notice && <p className={styles.ok}>{notice}</p>}

      <button
        type="button"
        className="btn btn-primary"
        onClick={send}
        disabled={sending || !bulkConfigured || !preview?.recipients}
      >
        {sending ? 'იგზავნება…' : preview?.recipients ? `გაგზავნა — ${preview.recipients} მშობელს` : 'გაგზავნა'}
      </button>
    </section>
  );
}

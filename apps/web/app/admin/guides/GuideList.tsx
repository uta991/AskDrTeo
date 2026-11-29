'use client';

import Link from 'next/link';
import { useActionState, useState, useTransition } from 'react';
import { useFormStatus } from 'react-dom';
import { deleteGuide, reorderGuides } from './actions';
import { minorToGel, type AdminGuideListItem, type GuideActionState } from './types';
import styles from '../admin.module.css';
import g from './guides.module.css';

function DeleteButton() {
  const { pending } = useFormStatus();

  return (
    <button type="submit" className={styles.dangerButton} disabled={pending}>
      {pending ? 'იშლება…' : 'დიახ, წაშალე'}
    </button>
  );
}

function GuideRow({
  guide,
  index,
  total,
  busy,
  onMove,
}: {
  guide: AdminGuideListItem;
  index: number;
  total: number;
  busy: boolean;
  onMove: (from: number, to: number) => void;
}) {
  const [state, action] = useActionState<GuideActionState, FormData>(deleteGuide, {});
  const [confirming, setConfirming] = useState(false);

  return (
    <article className={styles.newsCard}>
      <div className={g.row}>
        <div className={g.order}>
          <button
            className={g.arrow}
            disabled={busy || index === 0}
            onClick={() => onMove(index, index - 1)}
            aria-label="ზემოთ"
          >
            ▲
          </button>
          <button
            className={g.arrow}
            disabled={busy || index === total - 1}
            onClick={() => onMove(index, index + 1)}
            aria-label="ქვემოთ"
          >
            ▼
          </button>
        </div>

        <span className={g.swatch} style={{ background: guide.accentColor }} aria-hidden />

        <div className={g.rowMain}>
          <Link href={`/admin/guides/${guide.id}`} className={g.rowTitle}>
            {guide.title}
          </Link>
          <div className={styles.promoMeta}>
            <span>/{guide.slug}</span>
            <span>{guide._count.cards} ბარათი</span>
            <span>
              {guide.priceMinor === null ? 'პაკეტში' : `${minorToGel(guide.priceMinor)} ₾`}
            </span>
            {guide._count.purchases > 0 && <span>{guide._count.purchases} ყიდვა</span>}
          </div>
        </div>

        <span className={guide.isPublished ? styles.badgeActive : styles.badgeOff}>
          {guide.isPublished ? 'გამოქვეყნებული' : 'დამალული'}
        </span>

        <Link href={`/admin/guides/${guide.id}`} className={styles.outlineButton + ' ' + g.linkButton}>
          რედაქტირება
        </Link>

        {!confirming && (
          <button className={styles.purgeLink} onClick={() => setConfirming(true)}>
            წაშლა
          </button>
        )}
      </div>

      {confirming && (
        <div className={styles.confirmBox}>
          <p className={styles.confirmText}>
            „{guide.title}" მშობლებს აღარ გამოუჩნდება. ყიდვების ისტორია რჩება.
          </p>
          <div className={styles.confirmRow}>
            <button className={styles.outlineButton} onClick={() => setConfirming(false)}>
              გაუქმება
            </button>
            <form action={action}>
              <input type="hidden" name="id" value={guide.id} />
              <DeleteButton />
            </form>
          </div>
        </div>
      )}

      {!!state.error && <p className={styles.actionError}>{state.error}</p>}
    </article>
  );
}

/**
 * სია ისრებით. რიგი ჯერ ეკრანზე იცვლება და მერე ინახება — ასე ღილაკის
 * რამდენჯერმე დაჭერა სერვერის პასუხს არ ელოდება; შეცდომისას ძველი
 * რიგი ბრუნდება.
 */
export function GuideList({ guides }: { guides: AdminGuideListItem[] }) {
  const [order, setOrder] = useState(guides);
  const [synced, setSynced] = useState(guides);
  const [error, setError] = useState<string>();
  const [busy, startTransition] = useTransition();

  // სერვერიდან ახალი სია (დამატება/წაშლა) — ლოკალური რიგი მას მიჰყვება
  if (guides !== synced) {
    setSynced(guides);
    setOrder(guides);
  }

  const move = (from: number, to: number) => {
    const previous = order;
    const next = [...order];
    const [item] = next.splice(from, 1);
    next.splice(to, 0, item);
    setOrder(next);
    setError(undefined);

    startTransition(async () => {
      const result = await reorderGuides(next.map((guide) => guide.id));
      if (result.error) {
        setOrder(previous);
        setError(result.error);
      }
    });
  };

  if (!order.length) return <p className={styles.empty}>გზამკვლევი ჯერ არ არის</p>;

  return (
    <>
      {!!error && <p className={styles.actionError}>{error}</p>}
      <div className={styles.userList}>
        {order.map((guide, index) => (
          <GuideRow
            key={guide.id}
            guide={guide}
            index={index}
            total={order.length}
            busy={busy}
            onMove={move}
          />
        ))}
      </div>
    </>
  );
}

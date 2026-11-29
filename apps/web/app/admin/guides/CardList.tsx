'use client';

import { useActionState, useState, useTransition } from 'react';
import { addCard, deleteCard, reorderCards, saveCard } from './actions';
import type { AdminGuideCard, GuideActionState } from './types';
import { keepFormSubmit } from './useKeepForm';
import styles from '../admin.module.css';
import g from './guides.module.css';

function BodyHelp() {
  return (
    <span className={styles.miniLabel}>
      აბზაცები ცარიელი ხაზით იყოფა. <code>{'{{calculator:კალკულატორში}}'}</code> — სიტყვა
      ყვითელ ბმულად გამოჩნდება და დოზის კალკულატორს გახსნის.
    </span>
  );
}

function CardFields({ card }: { card?: AdminGuideCard }) {
  return (
    <>
      <div className={styles.formRow}>
        <label className={styles.miniField}>
          <span className={styles.miniLabel}>სათაური</span>
          <input name="title" defaultValue={card?.title} className={styles.input} required />
        </label>
        <label className={styles.miniField}>
          <span className={styles.miniLabel}>მინიშნება (არასავალდებულო)</span>
          <input
            name="meta"
            defaultValue={card?.meta ?? ''}
            className={styles.input}
            placeholder="0–3 თვე"
          />
        </label>
      </div>

      <label className={styles.miniField}>
        <span className={styles.miniLabel}>ტექსტი</span>
        <textarea
          name="body"
          defaultValue={card?.body}
          className={styles.textarea + ' ' + g.bodyArea}
          rows={10}
          required
        />
        <BodyHelp />
      </label>
    </>
  );
}

function CardRow({
  guideId,
  card,
  index,
  total,
  busy,
  onMove,
}: {
  guideId: string;
  card: AdminGuideCard;
  index: number;
  total: number;
  busy: boolean;
  onMove: (from: number, to: number) => void;
}) {
  const [state, formAction, saving] = useActionState<GuideActionState, FormData>(saveCard, {});
  const [deleteState, deleteAction, deleting] = useActionState<GuideActionState, FormData>(
    deleteCard,
    {},
  );
  const [open, setOpen] = useState(false);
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

        <button className={g.cardHead} onClick={() => setOpen(!open)}>
          <strong>{card.title}</strong>
          {!!card.meta && <span className={styles.medRule}>{card.meta}</span>}
          <span className={styles.chevron} aria-hidden>
            {open ? '▴' : '▾'}
          </span>
        </button>
      </div>

      {/* დაკეცილი ბარათიც DOM-ში რჩება — გახსნა-დახურვამ აკრეფილი ტექსტი არ უნდა დაკარგოს */}
      <form
        onSubmit={keepFormSubmit(formAction)}
        className={g.cardForm}
        // `hidden` ატრიბუტს კლასის display:flex გადაფარავდა
        style={open ? undefined : { display: 'none' }}
      >
        <input type="hidden" name="guideId" value={guideId} />
        <input type="hidden" name="cardId" value={card.id} />
        <CardFields card={card} />

        {!!state.error && <p className={styles.actionError}>{state.error}</p>}
        {!!state.notice && !saving && <p className={styles.actionNotice}>{state.notice}</p>}

        <div className={styles.confirmRow}>
          {!confirming && (
            <button type="button" className={styles.purgeLink} onClick={() => setConfirming(true)}>
              ბარათის წაშლა
            </button>
          )}
          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saving ? 'ინახება…' : 'ბარათის შენახვა'}
          </button>
        </div>
      </form>

      {open && confirming && (
        <div className={styles.confirmBox}>
          <p className={styles.confirmText}>ბარათი „{card.title}" წაიშლება.</p>
          <div className={styles.confirmRow}>
            <button className={styles.outlineButton} onClick={() => setConfirming(false)}>
              გაუქმება
            </button>
            <form action={deleteAction}>
              <input type="hidden" name="guideId" value={guideId} />
              <input type="hidden" name="cardId" value={card.id} />
              <button type="submit" className={styles.dangerButton} disabled={deleting}>
                {deleting ? 'იშლება…' : 'დიახ, წაშალე'}
              </button>
            </form>
          </div>
        </div>
      )}

      {!!deleteState.error && <p className={styles.actionError}>{deleteState.error}</p>}
    </article>
  );
}

function AddCard({ guideId }: { guideId: string }) {
  const [state, formAction, pending] = useActionState<GuideActionState, FormData>(addCard, {});
  const [formKey, setFormKey] = useState(0);
  const [lastState, setLastState] = useState<GuideActionState>(state);

  // წარმატებით დამატების შემდეგ ფორმა თავიდან იხატება — ცარიელი, შემდეგი ბარათისთვის
  if (state !== lastState) {
    setLastState(state);
    if (state.notice) setFormKey(formKey + 1);
  }

  return (
    <form key={formKey} onSubmit={keepFormSubmit(formAction)} className={g.form}>
      <h3 className={g.subTitle}>ბარათის დამატება</h3>
      <input type="hidden" name="guideId" value={guideId} />
      <CardFields />

      {!!state.error && <p className={styles.actionError}>{state.error}</p>}
      {!!state.notice && <p className={styles.actionNotice}>{state.notice}</p>}

      <div className={styles.confirmRow}>
        <button type="submit" className="btn btn-primary" disabled={pending}>
          {pending ? 'ემატება…' : 'ბარათის დამატება'}
        </button>
      </div>
    </form>
  );
}

export function CardList({ guideId, cards }: { guideId: string; cards: AdminGuideCard[] }) {
  const [order, setOrder] = useState(cards);
  const [synced, setSynced] = useState(cards);
  const [error, setError] = useState<string>();
  const [busy, startTransition] = useTransition();

  // სერვერიდან განახლებული სია (დამატება/წაშლა/შენახვა)
  if (cards !== synced) {
    setSynced(cards);
    setOrder(cards);
  }

  const move = (from: number, to: number) => {
    const previous = order;
    const next = [...order];
    const [item] = next.splice(from, 1);
    next.splice(to, 0, item);
    setOrder(next);
    setError(undefined);

    startTransition(async () => {
      const result = await reorderCards(guideId, next.map((card) => card.id));
      if (result.error) {
        setOrder(previous);
        setError(result.error);
      }
    });
  };

  return (
    <>
      {!!error && <p className={styles.actionError}>{error}</p>}
      {!order.length && <p className={styles.empty}>ბარათი ჯერ არ არის</p>}

      <div className={styles.userList}>
        {order.map((card, index) => (
          <CardRow
            key={card.id}
            guideId={guideId}
            card={card}
            index={index}
            total={order.length}
            busy={busy}
            onMove={move}
          />
        ))}
      </div>

      <AddCard guideId={guideId} />
    </>
  );
}

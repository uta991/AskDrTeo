'use client';

import { useActionState } from 'react';
import { createGuide, saveGuide } from './actions';
import { GUIDE_ICONS, minorToGel, type AdminGuide, type GuideActionState } from './types';
import { keepFormSubmit } from './useKeepForm';
import styles from '../admin.module.css';
import g from './guides.module.css';

/**
 * გზამკვლევის ველები — შექმნაც და რედაქტირებაც ერთი ფორმაა.
 *
 * შექმნისას „გამოქვეყნება" არ ჩანს: ახალი გზამკვლევი ბარათების
 * შევსებამდე დამალულია, რომ მშობელს ცარიელი გვერდი არ დახვდეს.
 */
export function GuideForm({ guide, onDone }: { guide?: AdminGuide; onDone?: () => void }) {
  const [state, formAction, pending] = useActionState<GuideActionState, FormData>(
    guide ? saveGuide : createGuide,
    {},
  );

  return (
    <form onSubmit={keepFormSubmit(formAction)} className={g.form}>
      {!!guide && <input type="hidden" name="id" value={guide.id} />}

      <div className={styles.formRow}>
        <label className={styles.miniField}>
          <span className={styles.miniLabel}>სათაური</span>
          <input
            name="title"
            defaultValue={guide?.title}
            className={styles.input}
            placeholder="ახალშობილი"
            required
          />
        </label>
        <label className={styles.miniField}>
          <span className={styles.miniLabel}>მისამართი (slug)</span>
          <input
            name="slug"
            defaultValue={guide?.slug}
            className={styles.input}
            placeholder={guide ? '' : 'ცარიელი — ავტომატურად'}
            pattern="[a-z0-9\-]{2,60}"
          />
          <span className={styles.miniLabel}>ლათინური პატარა ასოები, ციფრები და ტირე</span>
        </label>
      </div>

      <label className={styles.miniField}>
        <span className={styles.miniLabel}>შესავალი</span>
        <textarea
          name="intro"
          defaultValue={guide?.intro}
          className={styles.textarea}
          rows={4}
          required
        />
      </label>

      <div className={styles.formRow}>
        <label className={styles.miniField}>
          <span className={styles.miniLabel}>ხატულა</span>
          <select name="icon" defaultValue={guide?.icon ?? 'baby'} className={styles.input}>
            {GUIDE_ICONS.map((icon) => (
              <option key={icon} value={icon}>
                {icon}
              </option>
            ))}
          </select>
        </label>
        <label className={styles.miniField}>
          <span className={styles.miniLabel}>ფერი</span>
          <input
            type="color"
            name="accentColor"
            defaultValue={guide?.accentColor ?? '#E5484D'}
            className={g.color}
          />
        </label>
      </div>

      <div className={styles.formRow}>
        <label className={styles.miniField}>
          <span className={styles.miniLabel}>ფასი ₾</span>
          <input
            name="price"
            defaultValue={minorToGel(guide?.priceMinor ?? null)}
            className={styles.input}
            inputMode="decimal"
            placeholder="პაკეტში შედის"
          />
          <span className={styles.miniLabel}>ცარიელი — პაკეტში შედის; თანხა — ცალკე იყიდება</span>
        </label>
        <label className={styles.miniField}>
          <span className={styles.miniLabel}>ვიდეოთეკის კატეგორია</span>
          <input
            name="videoCategorySlug"
            defaultValue={guide?.videoCategorySlug ?? ''}
            className={styles.input}
            placeholder="არასავალდებულო"
          />
        </label>
      </div>

      <label className={g.check}>
        <input type="checkbox" name="collapsible" defaultChecked={guide?.collapsible ?? false} />
        ჩამოსაშლელი სია — ჯერ მხოლოდ სათაურები ჩანს
      </label>

      {!!guide && (
        <label className={g.check}>
          <input type="checkbox" name="isPublished" defaultChecked={guide.isPublished} />
          გამოქვეყნებულია — მშობლებს უჩანს
        </label>
      )}

      {!!state.error && <p className={styles.actionError}>{state.error}</p>}
      {!!state.notice && <p className={styles.actionNotice}>{state.notice}</p>}

      <div className={styles.confirmRow}>
        {!!onDone && (
          <button type="button" className={styles.outlineButton} onClick={onDone}>
            გაუქმება
          </button>
        )}
        <button type="submit" className="btn btn-primary" disabled={pending}>
          {pending ? 'ინახება…' : guide ? 'შენახვა' : 'შექმნა'}
        </button>
      </div>
    </form>
  );
}

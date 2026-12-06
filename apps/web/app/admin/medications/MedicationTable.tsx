'use client';

import { Fragment, useActionState, useState, useTransition } from 'react';
import { searchMedications, type CalculatorTexts, type Medication } from '@/lib/medications';
import { deleteMedication, setMedicationActive, type MedicationState } from './actions';
import { DoseTable } from './DoseTable';
import { MedicationForm } from './MedicationForm';
import styles from '../admin.module.css';

const span = (min: number | null, max: number | null, unit: string) =>
  min === null ? '—' : min === max ? `${min} ${unit}` : `${min}–${max} ${unit}`;

function rule(m: Medication): string {
  if (m.dosingType === 'PER_KG') return span(m.mgPerKgMin, m.mgPerKgMax, 'მგ/კგ');
  return (m.ageBands ?? []).map((b) => `${b.untilMonths} თვემდე: ${b.mg} მგ`).join('; ') || '—';
}

/** სერვერის მოთხოვნა სრულ ჩანაწერს ითხოვს — ცხრილიდან ჩართვა/გამორთვისთვის. */
function toInput(m: Medication) {
  return {
    id: m.id,
    slug: m.slug,
    name: m.name,
    dosingType: m.dosingType,
    mgPerKgMin: m.mgPerKgMin ?? undefined,
    mgPerKgMax: m.mgPerKgMax ?? undefined,
    ageBands: m.ageBands ?? undefined,
    intervalHoursMin: m.intervalHoursMin,
    intervalHoursMax: m.intervalHoursMax,
    maxDailyMg: m.maxDailyMg,
    minAgeMonths: m.minAgeMonths,
    minWeightKg: m.minWeightKg,
    concentrations: m.concentrations,
    note: m.note ?? undefined,
    sortOrder: m.sortOrder ?? 0,
  };
}

function Details({ medication, texts }: { medication: Medication; texts: CalculatorTexts }) {
  const [deleteState, deleteAction, deleting] = useActionState<MedicationState, FormData>(deleteMedication, {});
  const [confirming, setConfirming] = useState(false);
  const [toggleState, setToggleState] = useState<MedicationState>({});
  const [pending, start] = useTransition();
  const active = medication.isActive !== false;

  return (
    <div className={styles.medDetails}>
      <div className={styles.confirmRow}>
        <button
          type="button"
          className={styles.outlineButton}
          disabled={pending}
          onClick={() => start(async () => setToggleState(await setMedicationActive(toInput(medication), !active)))}
        >
          {active ? 'კალკულატორიდან დამალვა' : 'კალკულატორში ჩართვა'}
        </button>
        {!confirming ? (
          <button type="button" className={styles.purgeLink} onClick={() => setConfirming(true)}>
            წამლის წაშლა
          </button>
        ) : (
          <form action={deleteAction} className={styles.confirmRow}>
            <span className={styles.confirmText}>ნამდვილად წავშალოთ „{medication.name}"?</span>
            <input type="hidden" name="id" value={medication.id} />
            <button type="button" className={styles.outlineButton} onClick={() => setConfirming(false)}>
              გაუქმება
            </button>
            <button type="submit" className={styles.dangerButton} disabled={deleting}>
              {deleting ? 'იშლება…' : 'დიახ, წაშალე'}
            </button>
          </form>
        )}
      </div>
      {!!toggleState.error && <p className={styles.actionError}>{toggleState.error}</p>}
      {!!deleteState.error && <p className={styles.actionError}>{deleteState.error}</p>}

      <DoseTable medication={medication} texts={texts} />

      <h4 className={styles.medDetailsTitle}>ყველა მონაცემის რედაქტირება</h4>
      <MedicationForm key={JSON.stringify(medication)} medication={medication} />
    </div>
  );
}

/**
 * წამლების ცხრილი — ყველა მონაცემი ერთად, რითაც კალკულატორი ითვლის.
 *
 * სტრიქონზე დაჭერით იშლება: რას აჩვენებს კალკულატორი ყველა წონაზე,
 * სრული რედაქტირება, დამალვა და წაშლა.
 */
export function MedicationTable({ medications, texts }: { medications: Medication[]; texts: CalculatorTexts }) {
  const [open, setOpen] = useState(true);
  const [query, setQuery] = useState('');
  const [expanded, setExpanded] = useState<string | null>(null);

  const found = searchMedications(medications, query);
  const visible = open || !!query.trim();
  const columns = 10;

  return (
    <section className={styles.medList}>
      <div className={styles.medListBar}>
        <button
          type="button"
          className={styles.medListToggle}
          aria-expanded={visible}
          onClick={() => setOpen(!open)}
        >
          <span>ყველა წამალი ({medications.length})</span>
          <span className={styles.chevron} aria-hidden>
            {visible ? '▴ აკეცვა' : '▾ გაშლა'}
          </span>
        </button>
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="წამლის ძებნა"
          className={`${styles.input} ${styles.medSearch}`}
        />
      </div>

      {visible && (
        <div className={styles.tableScroll}>
          <table className={`${styles.dataTable} ${styles.medTable}`}>
            <thead>
              <tr>
                <th>#</th>
                <th>წამალი</th>
                <th>დოზა</th>
                <th>ინტერვალი</th>
                <th>დღეში მაქს.</th>
                <th>მინ. ასაკი</th>
                <th>მინ. წონა</th>
                <th>კონცენტრაციები</th>
                <th>შენიშვნა</th>
                <th>სტატუსი</th>
              </tr>
            </thead>
            <tbody>
              {!found.length && (
                <tr>
                  <td colSpan={columns}>ვერაფერი მოიძებნა.</td>
                </tr>
              )}
              {found.map((m) => {
                const isOpen = expanded === m.id;
                return (
                  <Fragment key={m.id}>
                    <tr
                      className={`${styles.medTableRow} ${isOpen ? styles.medTableRowOpen : ''}`}
                      onClick={() => setExpanded(isOpen ? null : m.id)}
                      tabIndex={0}
                      aria-expanded={isOpen}
                      onKeyDown={(e) => e.key === 'Enter' && setExpanded(isOpen ? null : m.id)}
                    >
                      <td>{m.sortOrder ?? 0}</td>
                      <td>
                        <strong>{m.name}</strong> <span className={styles.chevron}>{isOpen ? '▴' : '▾'}</span>
                      </td>
                      <td>{rule(m)}</td>
                      <td>{span(m.intervalHoursMin, m.intervalHoursMax, 'სთ')}</td>
                      <td>{m.maxDailyMg} მგ</td>
                      <td>{m.minAgeMonths} თვე</td>
                      <td>{m.minWeightKg} კგ</td>
                      <td>{m.concentrations.map((c) => c.label).join('; ')}</td>
                      <td className={styles.noteCell}>{m.note ?? ''}</td>
                      <td>
                        <span className={m.isActive !== false ? styles.badgeActive : styles.badgeOff}>
                          {m.isActive !== false ? 'ჩანს' : 'დამალული'}
                        </span>
                      </td>
                    </tr>
                    {isOpen && (
                      <tr className={styles.medTableDetails}>
                        <td colSpan={columns}>
                          <Details medication={m} texts={texts} />
                        </td>
                      </tr>
                    )}
                  </Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

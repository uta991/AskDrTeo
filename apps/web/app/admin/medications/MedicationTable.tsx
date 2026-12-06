'use client';

import { Fragment, type MouseEvent, useActionState, useState, useTransition } from 'react';
import { searchMedications, type CalculatorTexts, type Medication } from '@/lib/medications';
import { deleteMedication, saveMedication, setMedicationActive, type MedicationState } from './actions';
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

      <h4 className={styles.medDetailsTitle}>სრული რედაქტირება — კონცენტრაციები და ასაკობრივი დოზები</h4>
      <MedicationForm key={JSON.stringify(medication)} medication={medication} />

      <DoseTable medication={medication} texts={texts} />
    </div>
  );
}

/** უჯრის რიცხვი; მძიმეც მიიღება. */
function num(value: string): number | undefined {
  const raw = value.trim().replace(',', '.');
  if (!raw) return undefined;
  const parsed = Number(raw);
  return Number.isFinite(parsed) ? parsed : undefined;
}

const text = (value: number | null | undefined) => (value === null || value === undefined ? '' : String(value));

type Draft = Record<
  'sortOrder' | 'name' | 'mgPerKgMin' | 'mgPerKgMax' | 'intervalHoursMin' | 'intervalHoursMax'
  | 'maxDailyMg' | 'minAgeMonths' | 'minWeightKg' | 'note',
  string
> & { isActive: boolean };

const draftOf = (m: Medication): Draft => ({
  sortOrder: text(m.sortOrder ?? 0),
  name: m.name,
  mgPerKgMin: text(m.mgPerKgMin),
  mgPerKgMax: text(m.mgPerKgMax),
  intervalHoursMin: text(m.intervalHoursMin),
  intervalHoursMax: text(m.intervalHoursMax),
  maxDailyMg: text(m.maxDailyMg),
  minAgeMonths: text(m.minAgeMonths),
  minWeightKg: text(m.minWeightKg),
  note: m.note ?? '',
  isActive: m.isActive !== false,
});

/**
 * ცხრილის სტრიქონი — უჯრებში პირდაპირ იწერება, როგორც Excel-ში.
 *
 * შეცვლილი სტრიქონი ყვითლდება და „შენახვა" ჩნდება. კონცენტრაციები და
 * ასაკობრივი საფეხურები რამდენიმე ჩანაწერია — ისინი ▾-ით გაშლილ
 * ფორმაში იცვლება.
 */
function EditableRow({
  medication: m,
  isOpen,
  onToggle,
}: {
  medication: Medication;
  isOpen: boolean;
  onToggle: () => void;
}) {
  const [draft, setDraft] = useState<Draft>(() => draftOf(m));
  const [state, setState] = useState<MedicationState>({});
  const [pending, start] = useTransition();
  const original = draftOf(m);
  const dirty = JSON.stringify(draft) !== JSON.stringify(original);
  const perKg = m.dosingType === 'PER_KG';

  const change = (key: Exclude<keyof Draft, 'isActive'>, value: string) => {
    setState({});
    setDraft((prev) => ({ ...prev, [key]: value }));
  };

  /** უჯრა ჩვეულებრივ ტექსტად ჩანს; სიგანე შიგთავსს მიჰყვება. */
  const cell = (key: Exclude<keyof Draft, 'isActive' | 'note'>, minChars: number) => {
    const length = Math.max(draft[key].length, minChars);
    const georgian = /[ა-ჰ]/.test(draft[key]);
    return (
      <input
        value={draft[key]}
        aria-label={key}
        inputMode={key === 'name' ? 'text' : 'decimal'}
        onChange={(event) => change(key, event.target.value)}
        onKeyDown={(event) => event.key === 'Enter' && dirty && save()}
        className={styles.cellInput}
        style={{ width: `calc(${length * (georgian ? 1.2 : 1)}ch + 10px)` }}
      />
    );
  };

  const save = () => {
    const iMin = num(draft.intervalHoursMin);
    const iMax = num(draft.intervalHoursMax) ?? iMin;
    const kMin = num(draft.mgPerKgMin);
    const kMax = num(draft.mgPerKgMax) ?? kMin;
    const daily = num(draft.maxDailyMg);

    const problem = !draft.name.trim()
      ? 'ჩაწერეთ სახელი'
      : perKg && (!kMin || !kMax || kMin > kMax)
        ? 'მგ/კგ: მინიმუმი და მაქსიმუმი (მინ. ≤ მაქს.)'
        : !iMin || !iMax || !Number.isInteger(iMin) || !Number.isInteger(iMax) || iMin > iMax
          ? 'ინტერვალი: მთელი საათები (მინ. ≤ მაქს.)'
          : !daily || daily <= 0
            ? 'დღეში მაქსიმუმი მგ-ში'
            : null;
    if (problem) {
      setState({ error: problem });
      return;
    }

    start(async () => {
      setState(
        await saveMedication({
          ...toInput(m),
          name: draft.name.trim(),
          sortOrder: num(draft.sortOrder) ?? 0,
          mgPerKgMin: perKg ? kMin : undefined,
          mgPerKgMax: perKg ? kMax : undefined,
          intervalHoursMin: iMin!,
          intervalHoursMax: iMax!,
          maxDailyMg: daily!,
          minAgeMonths: num(draft.minAgeMonths) ?? 0,
          minWeightKg: num(draft.minWeightKg) ?? 0,
          note: draft.note.trim() || undefined,
          // ერთი მოთხოვნით — ცალკე გაგზავნა ახლად შენახულს ძველით გადაწერდა
          isActive: draft.isActive,
        }),
      );
    });
  };

  // სტრიქონზე დაჭერა (არა ველზე) დეტალებს შლის — როგორც ადრე
  const toggleFromRow = (event: MouseEvent) => {
    const target = event.target as HTMLElement;
    if (target.closest('input, button, label')) return;
    onToggle();
  };

  return (
    <>
      <tr
        className={`${styles.medTableRow} ${dirty ? styles.dirtyRow : ''} ${isOpen ? styles.medTableRowOpen : ''}`}
        onClick={toggleFromRow}
      >
        <td>{cell('sortOrder', 1)}</td>
        <td>
          <span className={styles.cellPair}>
            <strong>{cell('name', 4)}</strong>
            <button type="button" className={styles.chevronButton} aria-expanded={isOpen} onClick={onToggle}>
              {isOpen ? '▴' : '▾'}
            </button>
          </span>
        </td>
        <td>
          {perKg ? (
            <span className={styles.cellPair}>
              {cell('mgPerKgMin', 1)}–{cell('mgPerKgMax', 1)} მგ/კგ
            </span>
          ) : (
            rule(m)
          )}
        </td>
        <td>
          <span className={styles.cellPair}>
            {cell('intervalHoursMin', 1)}–{cell('intervalHoursMax', 1)} სთ
          </span>
        </td>
        <td>
          <span className={styles.cellPair}>{cell('maxDailyMg', 1)} მგ</span>
        </td>
        <td>
          <span className={styles.cellPair}>{cell('minAgeMonths', 1)} თვე</span>
        </td>
        <td>
          <span className={styles.cellPair}>{cell('minWeightKg', 1)} კგ</span>
        </td>
        <td>{m.concentrations.map((c) => c.label).join('; ')}</td>
        <td className={styles.noteCell}>
          <textarea
            value={draft.note}
            aria-label="note"
            placeholder="შენიშვნა"
            rows={Math.max(1, Math.ceil(draft.note.length / 18))}
            onChange={(event) => change('note', event.target.value)}
            className={`${styles.cellInput} ${styles.cellArea}`}
          />
        </td>
        <td>
          <button
            type="button"
            title="დააჭირეთ შესაცვლელად"
            className={draft.isActive ? styles.badgeActive : styles.badgeOff}
            onClick={() => setDraft((prev) => ({ ...prev, isActive: !prev.isActive }))}
          >
            {draft.isActive ? 'ჩანს' : 'დამალული'}
          </button>
        </td>
      </tr>
      {(dirty || !!state.error) && (
        <tr className={styles.dirtyRow}>
          <td colSpan={10}>
            <div className={styles.saveBar}>
              <button type="button" className={styles.cellSave} disabled={pending || !dirty} onClick={save}>
                {pending ? 'ინახება…' : 'ცვლილების შენახვა'}
              </button>
              <button
                type="button"
                className={styles.cellLink}
                disabled={pending}
                onClick={() => {
                  setDraft(original);
                  setState({});
                }}
              >
                გაუქმება
              </button>
              {!!state.error && <span className={styles.fieldError}>{state.error}</span>}
            </div>
          </td>
        </tr>
      )}
    </>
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
                    <EditableRow
                      key={JSON.stringify(m)}
                      medication={m}
                      isOpen={isOpen}
                      onToggle={() => setExpanded(isOpen ? null : m.id)}
                    />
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

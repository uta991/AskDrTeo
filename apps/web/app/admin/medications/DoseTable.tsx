'use client';

import { useState, useTransition } from 'react';
import { calculateDose, type CalculatorTexts, type Medication } from '@/lib/medications';
import { saveMedication, type MedicationState } from './actions';
import { toInput } from './medicationInput';
import styles from '../admin.module.css';

const WEIGHTS = [3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 14, 16, 18, 20, 22, 25, 28, 30, 35, 40, 50];

const range = (min?: number, max?: number) =>
  min === undefined ? '—' : min === max ? String(min) : `${min}–${max}`;

const round = (value: number, digits = 2) => Math.round(value * 10 ** digits) / 10 ** digits;

/** „5–7.5", „5-7,5" ან „6" → [მინ, მაქს]. არასწორი — null. */
function parseRange(raw: string): [number, number] | null {
  const parts = raw
    .replace(/,/g, '.')
    .split(/\s*[–—-]\s*/)
    .map((part) => Number(part.trim()))
    .filter((value, index, all) => all.length <= 2 && value > 0 && Number.isFinite(value));
  if (!parts.length || parts.length > 2) return null;
  const [min, max = min] = parts;
  return min <= max ? [min, max] : null;
}

/**
 * უჯრა — ჩვეულებრივ ტექსტად ჩანს, დაჭერით იწერება. Enter ან ველიდან
 * გასვლა ცვლილებას იღებს, Escape აუქმებს.
 */
function EditCell({ value, onCommit }: { value: string; onCommit: (raw: string) => string | null }) {
  const [editing, setEditing] = useState(false);
  const [raw, setRaw] = useState(value);
  const [error, setError] = useState<string | null>(null);

  if (!editing) {
    return (
      <button
        type="button"
        className={styles.doseCell}
        title="დააჭირეთ შესაცვლელად"
        onClick={() => {
          setRaw(value);
          setError(null);
          setEditing(true);
        }}
      >
        {value}
      </button>
    );
  }

  const commit = () => {
    if (raw.trim() === value) return setEditing(false);
    const problem = onCommit(raw);
    if (problem) setError(problem);
    else setEditing(false);
  };

  return (
    <span className={styles.doseEdit}>
      <input
        autoFocus
        value={raw}
        inputMode="decimal"
        onChange={(event) => setRaw(event.target.value)}
        onBlur={commit}
        onKeyDown={(event) => {
          if (event.key === 'Enter') commit();
          if (event.key === 'Escape') setEditing(false);
        }}
        className={`${styles.cellInput} ${styles.doseInput}`}
      />
      {!!error && <span className={styles.fieldError}>{error}</span>}
    </span>
  );
}

/** რა შეიცვალა ფორმულაში — ადმინი შენახვამდე ხედავს. */
function changes(before: Medication, after: Medication): string[] {
  const list: string[] = [];
  if (before.mgPerKgMin !== after.mgPerKgMin || before.mgPerKgMax !== after.mgPerKgMax) {
    list.push(
      `მგ/კგ: ${range(before.mgPerKgMin ?? undefined, before.mgPerKgMax ?? undefined)} → ${range(after.mgPerKgMin ?? undefined, after.mgPerKgMax ?? undefined)}`,
    );
  }
  (after.ageBands ?? []).forEach((band, i) => {
    const old = before.ageBands?.[i];
    if (old && old.mg !== band.mg) list.push(`${band.label}: ${old.mg} → ${band.mg} მგ`);
  });
  if (before.intervalHoursMax !== after.intervalHoursMax || before.intervalHoursMin !== after.intervalHoursMin) {
    list.push(
      `ინტერვალი: ${range(before.intervalHoursMin, before.intervalHoursMax)} → ${range(after.intervalHoursMin, after.intervalHoursMax)} სთ`,
    );
  }
  if (before.maxDailyMg !== after.maxDailyMg) list.push(`დღეში მაქს.: ${before.maxDailyMg} → ${after.maxDailyMg} მგ`);
  return list;
}

/**
 * რას აჩვენებს კალკულატორი ამ წამალზე — ყველა წონაზე ან ასაკზე ერთად.
 *
 * უჯრის შეცვლა ფორმულას ცვლის: 12 კგ-ზე 120 მგ → 10 მგ/კგ, და მთელი
 * ცხრილი მაშინვე თავიდან ითვლება. შენახვამდე ჩანს, რა შეიცვალა.
 */
export function DoseTable({ medication, texts }: { medication: Medication; texts: CalculatorTexts }) {
  const perKg = medication.dosingType === 'PER_KG';
  const [draft, setDraft] = useState<Medication>(medication);
  const [age, setAge] = useState(String(Math.max(medication.minAgeMonths, 12)));
  const [weight, setWeight] = useState(String(Math.max(medication.minWeightKg, 12)));
  const [state, setState] = useState<MedicationState>({});
  const [pending, start] = useTransition();

  const pending_ = changes(medication, draft);
  const dirty = pending_.length > 0;

  const rows = perKg
    ? WEIGHTS.map((kg) => ({ key: `${kg}`, label: `${kg} კგ`, kg, months: Number(age) || 0, band: -1 }))
    : (draft.ageBands ?? []).map((band, index, bands) => {
        const from = index ? bands[index - 1].untilMonths : 0;
        return {
          key: `${band.untilMonths}`,
          label: `${from}–${band.untilMonths - 1} თვე`,
          kg: Number(weight.replace(',', '.')) || 0,
          months: Math.max(from, band.untilMonths - 1),
          band: index,
        };
      });

  /** ახალი ერთჯერადი დოზა (მგ) ამ სტრიქონზე → ფორმულის შესწორება. */
  const setDoseMg = (row: (typeof rows)[number], minMg: number, maxMg: number) => {
    setState({});
    if (perKg) {
      setDraft((prev) => ({ ...prev, mgPerKgMin: round(minMg / row.kg, 3), mgPerKgMax: round(maxMg / row.kg, 3) }));
    } else {
      setDraft((prev) => ({
        ...prev,
        ageBands: (prev.ageBands ?? []).map((b, i) => (i === row.band ? { ...b, mg: round(maxMg, 3) } : b)),
      }));
    }
  };

  return (
    <div className={styles.doseTableBox}>
      <div className={styles.doseTableHead}>
        <strong>რას აჩვენებს კალკულატორი</strong>
        <label className={styles.inlineField}>
          {perKg ? 'ასაკი (თვე):' : 'წონა (კგ):'}
          <input
            value={perKg ? age : weight}
            onChange={(e) => (perKg ? setAge(e.target.value) : setWeight(e.target.value))}
            inputMode="decimal"
            className={styles.inlineInput}
          />
        </label>
      </div>
      <p className={styles.miniLabel}>
        რიცხვზე დაჭერით შეცვლით — ფორმულა შესაბამისად შეიცვლება და მთელი ცხრილი თავიდან დაითვლება.
      </p>

      {(dirty || !!state.error || !!state.notice) && (
        <div className={styles.doseSaveBar}>
          {dirty && (
            <>
              <span>
                <strong>ცვლილება:</strong> {pending_.join(' · ')}
              </span>
              <button
                type="button"
                className={styles.cellSave}
                disabled={pending}
                onClick={() =>
                  start(async () => {
                    const result = await saveMedication(toInput(draft));
                    setState(result);
                  })
                }
              >
                {pending ? 'ინახება…' : 'ფორმულის შენახვა'}
              </button>
              <button
                type="button"
                className={styles.cellLink}
                disabled={pending}
                onClick={() => {
                  setDraft(medication);
                  setState({});
                }}
              >
                გაუქმება
              </button>
            </>
          )}
          {!!state.error && <span className={styles.fieldError}>{state.error}</span>}
          {!dirty && !!state.notice && <span className={styles.actionNotice}>✓ {state.notice}</span>}
        </div>
      )}

      <div className={styles.tableScroll}>
        <table className={styles.dataTable}>
          <thead>
            <tr>
              <th>{perKg ? 'წონა' : 'ასაკი'}</th>
              <th>ერთჯერადი, მგ</th>
              {draft.concentrations.map((c) => (
                <th key={c.label}>{c.label}, მლ</th>
              ))}
              <th>დღეში</th>
              <th>შენიშვნა</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => {
              const results = draft.concentrations.length
                ? draft.concentrations.map((c) => calculateDose(draft, row.kg, row.months, c, texts))
                : [calculateDose(draft, row.kg, row.months, undefined, texts)];
              const first = results[0];

              if ('blocked' in first) {
                return (
                  <tr key={row.key} className={styles.blockedRow}>
                    <td>{row.label}</td>
                    <td colSpan={draft.concentrations.length + 3}>{first.blocked}</td>
                  </tr>
                );
              }

              return (
                <tr key={row.key} className={first.cappedBySingleLimit ? styles.cappedRow : undefined}>
                  <td>{row.label}</td>
                  <td>
                    <EditCell
                      value={range(first.singleMgMin, first.singleMgMax)}
                      onCommit={(raw) => {
                        const parsed = parseRange(raw);
                        if (!parsed) return 'მაგ. 120 ან 100–150';
                        setDoseMg(row, parsed[0], parsed[1]);
                        return null;
                      }}
                    />
                  </td>
                  {results.map((r, i) => {
                    const c = draft.concentrations[i];
                    return (
                      <td key={i}>
                        {'blocked' in r ? (
                          '—'
                        ) : (
                          <EditCell
                            value={range(r.singleMlMin, r.singleMlMax)}
                            onCommit={(raw) => {
                              const parsed = parseRange(raw);
                              if (!parsed) return 'მაგ. 5 ან 4–6';
                              // მლ → მგ ამ კონცენტრაციით
                              setDoseMg(row, (parsed[0] * c.mg) / c.ml, (parsed[1] * c.mg) / c.ml);
                              return null;
                            }}
                          />
                        )}
                      </td>
                    );
                  })}
                  <td className={styles.doseDaily}>
                    <EditCell
                      value={`${first.dosesPerDay}-ჯერ`}
                      onCommit={(raw) => {
                        const times = Number(raw.replace(/[^\d]/g, ''));
                        if (!times || times > 24 || 24 % times) return 'დღეში: 1, 2, 3, 4, 6, 8, 12 ან 24-ჯერ';
                        setState({});
                        setDraft((prev) => ({ ...prev, intervalHoursMin: 24 / times, intervalHoursMax: 24 / times }));
                        return null;
                      }}
                    />
                    , მაქს.{' '}
                    <EditCell
                      value={`${first.dailyMaxMg}`}
                      onCommit={(raw) => {
                        const mg = Number(raw.replace(',', '.').replace(/[^\d.]/g, ''));
                        if (!mg || mg <= 0) return 'დღიური მაქსიმუმი მგ-ში';
                        setState({});
                        setDraft((prev) => ({ ...prev, maxDailyMg: mg }));
                        return null;
                      }}
                    />{' '}
                    მგ
                  </td>
                  <td>{first.warnings.join(' ') || first.bandLabel || ''}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

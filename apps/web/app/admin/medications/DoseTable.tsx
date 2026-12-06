'use client';

import { useEffect, useState, useTransition } from 'react';
import {
  calculateDose,
  concentrationLabel,
  isLiquid,
  MEDICATION_FORMS,
  type CalculatorTexts,
  type Medication,
  type MedicationForm,
} from '@/lib/medications';
import { saveMedication, type MedicationState } from './actions';
import { toInput } from './medicationInput';
import styles from '../admin.module.css';

const WEIGHTS = [3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 14, 16, 18, 20, 22, 25, 28, 30, 35, 40, 50];

const range = (min?: number, max?: number) => (min === undefined ? '—' : min === max ? String(min) : `${min}–${max}`);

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

type Conc = Medication['concentrations'][number];

/** სიროფი / აბი / სანთელი */
function FormSelect({ value, onChange }: { value: MedicationForm; onChange: (form: MedicationForm) => void }) {
  return (
    <select
      value={value}
      aria-label="ფორმა"
      onChange={(e) => onChange(e.target.value as MedicationForm)}
      className={`${styles.cellInput} ${styles.formulaInput}`}
    >
      {MEDICATION_FORMS.map((f) => (
        <option key={f.value} value={f.value}>
          {f.label}
        </option>
      ))}
    </select>
  );
}

/** არსებული კონცენტრაცია — ველები იცვლება, ✕ შლის. */
function ConcRow({
  item,
  canRemove,
  onChange,
  onRemove,
}: {
  item: Conc;
  canRemove: boolean;
  onChange: (patch: Partial<Conc>) => void;
  onRemove: () => void;
}) {
  const [mg, setMg] = useState(String(item.mg));
  const [ml, setMl] = useState(String(item.ml));

  // სტრიქონის წაშლისას ქვემოთ მყოფი ამ ადგილას გადმოდის
  useEffect(() => setMg(String(item.mg)), [item.mg]);
  useEffect(() => setMl(String(item.ml)), [item.ml]);

  const commit = (raw: string, key: 'mg' | 'ml', reset: () => void) => {
    const value = Number(raw.trim().replace(',', '.'));
    if (!Number.isFinite(value) || value <= 0) return reset();
    if (value === item[key]) return;
    // აღწერაში ძველი რიცხვი ახლით იცვლება — „120 მგ" 125-ზე „125 მგ" ხდება,
    // თორემ მშობელი ერთს წაიკითხავდა, კალკულატორი კი მეორეთი დათვლიდა
    const unit = key === 'mg' ? 'მგ' : 'მლ';
    const label = item.label.replace(new RegExp(`(^|[^\\d.,])${item[key]}(\\s*${unit})`), `$1${value}$2`);
    onChange({ [key]: value, label });
  };

  const liquid = isLiquid(item);

  return (
    <div className={styles.concRow}>
      <FormSelect
        value={item.form ?? 'SYRUP'}
        onChange={(form) => {
          // აბსა და სანთელში მგ ერთ ცალზეა — მლ აღარ გამოიყენება
          const ml = isLiquid({ form }) ? (liquid ? item.ml : 5) : 1;
          onChange({ form, ml, label: concentrationLabel(form, item.mg, ml) });
        }}
      />
      <input
        value={item.label}
        aria-label="აღწერა"
        onChange={(e) => onChange({ label: e.target.value })}
        className={`${styles.cellInput} ${styles.concLabel}`}
      />
      <input
        value={mg}
        aria-label="მგ"
        inputMode="decimal"
        onChange={(e) => setMg(e.target.value)}
        onBlur={() => commit(mg, 'mg', () => setMg(String(item.mg)))}
        className={`${styles.cellInput} ${styles.concNumber}`}
      />
      {liquid ? (
        <>
          <span className={styles.cellUnit}>მგ /</span>
          <input
            value={ml}
            aria-label="მლ"
            inputMode="decimal"
            onChange={(e) => setMl(e.target.value)}
            onBlur={() => commit(ml, 'ml', () => setMl(String(item.ml)))}
            className={`${styles.cellInput} ${styles.concNumber}`}
          />
          <span className={styles.cellUnit}>მლ</span>
        </>
      ) : (
        <span className={styles.cellUnit}>მგ ერთ ცალში</span>
      )}
      <button
        type="button"
        className={styles.removeRow}
        title={canRemove ? 'წაშლა' : 'ბოლო კონცენტრაციას ვერ წაშლით'}
        disabled={!canRemove}
        onClick={onRemove}
      >
        ✕
      </button>
    </div>
  );
}

/**
 * კონცენტრაციები — რა იყიდება საქართველოში.
 *
 * რომელიც აქ აღარ იშოვება, იშლება; ახალი ემატება. მშობელი
 * კალკულატორში მხოლოდ ამ სიიდან ირჩევს და მლ ზუსტად ამით ითვლება.
 */
function Concentrations({
  items,
  onChange,
}: {
  items: Medication['concentrations'];
  onChange: (next: Medication['concentrations']) => void;
}) {
  const [mg, setMg] = useState('');
  const [ml, setMl] = useState('');
  const [label, setLabel] = useState('');
  const [form, setForm] = useState<MedicationForm>('SYRUP');
  const [error, setError] = useState<string | null>(null);
  const liquid = isLiquid({ form });

  const number = (raw: string) => {
    const value = Number(raw.trim().replace(',', '.'));
    return Number.isFinite(value) && value > 0 ? value : null;
  };

  const update = (index: number, patch: Partial<Medication['concentrations'][number]>) =>
    onChange(items.map((item, i) => (i === index ? { ...item, ...patch } : item)));

  const add = () => {
    const mgValue = number(mg);
    const mlValue = liquid ? number(ml) : 1;
    if (!mgValue || !mlValue) {
      return setError(liquid ? 'ჩაწერეთ მგ და მლ, მაგ. 120 და 5' : 'ჩაწერეთ რამდენი მგ-ია ერთ ცალში, მაგ. 125');
    }
    const finalLabel = label.trim() || concentrationLabel(form, mgValue, mlValue);
    if (items.some((c) => c.label === finalLabel)) return setError('ასეთი უკვე არის');
    onChange([...items, { label: finalLabel, mg: mgValue, ml: mlValue, form }]);
    setMg('');
    setMl('');
    setLabel('');
    setError(null);
  };

  return (
    <div className={styles.concBox}>
      <strong className={styles.concTitle}>
        ფორმები და კონცენტრაციები — სიროფი, აბი, სანთელი (რაც საქართველოში იყიდება)
      </strong>
      {items.map((c, index) => (
        <ConcRow
          key={index}
          item={c}
          canRemove={items.length > 1}
          onChange={(patch) => update(index, patch)}
          onRemove={() => onChange(items.filter((_, i) => i !== index))}
        />
      ))}

      <div className={styles.concRow}>
        <FormSelect value={form} onChange={setForm} />
        <input
          value={label}
          onChange={(e) => setLabel(e.target.value)}
          placeholder={`ახალი, მაგ. ${concentrationLabel(form, mg || (liquid ? '120' : '125'), ml || '5')}`}
          className={`${styles.cellInput} ${styles.concLabel} ${styles.concNew}`}
        />
        <input
          value={mg}
          onChange={(e) => setMg(e.target.value)}
          placeholder="მგ"
          inputMode="decimal"
          className={`${styles.cellInput} ${styles.concNumber} ${styles.concNew}`}
        />
        {liquid ? (
          <>
            <span className={styles.cellUnit}>მგ /</span>
            <input
              value={ml}
              onChange={(e) => setMl(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && add()}
              placeholder="მლ"
              inputMode="decimal"
              className={`${styles.cellInput} ${styles.concNumber} ${styles.concNew}`}
            />
            <span className={styles.cellUnit}>მლ</span>
          </>
        ) : (
          <span className={styles.cellUnit}>მგ ერთ ცალში</span>
        )}
        <button type="button" className={styles.addRow} onClick={add}>
          + დამატება
        </button>
      </div>
      {!!error && <span className={styles.fieldError}>{error}</span>}
    </div>
  );
}

const TIMES = [1, 2, 3, 4, 6, 8, 12, 24];

/**
 * ფორმულა — ადმინი თვითონ წერს ისე, როგორც ექიმი ამბობს:
 * „10–15 მგ 1 კგ-ზე, ყოველ 6 საათში ერთხელ (დღეში 4-ჯერ)".
 * 10 კგ-ზე ეს 100–150 მგ-ს იძლევა. ქვემოთ ცხრილი მაშინვე თავიდან ითვლება.
 */
function Formula({ draft, onChange }: { draft: Medication; onChange: (patch: Partial<Medication>) => void }) {
  const doseText = () => range(round(draft.mgPerKgMin ?? 0, 3), round(draft.mgPerKgMax ?? 0, 3));
  const hoursText = () => range(draft.intervalHoursMin, draft.intervalHoursMax);
  const timesText = () => {
    const most = Math.max(1, Math.floor(24 / draft.intervalHoursMin));
    const least = Math.max(1, Math.floor(24 / draft.intervalHoursMax));
    return range(least, most);
  };

  const [dose, setDose] = useState(doseText);
  const [kg, setKg] = useState('1');
  const [hours, setHours] = useState(hoursText);
  const [times, setTimes] = useState(timesText);
  const [error, setError] = useState<string | null>(null);

  // ცხრილიდან შეცვლისას ველები ახლდება
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => setDose(doseText()), [draft.mgPerKgMin, draft.mgPerKgMax]);
  useEffect(() => {
    setHours(hoursText());
    setTimes(timesText());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draft.intervalHoursMin, draft.intervalHoursMax]);

  /** მგ და კგ → ერთჯერადი მგ/კგ */
  const applyDose = () => {
    const mg = parseRange(dose);
    const perKg = Number(kg.replace(',', '.'));
    if (!mg) return setError('რამდენი მგ — მაგ. 15 ან 10–15');
    if (!Number.isFinite(perKg) || perKg <= 0) return setError('რამდენ კგ-ზე — მაგ. 1');
    setError(null);
    setKg('1');
    onChange({
      mgPerKgMin: round(mg[0] / perKg, 3),
      mgPerKgMax: round(mg[1] / perKg, 3),
    });
  };

  /** ყოველ N საათში */
  const applyHours = () => {
    const h = parseRange(hours);
    if (!h || h.some((x) => !Number.isInteger(x) || x > 72)) {
      return setError('რამდენ საათში ერთხელ — მთელი რიცხვი, მაგ. 6 ან 6–8');
    }
    setError(null);
    onChange({ intervalHoursMin: h[0], intervalHoursMax: h[1] });
  };

  /** დღეში N-ჯერ → ინტერვალი 24 ÷ N */
  const applyTimes = () => {
    const t = parseRange(times);
    if (!t || t.some((x) => !TIMES.includes(x))) {
      return setError('დღეში რამდენჯერ: 1, 2, 3, 4, 6, 8, 12 ან 24');
    }
    setError(null);
    // მეტჯერ მიღება = უფრო მოკლე ინტერვალი
    onChange({ intervalHoursMin: 24 / t[1], intervalHoursMax: 24 / t[0] });
  };

  const field = (value: string, set: (v: string) => void, apply: () => void, label: string) => (
    <input
      value={value}
      inputMode="decimal"
      aria-label={label}
      onChange={(e) => set(e.target.value)}
      onBlur={apply}
      onKeyDown={(e) => e.key === 'Enter' && apply()}
      className={`${styles.cellInput} ${styles.concNumber} ${styles.formulaInput}`}
    />
  );

  const byWeight = draft.dosingType === 'PER_KG';

  const example = (kgExample: number) =>
    range(round((draft.mgPerKgMin ?? 0) * kgExample, 1), round((draft.mgPerKgMax ?? 0) * kgExample, 1));

  return (
    <div className={styles.concBox}>
      <strong className={`${styles.concTitle} ${styles.formulaTitle}`}>ფორმულა</strong>
      <div className={styles.concRow}>
        <span>დოზა ითვლება:</span>
        <label className={styles.inlineField}>
          <input type="radio" checked={byWeight} onChange={() => onChange({ dosingType: 'PER_KG' })} />
          წონით (მგ კგ-ზე)
        </label>
        <label className={styles.inlineField}>
          <input type="radio" checked={!byWeight} onChange={() => onChange({ dosingType: 'BY_AGE' })} />
          ასაკით (ცხრილით)
        </label>
      </div>
      <div className={styles.concRow}>
        {byWeight ? (
          <>
            {field(dose, setDose, applyDose, 'რამდენი მგ')}
            <span>მგ</span>
            {field(kg, setKg, applyDose, 'რამდენ კგ-ზე')}
            <span>კგ-ზე,</span>
          </>
        ) : (
          <span>დოზა ასაკის მიხედვით — ქვემოთ ცხრილში იცვლება,</span>
        )}
        <span>ყოველ</span>
        {field(hours, setHours, applyHours, 'რამდენ საათში')}
        <span>საათში ერთხელ — ანუ დღეში</span>
        {field(times, setTimes, applyTimes, 'დღეში რამდენჯერ')}
        <span>-ჯერ</span>
      </div>
      {byWeight && (
        <span className={styles.miniLabel}>
          მაგალითად 10 კგ-ზე: {example(10)} მგ ერთ მიღებაზე · 20 კგ-ზე: {example(20)} მგ
        </span>
      )}

      {!!error && <span className={styles.fieldError}>{error}</span>}
    </div>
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
  if (before.dosingType !== after.dosingType) {
    list.push(`ითვლება: ${after.dosingType === 'PER_KG' ? 'წონით' : 'ასაკით'}`);
  }
  if (before.maxDailyMg !== after.maxDailyMg) list.push(`დღეში მაქს.: ${before.maxDailyMg} → ${after.maxDailyMg} მგ`);
  const label = (c: { label: string }) => c.label;
  const was = before.concentrations.map(label);
  const now = after.concentrations.map(label);
  const removed = was.filter((l) => !now.includes(l));
  const added = now.filter((l) => !was.includes(l));
  if (removed.length) list.push(`წაიშალა: ${removed.join(', ')}`);
  if (added.length) list.push(`დაემატა: ${added.join(', ')}`);
  if (
    !removed.length &&
    !added.length &&
    JSON.stringify(before.concentrations) !== JSON.stringify(after.concentrations)
  ) {
    list.push('კონცენტრაციები შეიცვალა');
  }
  return list;
}

/**
 * რას აჩვენებს კალკულატორი ამ წამალზე — ყველა წონაზე ან ასაკზე ერთად.
 *
 * უჯრის შეცვლა ფორმულას ცვლის: 12 კგ-ზე 120 მგ → 10 მგ/კგ, და მთელი
 * ცხრილი მაშინვე თავიდან ითვლება. შენახვამდე ჩანს, რა შეიცვალა.
 */
export function DoseTable({ medication, texts }: { medication: Medication; texts: CalculatorTexts }) {
  const [draft, setDraft] = useState<Medication>(medication);
  const perKg = draft.dosingType === 'PER_KG';
  const [age, setAge] = useState(String(Math.max(medication.minAgeMonths, 12)));
  const [weight, setWeight] = useState(String(Math.max(medication.minWeightKg, 12)));
  const [state, setState] = useState<MedicationState>({});
  const [pending, start] = useTransition();

  const pending_ = changes(medication, draft);
  const dirty = pending_.length > 0;

  const rows = perKg
    ? WEIGHTS.map((kg) => ({
        key: `${kg}`,
        label: `${kg} კგ`,
        kg,
        months: Number(age) || 0,
        band: -1,
      }))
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
      setDraft((prev) => ({
        ...prev,
        mgPerKgMin: round(minMg / row.kg, 3),
        mgPerKgMax: round(maxMg / row.kg, 3),
      }));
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
      <Formula
        draft={draft}
        onChange={(patch) => {
          setState({});
          setDraft((prev) => ({ ...prev, ...patch }));
        }}
      />
      <Concentrations
        items={draft.concentrations}
        onChange={(next) => {
          setState({});
          setDraft((prev) => ({ ...prev, concentrations: next }));
        }}
      />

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
                {pending ? 'ინახება…' : 'ცვლილების შენახვა'}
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
                <th key={c.label}>
                  {c.label}, {isLiquid(c) ? 'მლ' : 'ცალი'}
                </th>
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
                      value={`${first.dosesPerDayText}-ჯერ`}
                      onCommit={(raw) => {
                        const parsed = parseRange(raw.replace(/[^\d.,–—-]/g, ''));
                        if (!parsed || parsed.some((t) => !Number.isInteger(t) || t > 24 || 24 % t)) {
                          return 'დღეში: 1, 2, 3, 4, 6, 8, 12 ან 24-ჯერ (ან 3–4)';
                        }
                        setState({});
                        setDraft((prev) => ({
                          ...prev,
                          intervalHoursMin: 24 / parsed[1],
                          intervalHoursMax: 24 / parsed[0],
                        }));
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

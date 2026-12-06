'use client';

import { useEffect, useMemo, useState, useTransition } from 'react';
import {
  calculateDose,
  concentrationLabel,
  isLiquid,
  MEDICATION_FORMS,
  type Medication,
  type MedicationForm,
} from '@/lib/medications';
import { saveMedication, type MedicationInput, type MedicationState } from './actions';
import styles from '../admin.module.css';

/** რიცხვი ტექსტიდან; მძიმეც მიიღება. ცარიელი ან არასწორი — undefined. */
function num(value: string): number | undefined {
  const raw = value.trim().replace(',', '.');
  if (!raw) return undefined;
  const parsed = Number(raw);
  return Number.isFinite(parsed) ? parsed : undefined;
}

const str = (value: number | null | undefined) => (value === null || value === undefined ? '' : String(value));

interface ConcRow {
  label: string;
  mg: string;
  ml: string;
  form: MedicationForm;
}

interface BandRow {
  label: string;
  untilMonths: string;
  mg: string;
}

/** აღწერა, თუ ადმინმა არ ჩაწერა: „120 მგ / 5 მლ". */
const autoLabel = (row: ConcRow) => concentrationLabel(row.form, row.mg || '?', row.ml || '?');

/** „30 თვე" → „2 წელი 6 თვე" — ადმინს თვეებში თვლა არ უნდა მოუწიოს. */
function monthsInWords(value: string): string {
  const months = num(value);
  if (!months || months < 1) return '';
  const years = Math.floor(months / 12);
  const rest = months % 12;
  return [years ? `${years} წელი` : '', rest ? `${rest} თვე` : ''].filter(Boolean).join(' ');
}

function Field({
  label,
  hint,
  value,
  onChange,
  placeholder,
  inputMode = 'decimal',
  error,
}: {
  label: string;
  hint?: string;
  value: string;
  onChange: (next: string) => void;
  placeholder?: string;
  inputMode?: 'decimal' | 'numeric' | 'text';
  error?: string;
}) {
  return (
    <label className={styles.miniField}>
      <span className={styles.miniLabel}>{label}</span>
      <input
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        inputMode={inputMode}
        className={`${styles.input} ${error ? styles.inputInvalid : ''}`}
      />
      {!!error && <span className={styles.fieldError}>{error}</span>}
      {!error && !!hint && <span className={styles.miniLabel}>{hint}</span>}
    </label>
  );
}

/**
 * წამლის ფორმა.
 *
 * კონცენტრაციები და ასაკობრივი საფეხურები ცალკე ველებითაა, „+ დამატება"
 * ღილაკით. ბოლოში სატესტო გამოთვლაა — ადმინი შენახვამდე ხედავს, რამდენ
 * მლ-ს მისცემს კალკულატორი მშობელს, და შეცდომა იქვე ჩანს.
 */
export function MedicationForm({
  medication,
  onDone,
}: {
  medication?: Medication;
  onDone?: () => void;
}) {
  const [pending, start] = useTransition();
  const [state, setState] = useState<MedicationState>({});
  const [errors, setErrors] = useState<Record<string, string>>({});

  const [name, setName] = useState(medication?.name ?? '');
  const [dosingType, setDosingType] = useState<'PER_KG' | 'BY_AGE'>(medication?.dosingType ?? 'PER_KG');
  const [mgPerKgMin, setMgPerKgMin] = useState(str(medication?.mgPerKgMin));
  const [mgPerKgMax, setMgPerKgMax] = useState(str(medication?.mgPerKgMax));
  const [intervalMin, setIntervalMin] = useState(str(medication?.intervalHoursMin));
  const [intervalMax, setIntervalMax] = useState(str(medication?.intervalHoursMax));

  // დღეში რამდენჯერ — ინტერვალთან მიბმული: 3-ჯერ = ყოველ 8 საათში
  const timesFromInterval = (min: string, max: string) => {
    const a = num(min);
    const b = num(max) ?? a;
    if (!a || !b) return '';
    const most = Math.floor(24 / a);
    const least = Math.max(1, Math.floor(24 / b));
    return most === least ? String(most) : `${least}–${most}`;
  };
  const [times, setTimes] = useState(timesFromInterval(intervalMin, intervalMax));
  const [timesError, setTimesError] = useState<string | undefined>();
  useEffect(() => {
    // საათები ხელით შეიცვალა — „დღეში" მიჰყვება
    const next = timesFromInterval(intervalMin, intervalMax);
    if (next) {
      setTimes(next);
      setTimesError(undefined);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [intervalMin, intervalMax]);

  const changeTimes = (raw: string) => {
    setTimes(raw);
    if (!raw.trim()) return setTimesError(undefined);
    const parts = raw.replace(/,/g, '.').split(/\s*[–—-]\s*/).map((p) => Number(p.trim()));
    const ok = parts.length <= 2 && parts.every((n) => [1, 2, 3, 4, 6, 8, 12, 24].includes(n));
    if (!ok) return setTimesError('დღეში: 1, 2, 3, 4, 6, 8, 12 ან 24-ჯერ (ან დიაპაზონი, მაგ. 3–4)');
    setTimesError(undefined);
    const [least, most = least] = [...parts].sort((x, y) => x - y);
    setIntervalMin(String(24 / most));
    setIntervalMax(most === least ? '' : String(24 / least));
  };
  const [maxDailyMg, setMaxDailyMg] = useState(str(medication?.maxDailyMg));
  const [minAgeMonths, setMinAgeMonths] = useState(str(medication?.minAgeMonths ?? 0));
  const [minWeightKg, setMinWeightKg] = useState(str(medication?.minWeightKg ?? 0));
  const [sortOrder, setSortOrder] = useState(str(medication?.sortOrder ?? 0));
  const [note, setNote] = useState(medication?.note ?? '');

  const [concs, setConcs] = useState<ConcRow[]>(
    medication?.concentrations.length
      ? medication.concentrations.map((c) => ({
          label: c.label,
          mg: String(c.mg),
          ml: String(c.ml),
          form: c.form ?? 'SYRUP',
        }))
      : [{ label: '', mg: '', ml: '', form: 'SYRUP' }],
  );
  const [bands, setBands] = useState<BandRow[]>(
    medication?.ageBands?.length
      ? medication.ageBands.map((b) => ({ label: b.label, untilMonths: String(b.untilMonths), mg: String(b.mg) }))
      : [{ label: '', untilMonths: '', mg: '' }],
  );

  const [testWeight, setTestWeight] = useState('');
  const [testMonths, setTestMonths] = useState('');

  const updateConc = (index: number, patch: Partial<ConcRow>) =>
    setConcs((rows) => rows.map((row, i) => (i === index ? { ...row, ...patch } : row)));
  const updateBand = (index: number, patch: Partial<BandRow>) =>
    setBands((rows) => rows.map((row, i) => (i === index ? { ...row, ...patch } : row)));

  /** ფორმიდან ცნობარის ჩანაწერი + ქართული შეცდომები ველების მიხედვით. */
  const built = useMemo(() => {
    const e: Record<string, string> = {};

    if (!name.trim()) e.name = 'ჩაწერეთ წამლის სახელი';

    const perKgMin = num(mgPerKgMin);
    const perKgMax = num(mgPerKgMax) ?? perKgMin;
    if (dosingType === 'PER_KG') {
      if (!perKgMin || perKgMin <= 0) e.mgPerKgMin = 'ჩაწერეთ რიცხვი, მაგ. 10';
      if (perKgMin && perKgMax && perKgMin > perKgMax) e.mgPerKgMax = 'მაქსიმუმი მინიმუმზე ნაკლებია';
    }

    const filledBands = bands.filter((b) => b.label.trim() || b.untilMonths.trim() || b.mg.trim());
    const ageBands = filledBands.map((b, i) => {
      const untilMonths = num(b.untilMonths);
      const mg = num(b.mg);
      if (!untilMonths || !Number.isInteger(untilMonths) || untilMonths < 1) e[`band${i}`] = 'ასაკი — მთელი თვეები, მაგ. 24';
      else if (!mg || mg <= 0) e[`band${i}`] = 'ჩაწერეთ დოზა მგ-ში';
      return {
        label: b.label.trim() || `${monthsInWords(b.untilMonths) || '?'}-მდე`,
        untilMonths: untilMonths ?? 0,
        mg: mg ?? 0,
      };
    });
    if (dosingType === 'BY_AGE' && !ageBands.length) e.bands = 'დაამატეთ ერთი ასაკობრივი საფეხური მაინც';

    const filledConcs = concs.filter((c) => c.label.trim() || c.mg.trim() || (isLiquid(c) && c.ml.trim()));
    const concentrations = filledConcs.map((c, i) => {
      const liquid = isLiquid(c);
      const mg = num(c.mg);
      // აბსა და სანთელში მგ ერთ ცალზეა
      const ml = liquid ? num(c.ml) : 1;
      if (!mg || mg <= 0 || !ml || ml <= 0) {
        e[`conc${i}`] = liquid ? 'ჩაწერეთ მგ და მლ, მაგ. 120 და 5' : 'ჩაწერეთ რამდენი მგ-ია ერთ ცალში';
      }
      return { label: c.label.trim() || autoLabel(c), mg: mg ?? 0, ml: ml ?? 0, form: c.form };
    });
    if (!concentrations.length) e.concs = 'დაამატეთ ერთი კონცენტრაცია მაინც';

    const iMin = num(intervalMin);
    const iMax = num(intervalMax) ?? iMin;
    if (!iMin || !Number.isInteger(iMin) || iMin < 1 || iMin > 72) e.intervalMin = 'მთელი საათები, 1-დან 72-მდე';
    if (iMin && iMax && iMin > iMax) e.intervalMax = 'მაქსიმუმი მინიმუმზე ნაკლებია';
    const daily = num(maxDailyMg);
    if (!daily || daily <= 0) e.maxDailyMg = 'ჩაწერეთ დღიური მაქსიმუმი მგ-ში';

    const input: MedicationInput = {
      id: medication?.id,
      slug: medication?.slug,
      name: name.trim(),
      dosingType,
      mgPerKgMin: dosingType === 'PER_KG' ? perKgMin : undefined,
      mgPerKgMax: dosingType === 'PER_KG' ? perKgMax : undefined,
      ageBands: dosingType === 'BY_AGE' ? ageBands : undefined,
      intervalHoursMin: iMin ?? 0,
      intervalHoursMax: iMax ?? 0,
      maxDailyMg: daily ?? 0,
      minAgeMonths: num(minAgeMonths) ?? 0,
      minWeightKg: num(minWeightKg) ?? 0,
      concentrations,
      note: note.trim() || undefined,
      sortOrder: num(sortOrder) ?? 0,
    };

    return { input, errors: e };
  }, [
    medication, name, dosingType, mgPerKgMin, mgPerKgMax, bands, concs,
    intervalMin, intervalMax, maxDailyMg, minAgeMonths, minWeightKg, note, sortOrder,
  ]);

  /** სატესტო გამოთვლა — ზუსტად ის ფორმულა, რომლითაც მშობლის კალკულატორი ითვლის. */
  const test = useMemo(() => {
    const kg = num(testWeight);
    if (!kg || Object.keys(built.errors).length) return null;
    const { input } = built;
    const preview: Medication = {
      id: 'preview',
      slug: 'preview',
      name: input.name,
      dosingType: input.dosingType,
      mgPerKgMin: input.mgPerKgMin ?? null,
      mgPerKgMax: input.mgPerKgMax ?? null,
      ageBands: input.ageBands
        ? [...input.ageBands].sort((a, b) => a.untilMonths - b.untilMonths)
        : null,
      intervalHoursMin: input.intervalHoursMin,
      intervalHoursMax: input.intervalHoursMax,
      maxDailyMg: input.maxDailyMg,
      minAgeMonths: input.minAgeMonths,
      minWeightKg: input.minWeightKg,
      concentrations: input.concentrations,
    };
    return input.concentrations.map((c) => ({
      label: c.label,
      result: calculateDose(preview, kg, num(testMonths) ?? 0, c),
    }));
  }, [built, testWeight, testMonths]);

  const submit = () => {
    setState({});
    setErrors(built.errors);
    if (Object.keys(built.errors).length) {
      setState({ error: 'გაასწორეთ წითლად მონიშნული ველები' });
      return;
    }
    start(async () => {
      const result = await saveMedication(built.input);
      setState(result);
      // ახალი წამლის შემდეგ ფორმა იხურება; შეცდომისას ჩაწერილი რჩება
      if (!result.error && !medication) onDone?.();
    });
  };

  const range = (min: number, max: number, unit: string) =>
    min === max ? `${min} ${unit}` : `${min}–${max} ${unit}`;

  return (
    <form
      className={`${styles.staffForm} ${styles.medForm}`}
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
    >
      <Field
        label="დასახელება"
        value={name}
        onChange={setName}
        placeholder="მაგ. პარაცეტამოლი"
        inputMode="text"
        error={errors.name}
      />

      <div className={styles.typeRow}>
        {(['PER_KG', 'BY_AGE'] as const).map((type) => (
          <label key={type} className={dosingType === type ? styles.typeActive : styles.typeOption}>
            <input
              type="radio"
              name="dosingType"
              checked={dosingType === type}
              onChange={() => setDosingType(type)}
            />
            {type === 'PER_KG' ? 'დოზა წონაზე (მგ/კგ)' : 'დოზა ასაკზე'}
          </label>
        ))}
      </div>

      {dosingType === 'PER_KG' ? (
        <div className={styles.formRow}>
          <Field
            label="მგ ერთ კგ-ზე — მინიმუმი"
            value={mgPerKgMin}
            onChange={setMgPerKgMin}
            placeholder="10"
            error={errors.mgPerKgMin}
          />
          <Field
            label="მგ ერთ კგ-ზე — მაქსიმუმი"
            hint="თუ დიაპაზონი არ არის, დატოვეთ ცარიელი"
            value={mgPerKgMax}
            onChange={setMgPerKgMax}
            placeholder={mgPerKgMin || '15'}
            error={errors.mgPerKgMax}
          />
        </div>
      ) : (
        <fieldset className={styles.rowsBox}>
          <legend className={styles.miniLabel}>ასაკობრივი საფეხურები — ერთჯერადი დოზა</legend>
          {bands.map((band, index) => (
            <div key={index} className={styles.rowItem}>
              <div className={styles.rowFields}>
                <Field
                  label="რომელ ასაკამდე (თვე)"
                  hint={monthsInWords(band.untilMonths) ? `= ${monthsInWords(band.untilMonths)}` : undefined}
                  value={band.untilMonths}
                  onChange={(v) => updateBand(index, { untilMonths: v })}
                  placeholder="24"
                  inputMode="numeric"
                />
                <Field label="დოზა (მგ)" value={band.mg} onChange={(v) => updateBand(index, { mg: v })} placeholder="2.5" />
                <Field
                  label="აღწერა (არასავალდებულო)"
                  value={band.label}
                  onChange={(v) => updateBand(index, { label: v })}
                  placeholder={`${monthsInWords(band.untilMonths) || '2 წელი'}-მდე`}
                  inputMode="text"
                />
              </div>
              {bands.length > 1 && (
                <button
                  type="button"
                  className={styles.removeRow}
                  aria-label="საფეხურის წაშლა"
                  onClick={() => setBands((rows) => rows.filter((_, i) => i !== index))}
                >
                  ✕
                </button>
              )}
              {!!errors[`band${index}`] && <span className={styles.fieldError}>{errors[`band${index}`]}</span>}
            </div>
          ))}
          {!!errors.bands && <span className={styles.fieldError}>{errors.bands}</span>}
          <button
            type="button"
            className={styles.addRow}
            onClick={() => setBands((rows) => [...rows, { label: '', untilMonths: '', mg: '' }])}
          >
            + საფეხურის დამატება
          </button>
        </fieldset>
      )}

      <fieldset className={styles.rowsBox}>
        <legend className={styles.miniLabel}>ფორმები და კონცენტრაციები — სიროფი, აბი, სანთელი</legend>
        {concs.map((conc, index) => (
          <div key={index} className={styles.rowItem}>
            <div className={styles.rowFields}>
              <label className={styles.miniField}>
                <span className={styles.miniLabel}>ფორმა</span>
                <select
                  value={conc.form}
                  onChange={(e) => updateConc(index, { form: e.target.value as MedicationForm })}
                  className={styles.input}
                >
                  {MEDICATION_FORMS.map((f) => (
                    <option key={f.value} value={f.value}>
                      {f.label}
                    </option>
                  ))}
                </select>
              </label>
              <Field
                label={isLiquid(conc) ? 'მგ' : 'მგ ერთ ცალში'}
                value={conc.mg}
                onChange={(v) => updateConc(index, { mg: v })}
                placeholder={isLiquid(conc) ? '120' : '125'}
              />
              {isLiquid(conc) && (
                <Field label="მლ-ში" value={conc.ml} onChange={(v) => updateConc(index, { ml: v })} placeholder="5" />
              )}
              <Field
                label="აღწერა (არასავალდებულო)"
                value={conc.label}
                onChange={(v) => updateConc(index, { label: v })}
                placeholder={autoLabel(conc)}
                inputMode="text"
              />
            </div>
            {concs.length > 1 && (
              <button
                type="button"
                className={styles.removeRow}
                aria-label="კონცენტრაციის წაშლა"
                onClick={() => setConcs((rows) => rows.filter((_, i) => i !== index))}
              >
                ✕
              </button>
            )}
            {!!errors[`conc${index}`] && <span className={styles.fieldError}>{errors[`conc${index}`]}</span>}
          </div>
        ))}
        {!!errors.concs && <span className={styles.fieldError}>{errors.concs}</span>}
        <button
          type="button"
          className={styles.addRow}
          onClick={() => setConcs((rows) => [...rows, { label: '', mg: '', ml: '', form: 'SYRUP' }])}
        >
          + კონცენტრაციის დამატება
        </button>
      </fieldset>

      <div className={styles.formRow3}>
        <Field
          label="დღეში რამდენჯერ"
          hint="მაგ. 3 ან 3–4 — საათები თავისით ჩაიწერება"
          value={times}
          onChange={changeTimes}
          placeholder="3"
          error={timesError}
        />
        <Field
          label="ანუ ყოველ რამდენ საათში"
          value={intervalMin}
          onChange={setIntervalMin}
          placeholder="6"
          inputMode="numeric"
          error={errors.intervalMin}
        />
        <Field
          label="საათი — მაქს. (თუ დიაპაზონია)"
          value={intervalMax}
          onChange={setIntervalMax}
          placeholder={intervalMin || '8'}
          inputMode="numeric"
          error={errors.intervalMax}
        />
        <Field
          label="მაქს. დოზა დღეში (მგ)"
          value={maxDailyMg}
          onChange={setMaxDailyMg}
          placeholder="2000"
          error={errors.maxDailyMg}
        />
      </div>

      <div className={styles.formRow3}>
        <Field
          label="მინ. ასაკი (თვე)"
          hint={monthsInWords(minAgeMonths) ? `${monthsInWords(minAgeMonths)}-მდე არ ითვლება` : 'ასაკის შეზღუდვა არ არის'}
          value={minAgeMonths}
          onChange={setMinAgeMonths}
          inputMode="numeric"
        />
        <Field
          label="მინ. წონა (კგ)"
          hint="ამაზე ნაკლებ წონაზე არ ითვლება"
          value={minWeightKg}
          onChange={setMinWeightKg}
        />
        <Field
          label="რიგითობა სიაში"
          hint="პატარა რიცხვი — ზემოთ"
          value={sortOrder}
          onChange={setSortOrder}
          inputMode="numeric"
        />
      </div>

      <Field
        label="შენიშვნა მშობლისთვის"
        value={note}
        onChange={setNote}
        placeholder="მაგ. 6 თვემდე არ გამოიყენება."
        inputMode="text"
      />

      {/* ── სატესტო გამოთვლა ─────────────────────────────── */}
      <fieldset className={styles.testBox}>
        <legend className={styles.miniLabel}>შეამოწმეთ — რას აჩვენებს კალკულატორი მშობელს</legend>
        <div className={styles.formRow}>
          <Field label="ბავშვის წონა (კგ)" value={testWeight} onChange={setTestWeight} placeholder="12" />
          <Field
            label="ასაკი (თვე)"
            hint={monthsInWords(testMonths) ? `= ${monthsInWords(testMonths)}` : undefined}
            value={testMonths}
            onChange={setTestMonths}
            placeholder="24"
            inputMode="numeric"
          />
        </div>
        {!num(testWeight) && <p className={styles.miniLabel}>ჩაწერეთ წონა და ასაკი — შედეგი აქვე გამოჩნდება.</p>}
        {!!num(testWeight) && !test && (
          <p className={styles.miniLabel}>ჯერ შეავსეთ წამლის სავალდებულო ველები.</p>
        )}
        {test?.map(({ label, result }) => (
          <p key={label} className={styles.testLine}>
            <strong>{label}:</strong>{' '}
            {'blocked' in result
              ? result.blocked
              : `${range(result.singleMlMin ?? 0, result.singleMlMax ?? 0, 'მლ')} (${range(result.singleMgMin, result.singleMgMax, 'მგ')}), დღეში ${result.dosesPerDayText}-ჯერ`}
            {!('blocked' in result) && result.warnings.map((w) => (
              <span key={w} className={styles.testWarn}> {w}</span>
            ))}
          </p>
        ))}
      </fieldset>

      {!!state.error && <p className={styles.actionError}>{state.error}</p>}
      {!!state.notice && <p className={styles.actionNotice}>{state.notice}</p>}

      <div className={styles.confirmRow}>
        {!!onDone && (
          <button type="button" className={styles.outlineButton} onClick={onDone}>
            გაუქმება
          </button>
        )}
        <button type="submit" className="btn btn-primary" disabled={pending}>
          {pending ? 'ინახება…' : medication ? 'შენახვა' : 'დამატება'}
        </button>
      </div>
    </form>
  );
}

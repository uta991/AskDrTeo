'use client';

import { useId, useMemo, useState } from 'react';
import {
  calculateDose,
  checkCalculatorInput,
  isLiquid,
  searchMedications,
  type CalculatorTexts,
  type Medication,
} from '@/lib/medications';
import styles from './calculator.module.css';

/** წლები და თვეები ერთ რიცხვში — ცნობარი თვეებში ითვლის. */
function toMonths(years: string, months: string): number {
  return (Number(years) || 0) * 12 + (Number(months) || 0);
}

/**
 * წამლის ძებნა ჩაწერით.
 *
 * გრძელ სიაში ძებნას მშობელი იღლება — წერს რამდენიმე ასოს (ქართულად
 * თუ ლათინურად) და ქვემოთ შესაბამისი წამლები ჩნდება.
 */
function MedicationSearch({
  medications,
  selected,
  onSelect,
  texts,
}: {
  medications: Medication[];
  selected: Medication;
  onSelect: (slug: string) => void;
  texts: CalculatorTexts;
}) {
  const listId = useId();
  const [query, setQuery] = useState(selected.name);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);

  // არჩეულის სახელი ველში ფილტრად არ ითვლება — ფოკუსზე მთელი სია ჩანს
  const typed = query === selected.name ? '' : query;
  const suggestions = searchMedications(medications, typed);

  const choose = (medication: Medication) => {
    onSelect(medication.slug);
    setQuery(medication.name);
    setOpen(false);
  };

  return (
    <div className={styles.combo}>
      <input
        value={query}
        role="combobox"
        aria-expanded={open}
        aria-controls={listId}
        aria-autocomplete="list"
        autoComplete="off"
        placeholder={texts.medicationPlaceholder}
        className={styles.input}
        onFocus={(event) => {
          event.currentTarget.select();
          setOpen(true);
          setActive(0);
        }}
        onChange={(event) => {
          setQuery(event.target.value);
          setOpen(true);
          setActive(0);
        }}
        // მცირე დაყოვნება — თორემ სიაზე დაჭერამდე ქრება
        onBlur={() => setTimeout(() => {
          setOpen(false);
          setQuery(selected.name);
        }, 150)}
        onKeyDown={(event) => {
          if (event.key === 'ArrowDown') {
            event.preventDefault();
            setOpen(true);
            setActive((i) => Math.min(i + 1, suggestions.length - 1));
          } else if (event.key === 'ArrowUp') {
            event.preventDefault();
            setActive((i) => Math.max(i - 1, 0));
          } else if (event.key === 'Enter' && open && suggestions[active]) {
            event.preventDefault();
            choose(suggestions[active]);
          } else if (event.key === 'Escape') {
            setOpen(false);
          }
        }}
      />

      {open && (
        <ul id={listId} role="listbox" className={styles.suggestions}>
          {!suggestions.length && <li className={styles.noMatch}>{texts.noMatch}</li>}
          {suggestions.map((medication, index) => (
            <li
              key={medication.slug}
              role="option"
              aria-selected={index === active}
              className={index === active ? styles.suggestionActive : styles.suggestion}
              onMouseDown={(event) => event.preventDefault()}
              onMouseEnter={() => setActive(index)}
              onClick={() => choose(medication)}
            >
              {medication.name}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function CalculatorForm({
  medications,
  texts,
}: {
  medications: Medication[];
  texts: CalculatorTexts;
}) {
  const [medKey, setMedKey] = useState(medications[0]?.slug ?? '');
  const [weight, setWeight] = useState('');
  const [years, setYears] = useState('');
  const [months, setMonths] = useState('');
  const [concIndex, setConcIndex] = useState(0);

  const medication = medications.find((m) => m.slug === medKey) ?? medications[0];

  const result = useMemo(() => {
    if (!medication) return null;

    const kg = Number(weight.replace(',', '.'));
    if (!kg || kg <= 0) return null;

    return calculateDose(
      medication,
      kg,
      toMonths(years, months),
      medication.concentrations[concIndex],
      texts,
    );
  }, [medication, weight, years, months, concIndex, texts]);

  // შედეგი მხოლოდ „გამოთვლაზე" ჩანს; ველის შეცვლისას ქრება, რომ ძველი
  // რიცხვი ახალ მონაცემად არ წაიკითხონ
  const formId = useId();
  const inputsKey = `${medication?.slug}|${weight}|${years}|${months}|${concIndex}`;
  const [calculatedFor, setCalculatedFor] = useState<string | null>(null);
  // შეცდომაც მხოლოდ იმ მონაცემებზე ჩანს, რაზეც „გამოთვლას" დააჭირეს
  const [checked, setChecked] = useState<{ key: string; error: string | null } | null>(null);
  const inputError = checked?.key === inputsKey ? checked.error : null;
  const shown = calculatedFor === inputsKey ? result : null;

  const blocked = shown && 'blocked' in shown ? shown.blocked : null;
  const dose = shown && !('blocked' in shown) ? shown : null;

  // აბსა და სანთელზე მლ არაფერს ნიშნავს — დოზა მგ-ში ჩანს
  const conc = medication?.concentrations[concIndex];
  const inMg = !isLiquid(conc);

  const range = (min: number, max: number, unit: string) =>
    min === max ? `${min} ${unit}` : `${min}–${max} ${unit}`;

  if (!medication) {
    return <p className={styles.placeholder}>ცნობარი ჯერ ცარიელია.</p>;
  }

  return (
    <div className={styles.wrapper}>
      <form
        className={styles.form}
        onSubmit={(e) => {
          e.preventDefault();
          const problem = checkCalculatorInput(Number(weight.replace(',', '.')), toMonths(years, months), texts);
          setChecked({ key: inputsKey, error: problem });
          setCalculatedFor(problem ? null : inputsKey);
        }}
      >
        <label className={styles.field}>
          <span className={styles.label}>{texts.medicationLabel}</span>
          <MedicationSearch
            medications={medications}
            selected={medication}
            texts={texts}
            onSelect={(slug) => {
              setMedKey(slug);
              setConcIndex(0);
            }}
          />
          <span className={styles.hint}>{texts.brandHint}</span>
        </label>

        <label className={styles.field}>
          <span className={styles.label}>{texts.weightLabel}</span>
          <input
            value={weight}
            onChange={(event) => setWeight(event.target.value)}
            inputMode="decimal"
            placeholder="მაგ. 12.5"
            className={styles.input}
          />
        </label>

        <div className={styles.row}>
          <label className={styles.field}>
            <span className={styles.label}>{texts.yearsLabel}</span>
            <input
              value={years}
              onChange={(event) => setYears(event.target.value)}
              inputMode="numeric"
              placeholder="0"
              className={styles.input}
            />
          </label>

          <label className={styles.field}>
            <span className={styles.label}>{texts.monthsLabel}</span>
            <input
              value={months}
              onChange={(event) => setMonths(event.target.value)}
              inputMode="numeric"
              placeholder="0"
              className={styles.input}
            />
          </label>
        </div>

        <div className={styles.field}>
          <label htmlFor={`${formId}-conc`} className={styles.label}>
            {texts.concentrationLabel}
          </label>
          {/* „გამოთვლა" ფორმის გვერდით — ბოლო ველის შევსებისთანავე ხელთაა */}
          <div className={styles.concRow}>
            <select
              id={`${formId}-conc`}
              value={concIndex}
              onChange={(event) => setConcIndex(Number(event.target.value))}
              className={styles.input}
            >
              {medication.concentrations.map((c, index) => (
                <option key={c.label} value={index}>
                  {c.label}
                </option>
              ))}
            </select>
            <button type="submit" className={styles.calculate}>
              {texts.calculateButton}
            </button>
          </div>
          <span className={styles.hint}>{texts.concentrationHint}</span>
        </div>
      </form>

      <section className={styles.result}>
        {!shown && !inputError && <p className={styles.placeholder}>{texts.emptyPrompt}</p>}
        {!shown && !!inputError && <p className={styles.blocked}>{inputError}</p>}

        {!!blocked && <p className={styles.blocked}>{blocked}</p>}

        {!!dose && (
          <>
            <div className={styles.doseBlock}>
              <div className={styles.doseLabel}>{texts.singleDoseLabel}</div>
              {inMg ? (
                <>
                  <div className={styles.doseMl}>{range(dose.singleMgMin, dose.singleMgMax, 'მგ')}</div>
                  <div className={styles.doseMg}>{conc?.label}</div>
                </>
              ) : (
                <>
                  <div className={styles.doseMl}>
                    {range(dose.singleMlMin ?? 0, dose.singleMlMax ?? 0, 'მლ')}
                  </div>
                  <div className={styles.doseMg}>{range(dose.singleMgMin, dose.singleMgMax, 'მგ')}</div>
                </>
              )}
            </div>

            <dl className={styles.facts}>
              <div>
                <dt>{texts.intervalLabel}</dt>
                <dd>
                  {medication.intervalHoursMin === medication.intervalHoursMax
                    ? `${medication.intervalHoursMin} საათში ერთხელ`
                    : `${medication.intervalHoursMin}–${medication.intervalHoursMax} საათში ერთხელ`}
                </dd>
              </div>
              <div>
                <dt>{texts.dailyMaxLabel}</dt>
                <dd>
                  {dose.dosesPerDayText} მიღება · {dose.dailyMaxMg} მგ
                </dd>
              </div>
              {!!dose.bandLabel && (
                <div>
                  <dt>{texts.bandLabel}</dt>
                  <dd>{dose.bandLabel}</dd>
                </div>
              )}
            </dl>

            {dose.warnings.map((warning) => (
              <p key={warning} className={styles.warning}>
                {warning}
              </p>
            ))}
          </>
        )}

        {!!medication.note && <p className={styles.note}>{medication.note}</p>}

        <p className={styles.disclaimer}>{texts.disclaimer}</p>
      </section>
    </div>
  );
}

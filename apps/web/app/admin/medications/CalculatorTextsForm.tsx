'use client';

import { useState, useTransition } from 'react';
import { DEFAULT_CALCULATOR_TEXTS, type CalculatorTexts } from '@/lib/medications';
import { saveCalculatorTexts, type MedicationState } from './actions';
import styles from '../admin.module.css';

/** რა ჰქვია თითო ტექსტს ადმინისთვის და სად ჩანს. */
const FIELDS: { key: keyof CalculatorTexts; label: string; long?: boolean; hint?: string }[] = [
  { key: 'title', label: 'გვერდის სათაური' },
  { key: 'subtitle', label: 'ქვესათაური' },
  { key: 'medicationLabel', label: 'წამლის ველის სახელი' },
  { key: 'medicationPlaceholder', label: 'წამლის ველში მინიშნება' },
  { key: 'noMatch', label: 'როცა ძებნით ვერაფერი მოიძებნა' },
  { key: 'brandHint', label: 'წამლის ველის ქვეშ — სავაჭრო სახელი და შემადგენლობა', long: true },
  { key: 'weightLabel', label: 'წონის ველი' },
  { key: 'yearsLabel', label: 'ასაკის ველი — წელი' },
  { key: 'monthsLabel', label: 'ასაკის ველი — თვე' },
  { key: 'concentrationLabel', label: 'კონცენტრაციის ველი' },
  { key: 'concentrationHint', label: 'კონცენტრაციის მინიშნება', long: true },
  { key: 'emptyPrompt', label: 'სანამ გამოთვლას დააჭერენ' },
  { key: 'calculateButton', label: 'ღილაკი „გამოთვლა“' },
  { key: 'weightMissing', label: 'წონა არ წერია ან 0-ია', long: true },
  { key: 'ageMissing', label: 'ასაკი არ წერია ან 0-ია', long: true },
  { key: 'singleDoseLabel', label: 'შედეგი — „ერთჯერადი დოზა"' },
  { key: 'intervalLabel', label: 'შედეგი — ინტერვალი' },
  { key: 'dailyMaxLabel', label: 'შედეგი — დღეში მაქსიმუმ' },
  { key: 'bandLabel', label: 'შედეგი — ასაკობრივი საფეხური' },
  { key: 'disclaimer', label: 'გაფრთხილება ქვემოთ', long: true },
  { key: 'blockedMinAge', label: 'ასაკი მინიმუმზე ნაკლებია', long: true, hint: '{name} — წამალი, {months} — თვეები' },
  { key: 'blockedMinWeight', label: 'წონა მინიმუმზე ნაკლებია', long: true, hint: '{name} — წამალი' },
  { key: 'blockedAgeRange', label: 'ასაკი საფეხურებს სცდება', long: true, hint: '{name} — წამალი' },
  { key: 'cappedWarning', label: 'დოზა ზღვრამდე შემცირდა', long: true, hint: '{mg} — ზღვარი მგ-ში' },
];

/**
 * კალკულატორის ყველა ტექსტი.
 *
 * ცარიელი ველი ნაგულისხმევ ტექსტს აბრუნებს — ადმინი ვერაფერს „გააქრობს"
 * შემთხვევით.
 */
export function CalculatorTextsForm({ texts }: { texts: CalculatorTexts }) {
  const [values, setValues] = useState<CalculatorTexts>(texts);
  const [state, setState] = useState<MedicationState>({});
  const [pending, start] = useTransition();

  return (
    <form
      className={`${styles.staffForm} ${styles.medForm}`}
      onSubmit={(event) => {
        event.preventDefault();
        setState({});
        start(async () => setState(await saveCalculatorTexts(values)));
      }}
    >
      {FIELDS.map(({ key, label, long, hint }) => {
        const changed = values[key] !== DEFAULT_CALCULATOR_TEXTS[key];
        const props = {
          value: values[key],
          placeholder: DEFAULT_CALCULATOR_TEXTS[key],
          className: long ? styles.textarea : styles.input,
          onChange: (event: { target: { value: string } }) =>
            setValues((prev) => ({ ...prev, [key]: event.target.value })),
        };
        return (
          <label key={key} className={styles.miniField}>
            <span className={styles.miniLabel}>
              {label}
              {changed && (
                <button
                  type="button"
                  className={styles.resetLink}
                  onClick={() => setValues((prev) => ({ ...prev, [key]: DEFAULT_CALCULATOR_TEXTS[key] }))}
                >
                  ნაგულისხმევზე დაბრუნება
                </button>
              )}
            </span>
            {long ? <textarea rows={2} {...props} /> : <input {...props} />}
            {!!hint && <span className={styles.miniLabel}>{hint}</span>}
          </label>
        );
      })}

      {!!state.error && <p className={styles.actionError}>{state.error}</p>}
      {!!state.notice && <p className={styles.actionNotice}>{state.notice}</p>}

      <div className={styles.confirmRow}>
        <button type="submit" className="btn btn-primary" disabled={pending}>
          {pending ? 'ინახება…' : 'ტექსტების შენახვა'}
        </button>
      </div>
    </form>
  );
}

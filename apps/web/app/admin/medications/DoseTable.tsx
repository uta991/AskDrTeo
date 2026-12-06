'use client';

import { useState } from 'react';
import { calculateDose, type CalculatorTexts, type Medication } from '@/lib/medications';
import styles from '../admin.module.css';

const WEIGHTS = [3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 14, 16, 18, 20, 22, 25, 28, 30, 35, 40, 50];

const range = (min?: number, max?: number) =>
  min === undefined ? '—' : min === max ? String(min) : `${min}–${max}`;

/**
 * რას აჩვენებს კალკულატორი ამ წამალზე — ყველა წონაზე ან ასაკზე ერთად.
 *
 * ადმინი თვალით ამოწმებს მთელ დიაპაზონს და არა ერთ შემთხვევას: სად
 * იბლოკება, სად ჭრის დღიური ზღვარი, რამდენი მლ გამოდის.
 */
export function DoseTable({ medication, texts }: { medication: Medication; texts: CalculatorTexts }) {
  const perKg = medication.dosingType === 'PER_KG';
  const [age, setAge] = useState(String(Math.max(medication.minAgeMonths, 12)));
  const [weight, setWeight] = useState(String(Math.max(medication.minWeightKg, 12)));

  const rows = perKg
    ? WEIGHTS.map((kg) => ({ key: `${kg}`, label: `${kg} კგ`, kg, months: Number(age) || 0 }))
    : (medication.ageBands ?? []).map((band, index, bands) => {
        const from = index ? bands[index - 1].untilMonths : 0;
        return {
          key: `${band.untilMonths}`,
          label: `${from}–${band.untilMonths - 1} თვე`,
          kg: Number(weight.replace(',', '.')) || 0,
          months: Math.max(from, band.untilMonths - 1),
        };
      });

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

      <div className={styles.tableScroll}>
        <table className={styles.dataTable}>
          <thead>
            <tr>
              <th>{perKg ? 'წონა' : 'ასაკი'}</th>
              <th>ერთჯერადი, მგ</th>
              {medication.concentrations.map((c) => (
                <th key={c.label}>{c.label}, მლ</th>
              ))}
              <th>დღეში</th>
              <th>შენიშვნა</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => {
              const results = medication.concentrations.length
                ? medication.concentrations.map((c) => calculateDose(medication, row.kg, row.months, c, texts))
                : [calculateDose(medication, row.kg, row.months, undefined, texts)];
              const first = results[0];

              if ('blocked' in first) {
                return (
                  <tr key={row.key} className={styles.blockedRow}>
                    <td>{row.label}</td>
                    <td colSpan={medication.concentrations.length + 3}>{first.blocked}</td>
                  </tr>
                );
              }

              return (
                <tr key={row.key} className={first.cappedBySingleLimit ? styles.cappedRow : undefined}>
                  <td>{row.label}</td>
                  <td>{range(first.singleMgMin, first.singleMgMax)}</td>
                  {results.map((r, i) => (
                    <td key={i}>{'blocked' in r ? '—' : range(r.singleMlMin, r.singleMlMax)}</td>
                  ))}
                  <td>
                    {first.dosesPerDay}-ჯერ, მაქს. {first.dailyMaxMg} მგ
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

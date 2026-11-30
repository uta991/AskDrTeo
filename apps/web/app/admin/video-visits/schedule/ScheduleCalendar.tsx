'use client';

import Link from 'next/link';
import { useEffect, useState, useTransition } from 'react';
import {
  resetDay,
  saveDay,
  saveWeekdays,
  type Calendar,
  type CalendarDay,
  type DayRule,
} from './actions';
import styles from './schedule.module.css';

const MONTHS = [
  'იანვარი', 'თებერვალი', 'მარტი', 'აპრილი', 'მაისი', 'ივნისი',
  'ივლისი', 'აგვისტო', 'სექტემბერი', 'ოქტომბერი', 'ნოემბერი', 'დეკემბერი',
];

/** ორშაბათიდან — ბაზაში კვირა 0-ია, ორშაბათი 1. */
const WEEK = [
  { key: '1', short: 'ორშ', name: 'ორშაბათი' },
  { key: '2', short: 'სამ', name: 'სამშაბათი' },
  { key: '3', short: 'ოთხ', name: 'ოთხშაბათი' },
  { key: '4', short: 'ხუთ', name: 'ხუთშაბათი' },
  { key: '5', short: 'პარ', name: 'პარასკევი' },
  { key: '6', short: 'შაბ', name: 'შაბათი' },
  { key: '0', short: 'კვი', name: 'კვირა' },
];

function shiftMonth(month: string, delta: number): string {
  const [y, m] = month.split('-').map(Number);
  const date = new Date(Date.UTC(y, m - 1 + delta, 1));
  return date.toISOString().slice(0, 7);
}

function weekdayIndex(date: string): number {
  const [y, m, d] = date.split('-').map(Number);
  // ორშაბათი = 0 … კვირა = 6
  return (new Date(Date.UTC(y, m - 1, d)).getUTCDay() + 6) % 7;
}

function todayKey(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Tbilisi' }).format(new Date());
}

export function ScheduleCalendar({ calendar, canEdit }: { calendar: Calendar; canEdit: boolean }) {
  const [selected, setSelected] = useState<string | null>(null);
  const [y, m] = calendar.month.split('-').map(Number);
  const today = todayKey();
  const lead = calendar.days.length ? weekdayIndex(calendar.days[0].date) : 0;
  const day = calendar.days.find((item) => item.date === selected) ?? null;

  return (
    <>
      <div className={styles.monthBar}>
        <Link href={`?month=${shiftMonth(calendar.month, -1)}`} className={styles.monthNav}>‹</Link>
        <strong>{MONTHS[m - 1]} {y}</strong>
        <Link href={`?month=${shiftMonth(calendar.month, 1)}`} className={styles.monthNav}>›</Link>
      </div>

      <div className={styles.grid}>
        {WEEK.map((w) => (
          <span key={w.key} className={styles.weekHead}>{w.short}</span>
        ))}
        {Array.from({ length: lead }, (_, i) => <span key={`pad${i}`} />)}
        {calendar.days.map((item) => {
          const past = item.date < today;
          const full = item.open && item.booked >= item.capacity;
          const cls = [
            styles.cell,
            !item.open ? styles.closed : full ? styles.full : styles.open,
            past ? styles.past : '',
            item.date === selected ? styles.selected : '',
          ].join(' ');
          return (
            <button
              key={item.date}
              type="button"
              className={cls}
              disabled={past}
              onClick={() => setSelected(item.date === selected ? null : item.date)}
            >
              <span className={styles.dayNum}>
                {Number(item.date.slice(8))}
                {item.custom && <span className={styles.dot} title="ამ თარიღს საკუთარი წესი აქვს" />}
              </span>
              <span className={styles.cellInfo}>
                {item.open ? (
                  `${item.booked} / ${item.capacity}`
                ) : (
                  <>
                    <span className={styles.longLabel}>დაკეტილი</span>
                    <span className={styles.shortLabel}>✕</span>
                  </>
                )}
              </span>
              {item.open && item.from && (
                <span className={styles.cellHours}>{item.from}–{item.to}</span>
              )}
            </button>
          );
        })}
      </div>

      <p className={styles.legend}>
        <span className={`${styles.swatch} ${styles.open}`} /> ღია
        <span className={`${styles.swatch} ${styles.full}`} /> სავსე
        <span className={`${styles.swatch} ${styles.closed}`} /> დაკეტილი
        <span className={styles.dot} /> ცალკე დაყენებული
      </p>

      {day && (
        <DayEditor key={day.date} day={day} canEdit={canEdit} onDone={() => setSelected(null)} />
      )}

      <WeekdayDefaults weekdays={calendar.weekdays} canEdit={canEdit} />
    </>
  );
}

function RuleFields({
  rule,
  onChange,
  disabled,
}: {
  rule: DayRule;
  onChange: (next: DayRule) => void;
  disabled: boolean;
}) {
  return (
    <div className={styles.fields}>
      <label className={styles.check}>
        <input
          type="checkbox"
          checked={rule.open}
          disabled={disabled}
          onChange={(e) =>
            onChange({ ...rule, open: e.target.checked, capacity: e.target.checked && !rule.capacity ? 5 : rule.capacity })
          }
        />
        ჯავშანი შეიძლება
      </label>
      {rule.open && (
        <>
          <label className={styles.field}>
            <span>მაქს. ჯავშანი</span>
            <input
              type="number"
              min={1}
              max={50}
              value={rule.capacity || ''}
              disabled={disabled}
              onChange={(e) => onChange({ ...rule, capacity: Number(e.target.value) })}
            />
          </label>
          <label className={styles.field}>
            <span>საათიდან</span>
            <input
              type="time"
              value={rule.from ?? ''}
              disabled={disabled}
              onChange={(e) => onChange({ ...rule, from: e.target.value || null })}
            />
          </label>
          <label className={styles.field}>
            <span>საათამდე</span>
            <input
              type="time"
              value={rule.to ?? ''}
              disabled={disabled}
              onChange={(e) => onChange({ ...rule, to: e.target.value || null })}
            />
          </label>
        </>
      )}
    </div>
  );
}

function DayEditor({ day, canEdit, onDone }: { day: CalendarDay; canEdit: boolean; onDone: () => void }) {
  const [rule, setRule] = useState<DayRule>({
    open: day.open,
    capacity: day.capacity,
    from: day.from,
    to: day.to,
  });
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const [d, mo] = [Number(day.date.slice(8)), Number(day.date.slice(5, 7))];

  const run = (action: () => Promise<{ error?: string }>) =>
    start(async () => {
      setError(null);
      const result = await action();
      if (result.error) setError(result.error);
      else onDone();
    });

  return (
    <section className={styles.panel}>
      <h3 className={styles.panelTitle}>
        {d} {MONTHS[mo - 1]}
        <span className={styles.small}> · დაჯავშნილია {day.booked}</span>
      </h3>

      <RuleFields rule={rule} onChange={setRule} disabled={!canEdit || pending} />

      {rule.open && rule.capacity < day.booked && (
        <p className={styles.warn}>
          ამ დღეს უკვე {day.booked} ჯავშანია — არსებული ჯავშნები არ უქმდება, უბრალოდ ახალი აღარ მიიღება.
        </p>
      )}
      {!rule.open && day.booked > 0 && (
        <p className={styles.warn}>
          ამ დღეს უკვე {day.booked} ჯავშანია — დაკეტვა მათ არ აუქმებს. საჭიროების
          შემთხვევაში გააუქმეთ დღის რიგიდან.
        </p>
      )}
      {error && <p className={styles.error}>{error}</p>}

      {canEdit ? (
        <div className={styles.actions}>
          <button
            type="button"
            className="btn btn-primary"
            disabled={pending}
            onClick={() => run(() => saveDay({ date: day.date, ...rule }))}
          >
            შენახვა
          </button>
          {day.custom && (
            <button
              type="button"
              className="btn btn-outline"
              disabled={pending}
              onClick={() => run(() => resetDay(day.date))}
            >
              ჩვეულ წესზე დაბრუნება
            </button>
          )}
        </div>
      ) : (
        <p className={styles.small}>განრიგს მხოლოდ ადმინი ცვლის.</p>
      )}
    </section>
  );
}

function WeekdayDefaults({ weekdays, canEdit }: { weekdays: Record<string, DayRule>; canEdit: boolean }) {
  const [rules, setRules] = useState(weekdays);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [pending, start] = useTransition();

  useEffect(() => setRules(weekdays), [weekdays]);

  return (
    <section className={styles.panel}>
      <h3 className={styles.panelTitle}>ჩვეული კვირა</h3>
      <p className={styles.small}>
        ეს წესი ყველა თვეზე მოქმედებს. კალენდარში ცალკე შეცვლილი დღე (წერტილით) მას არ ემორჩილება.
      </p>

      {WEEK.map((w) => (
        <div key={w.key} className={styles.weekRow}>
          <span className={styles.weekName}>{w.name}</span>
          <RuleFields
            rule={rules[w.key]}
            disabled={!canEdit || pending}
            onChange={(next) => {
              setSaved(false);
              setRules({ ...rules, [w.key]: next });
            }}
          />
        </div>
      ))}

      {error && <p className={styles.error}>{error}</p>}
      {saved && <p className={styles.ok}>შენახულია.</p>}

      {canEdit && (
        <div className={styles.actions}>
          <button
            type="button"
            className="btn btn-primary"
            disabled={pending}
            onClick={() =>
              start(async () => {
                setError(null);
                const result = await saveWeekdays(rules);
                if (result.error) setError(result.error);
                else setSaved(true);
              })
            }
          >
            კვირის შენახვა
          </button>
        </div>
      )}
    </section>
  );
}

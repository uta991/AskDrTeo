'use client';

import { useState, useTransition } from 'react';
import { saveChecklist, saveVaccines } from './actions';
import type { ChecklistGroup, GuideActionState, GuideVaccine } from './types';
import styles from '../admin.module.css';
import g from './guides.module.css';

/*
 * ჩეკლისტი და აცრები მთლიანად ერთად ინახება. არსებულ ჩანაწერებს
 * `key` თან მიჰყვება — მასზეა მიბმული მშობლის მონიშნული პუნქტები,
 * ამიტომ ტექსტის გასწორება მონიშვნას არ აქრობს. ახალს key არ აქვს
 * და სერვერი თავად ანიჭებს.
 */

function Status({ state }: { state: GuideActionState }) {
  if (state.error) return <p className={styles.actionError}>{state.error}</p>;
  if (state.notice) return <p className={styles.actionNotice}>{state.notice}</p>;
  return null;
}

export function ChecklistEditor({
  guideId,
  initial,
}: {
  guideId: string;
  initial: ChecklistGroup[] | null;
}) {
  const [groups, setGroups] = useState<ChecklistGroup[]>(initial ?? []);
  const [state, setState] = useState<GuideActionState>({});
  const [pending, startTransition] = useTransition();

  const updateGroup = (gi: number, patch: Partial<ChecklistGroup>) =>
    setGroups(groups.map((group, i) => (i === gi ? { ...group, ...patch } : group)));

  const updateItem = (gi: number, ii: number, patch: Partial<ChecklistGroup['items'][number]>) =>
    updateGroup(gi, {
      items: groups[gi].items.map((item, i) => (i === ii ? { ...item, ...patch } : item)),
    });

  const save = () => {
    const payload = groups.map((group) => ({
      ...(group.key ? { key: group.key } : {}),
      title: group.title.trim(),
      items: group.items.map((item) => ({
        ...(item.key ? { key: item.key } : {}),
        label: item.label.trim(),
        ...(item.hint?.trim() ? { hint: item.hint.trim() } : {}),
      })),
    }));

    startTransition(async () => {
      const result = await saveChecklist(guideId, payload);
      if (result.saved) setGroups(result.saved);
      setState(result);
    });
  };

  return (
    <details className={g.secondary}>
      <summary className={g.summary}>
        ჩეკლისტი <span className={styles.count}>({groups.length} ჯგუფი)</span>
      </summary>
      <p className={styles.hint}>საჭიროა მხოლოდ მოგზაურობის ტიპის გზამკვლევისთვის.</p>

      {groups.map((group, gi) => (
        <div key={group.key ?? `new-${gi}`} className={g.group}>
          <div className={g.inlineRow}>
            <input
              value={group.title}
              onChange={(e) => updateGroup(gi, { title: e.target.value })}
              className={styles.input}
              placeholder="ჯგუფის სათაური"
            />
            <button
              type="button"
              className={styles.purgeLink}
              onClick={() => setGroups(groups.filter((_, i) => i !== gi))}
            >
              ჯგუფის წაშლა
            </button>
          </div>

          {group.items.map((item, ii) => (
            <div key={item.key ?? `new-${ii}`} className={g.inlineRow}>
              <input
                value={item.label}
                onChange={(e) => updateItem(gi, ii, { label: e.target.value })}
                className={styles.input}
                placeholder="პუნქტი"
              />
              <input
                value={item.hint ?? ''}
                onChange={(e) => updateItem(gi, ii, { hint: e.target.value })}
                className={styles.input}
                placeholder="განმარტება (არასავალდებულო)"
              />
              <button
                type="button"
                className={styles.purgeLink}
                onClick={() =>
                  updateGroup(gi, { items: group.items.filter((_, i) => i !== ii) })
                }
              >
                წაშლა
              </button>
            </div>
          ))}

          <button
            type="button"
            className={styles.outlineButton}
            onClick={() => updateGroup(gi, { items: [...group.items, { label: '' }] })}
          >
            + პუნქტი
          </button>
        </div>
      ))}

      <Status state={state} />

      <div className={styles.confirmRow}>
        <button
          type="button"
          className={styles.outlineButton}
          onClick={() => setGroups([...groups, { title: '', items: [] }])}
        >
          + ჯგუფი
        </button>
        <button type="button" className="btn btn-primary" disabled={pending} onClick={save}>
          {pending ? 'ინახება…' : 'ჩეკლისტის შენახვა'}
        </button>
      </div>
    </details>
  );
}

export function VaccinesEditor({
  guideId,
  initial,
}: {
  guideId: string;
  initial: GuideVaccine[] | null;
}) {
  const [rows, setRows] = useState<GuideVaccine[]>(initial ?? []);
  const [state, setState] = useState<GuideActionState>({});
  const [pending, startTransition] = useTransition();

  const update = (index: number, patch: Partial<GuideVaccine>) =>
    setRows(rows.map((row, i) => (i === index ? { ...row, ...patch } : row)));

  const save = () => {
    const payload = rows.map((row) => ({
      ...(row.key ? { key: row.key } : {}),
      name: row.name.trim(),
      note: row.note.trim(),
    }));

    startTransition(async () => {
      const result = await saveVaccines(guideId, payload);
      if (result.saved) setRows(result.saved);
      setState(result);
    });
  };

  return (
    <details className={g.secondary}>
      <summary className={g.summary}>
        აცრები <span className={styles.count}>({rows.length})</span>
      </summary>
      <p className={styles.hint}>საჭიროა მხოლოდ მოგზაურობის ტიპის გზამკვლევისთვის.</p>

      {rows.map((row, index) => (
        <div key={row.key ?? `new-${index}`} className={g.inlineRow}>
          <input
            value={row.name}
            onChange={(e) => update(index, { name: e.target.value })}
            className={styles.input}
            placeholder="აცრა"
          />
          <input
            value={row.note}
            onChange={(e) => update(index, { note: e.target.value })}
            className={styles.input}
            placeholder="შენიშვნა"
          />
          <button
            type="button"
            className={styles.purgeLink}
            onClick={() => setRows(rows.filter((_, i) => i !== index))}
          >
            წაშლა
          </button>
        </div>
      ))}

      <Status state={state} />

      <div className={styles.confirmRow}>
        <button
          type="button"
          className={styles.outlineButton}
          onClick={() => setRows([...rows, { name: '', note: '' }])}
        >
          + აცრა
        </button>
        <button type="button" className="btn btn-primary" disabled={pending} onClick={save}>
          {pending ? 'ინახება…' : 'აცრების შენახვა'}
        </button>
      </div>
    </details>
  );
}

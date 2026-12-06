import type { Medication } from '@/lib/medications';

/** სერვერის მოთხოვნა სრულ ჩანაწერს ითხოვს — ცხრილიდან ჩართვა/გამორთვისთვის. */
export function toInput(m: Medication) {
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
    doseUnit: m.doseUnit === 'MG' ? ('MG' as const) : ('ML' as const),
    note: m.note ?? undefined,
    sortOrder: m.sortOrder ?? 0,
  };
}

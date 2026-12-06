/**
 * პედიატრიული დოზების გამოთვლა — ერთადერთი წყარო.
 *
 * ვები და აპლიკაცია ორივე აქედან ითვლიან. ადრე ლოგიკა ორ ადგილას ეწერა
 * და ერთში შესწორება მეორეს არ ეხებოდა — ორი პლატფორმა სხვადასხვა
 * დოზას აჩვენებდა. დოზირებაზე ეს დაუშვებელია, ამიტომ კოდი ცალკე
 * პაკეტშია და დუბლირება ფიზიკურად შეუძლებელია.
 *
 * თავად ცნობარი (რომელი წამალი, რა დოზა) ბაზაშია და ექიმი რედაქტირებს —
 * აქ მხოლოდ ფორმულა და უსაფრთხოების ზღვრებია.
 */

/** წამლის ფორმა: სიროფი (მლ-ით), აბი ან სანთელი (ცალობით) */
export type MedicationForm = 'SYRUP' | 'TABLET' | 'SUPPOSITORY';

export const MEDICATION_FORMS: { value: MedicationForm; label: string }[] = [
  { value: 'SYRUP', label: 'სიროფი' },
  { value: 'TABLET', label: 'აბი' },
  { value: 'SUPPOSITORY', label: 'სანთელი' },
];

export interface Concentration {
  /** როგორ წერია შეფუთვაზე — მომხმარებელი ასე ცნობს */
  label: string;
  /** სიროფში: მგ `ml` მილილიტრში. აბსა და სანთელში: მგ ერთ ცალში (ml = 1) */
  mg: number;
  ml: number;
  /** ძველ ჩანაწერებს არ აქვს — მაშინ სიროფია */
  form?: MedicationForm;
}

/** სიროფია (დოზა მლ-ში) თუ აბი / სანთელი (დოზა მგ-ში). */
export const isLiquid = (c?: Pick<Concentration, 'form'> | null) => !c?.form || c.form === 'SYRUP';

/** შეფუთვის აღწერა: „სიროფი 120 მგ / 5 მლ", „სანთელი 125 მგ". */
export function concentrationLabel(form: MedicationForm | undefined, mg: number | string, ml: number | string): string {
  const name = MEDICATION_FORMS.find((f) => f.value === (form ?? 'SYRUP'))!.label;
  return isLiquid({ form }) ? `${name} ${mg} მგ / ${ml} მლ` : `${name} ${mg} მგ`;
}

/** ასაკობრივი საფეხური — `untilMonths` ამ ზღვრამდე (არაჩათვლით) მოქმედებს. */
export interface AgeBand {
  untilMonths: number;
  mg: number;
  label: string;
}

export interface Medication {
  id: string;
  slug: string;
  name: string;
  dosingType: 'PER_KG' | 'BY_AGE';
  mgPerKgMin: number | null;
  mgPerKgMax: number | null;
  ageBands: AgeBand[] | null;
  /** მიღებებს შორის ინტერვალი საათებში */
  intervalHoursMin: number;
  intervalHoursMax: number;
  /** მაქსიმალური თერაპიული დოზა 24 საათში, მგ */
  maxDailyMg: number;
  /** ამ ასაკამდე საერთოდ არ ითვლება */
  minAgeMonths: number;
  /** ამ წონაზე ნაკლებზე დოზა არ გამოითვლება — ინდივიდუალური დანიშვნაა */
  minWeightKg: number;
  concentrations: Concentration[];
  isActive?: boolean;
  sortOrder?: number;
  /** ეკრანზე გამოსატანი განმარტება */
  note?: string | null;
}

/**
 * კალკულატორის ყველა ტექსტი — ადმინი ცვლის პანელიდან.
 *
 * `{name}`, `{months}`, `{mg}` — ჩასასმელი მნიშვნელობები. ის, რაც ადმინს
 * არ შეუცვლია, აქაური ნაგულისხმევით რჩება.
 */
export const DEFAULT_CALCULATOR_TEXTS = {
  title: 'დოზის კალკულატორი',
  subtitle: 'აირჩიეთ წამალი, მიუთითეთ ბავშვის წონა და ასაკი',
  medicationLabel: 'წამალი',
  medicationPlaceholder: 'ჩაწერეთ წამლის სახელი',
  noMatch: 'ასეთი წამალი ცნობარში არ არის',
  brandHint:
    'თქვენს წამალს შეიძლება სხვა სახელი ერქვას — მთავარია, შემადგენლობაში '
    + 'იგივე მოქმედი ნივთიერება იყოს, რაც აქ აირჩიეთ.',
  weightLabel: 'ბავშვის წონა (კგ)',
  yearsLabel: 'ასაკი — წელი',
  monthsLabel: 'თვე',
  concentrationLabel: 'ფორმა და კონცენტრაცია — სიროფი, აბი, სანთელი',
  concentrationHint: 'შეამოწმეთ შეფუთვაზე — დოზა სწორედ ამაზეა დამოკიდებული.',
  emptyPrompt: 'შეიყვანეთ წონა და ასაკი და დააჭირეთ „გამოთვლა“',
  calculateButton: 'გამოთვლა',
  weightMissing: 'ჩაწერეთ ბავშვის წონა — 0 კგ ვერ იქნება',
  ageMissing: 'ჩაწერეთ ბავშვის ასაკი — 0 წელი და 0 თვე ვერ იქნება',
  singleDoseLabel: 'ერთჯერადი დოზა',
  intervalLabel: 'მიღების ინტერვალი',
  dailyMaxLabel: 'დღეში მაქსიმუმ',
  bandLabel: 'ასაკობრივი საფეხური',
  disclaimer:
    'გამოთვლა საორიენტაციოა და ექიმის დანიშნულებას არ ცვლის. ზუსტი დოზა '
    + 'დიაგნოზზე, თანმხლებ დაავადებებსა და სხვა მედიკამენტებზეა დამოკიდებული.',
  blockedMinAge: '{name} {months} თვემდე არ გამოიყენება — მიმართეთ პედიატრს.',
  blockedMinWeight: 'მიმართეთ პედიატრს ინდივიდუალური დოზირებისთვის.',
  blockedAgeRange: 'ასაკი ცნობარის დიაპაზონს სცდება — მიმართეთ ექიმს.',
  cappedWarning: 'გამოთვლილი დოზა თერაპიულ ზღვარს აჭარბებდა — შემცირებულია {mg} მგ-მდე.',
} as const;

export type CalculatorTexts = { -readonly [K in keyof typeof DEFAULT_CALCULATOR_TEXTS]: string };

/**
 * კალკულატორის ველების შემოწმება „გამოთვლაზე": წონა და ასაკი ნულზე
 * მეტი უნდა იყოს. აბრუნებს შეცდომის ტექსტს ან null-ს.
 */
export function checkCalculatorInput(
  weightKg: number,
  ageMonths: number,
  texts: Pick<CalculatorTexts, 'weightMissing' | 'ageMissing'> = DEFAULT_CALCULATOR_TEXTS,
): string | null {
  if (!Number.isFinite(weightKg) || weightKg <= 0) return texts.weightMissing;
  if (!Number.isFinite(ageMonths) || ageMonths <= 0) return texts.ageMissing;
  return null;
}

/** შენახული ტექსტები ნაგულისხმევთან — ცარიელი ან უცნობი ველი იგნორდება. */
export function withDefaultTexts(stored?: Partial<Record<string, unknown>> | null): CalculatorTexts {
  const texts = { ...DEFAULT_CALCULATOR_TEXTS } as CalculatorTexts;
  for (const key of Object.keys(texts) as (keyof CalculatorTexts)[]) {
    const value = stored?.[key];
    if (typeof value === 'string' && value.trim()) texts[key] = value;
  }
  return texts;
}

const fill = (template: string, values: Record<string, string | number>) =>
  template.replace(/\{(\w+)\}/g, (match, key: string) => (key in values ? String(values[key]) : match));

export interface DoseResult {
  singleMgMin: number;
  singleMgMax: number;
  singleMlMin?: number;
  singleMlMax?: number;
  dailyMaxMg: number;
  /** მაქსიმუმ რამდენჯერ შეიძლება მიღება 24 საათში (უმოკლესი ინტერვალით) */
  dosesPerDay: number;
  /** მინიმუმ რამდენჯერ — უგრძესი ინტერვალით. 6–8 სთ → 3, 6 სთ → 4 */
  dosesPerDayMin: number;
  /** ეკრანისთვის: „4" ან „3–4" */
  dosesPerDayText: string;
  /** ლიმიტმა შეზღუდა თუ არა ერთჯერადი დოზა */
  cappedBySingleLimit: boolean;
  /** ასაკობრივი საფეხური, თუ დოზა ასეა განსაზღვრული */
  bandLabel?: string;
  warnings: string[];
}

export interface DoseBlocked {
  blocked: string;
}

/**
 * დოზის გამოთვლა.
 *
 * თანმიმდევრობა მნიშვნელოვანია: ჯერ ასაკი და წონა იბლოკება, მერე დოზა
 * ითვლება და ბოლოს დღიური ლიმიტით იჭრება — ასე გამოთვლილი რიცხვი
 * ვერასდროს გასცდება თერაპიულ ზღვარს.
 *
 * ფორმულა: წონა × მგ/კგ × მლ ÷ მგ
 */
export function calculateDose(
  medication: Medication,
  weightKg: number,
  ageMonths: number,
  concentration?: Concentration,
  texts: Pick<CalculatorTexts, 'blockedMinAge' | 'blockedMinWeight' | 'blockedAgeRange' | 'cappedWarning'> = DEFAULT_CALCULATOR_TEXTS,
): DoseResult | DoseBlocked {
  if (ageMonths < medication.minAgeMonths) {
    return {
      blocked: fill(texts.blockedMinAge, { name: medication.name, months: medication.minAgeMonths }),
    };
  }

  // წონის ქვედა ზღვარი — ასეთ პატარებზე დოზა ინდივიდუალურად ინიშნება
  if (weightKg < medication.minWeightKg) {
    return { blocked: fill(texts.blockedMinWeight, { name: medication.name }) };
  }

  const warnings: string[] = [];

  // ყოველ 6–8 საათში = დღეში 3–4-ჯერ. ერთჯერადი ზღვარი უხშირესი
  // მიღებით ითვლება — 4-ჯერ მიცემის შემთხვევაშიც დღიური ჯამი ლიმიტს ვერ გასცდება
  const dosesPerDay = Math.max(1, Math.floor(24 / medication.intervalHoursMin));
  const dosesPerDayMin = Math.max(1, Math.floor(24 / medication.intervalHoursMax));
  const dosesPerDayText =
    dosesPerDayMin === dosesPerDay ? String(dosesPerDay) : `${dosesPerDayMin}–${dosesPerDay}`;
  const maxSingleMg = medication.maxDailyMg / dosesPerDay;

  let bandLabel: string | undefined;
  let raw: { min: number; max: number };

  if (medication.dosingType === 'PER_KG') {
    raw = {
      min: weightKg * (medication.mgPerKgMin ?? 0),
      max: weightKg * (medication.mgPerKgMax ?? 0),
    };
  } else {
    const band = (medication.ageBands ?? []).find((b) => ageMonths < b.untilMonths);
    if (!band) return { blocked: fill(texts.blockedAgeRange, { name: medication.name }) };

    raw = { min: band.mg, max: band.mg };
    bandLabel = band.label;
  }

  const singleMgMin = Math.min(raw.min, maxSingleMg);
  const singleMgMax = Math.min(raw.max, maxSingleMg);
  const cappedBySingleLimit = raw.max > maxSingleMg;

  if (cappedBySingleLimit) {
    warnings.push(fill(texts.cappedWarning, { name: medication.name, mg: round(maxSingleMg) }));
  }

  const result: DoseResult = {
    singleMgMin: round(singleMgMin),
    singleMgMax: round(singleMgMax),
    dailyMaxMg: medication.maxDailyMg,
    dosesPerDay,
    dosesPerDayMin,
    dosesPerDayText,
    cappedBySingleLimit,
    bandLabel,
    warnings,
  };

  if (concentration) {
    const toMl = (mg: number) => round((mg * concentration.ml) / concentration.mg, 2);
    result.singleMlMin = toMl(singleMgMin);
    result.singleMlMax = toMl(singleMgMax);
  }

  return result;
}

function round(value: number, digits = 1): number {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

// ─── ძებნა და იდენტიფიკატორი ──────────────────────────────────────

const GEORGIAN_TO_LATIN: Record<string, string> = {
  ა: 'a', ბ: 'b', გ: 'g', დ: 'd', ე: 'e', ვ: 'v', ზ: 'z', თ: 't', ი: 'i', კ: 'k',
  ლ: 'l', მ: 'm', ნ: 'n', ო: 'o', პ: 'p', ჟ: 'zh', რ: 'r', ს: 's', ტ: 't', უ: 'u',
  ფ: 'p', ქ: 'k', ღ: 'gh', ყ: 'k', შ: 'sh', ჩ: 'ch', ც: 'ts', ძ: 'dz', წ: 'ts',
  ჭ: 'ch', ხ: 'kh', ჯ: 'j', ჰ: 'h',
};

/** ქართული ასოები ლათინურად: „პარაცეტამოლი" → „paratsetamoli". */
export function toLatin(text: string): string {
  return [...text.toLowerCase()].map((ch) => GEORGIAN_TO_LATIN[ch] ?? ch).join('');
}

/** ლათინური, ციფრები და ტირე — ბმულისა და იდენტიფიკატორისთვის. */
export function slugify(name: string): string {
  return toLatin(name)
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
}

const squash = (text: string) => toLatin(text).replace(/[^a-z0-9]/g, '');

/**
 * ემთხვევა თუ არა წამალი ჩაწერილს.
 *
 * მშობელი სახელს როგორც მოუვა, ისე წერს — ქართულად, ლათინურად,
 * ნაწილობრივ. ამიტომ ორივე მხარე ლათინურად გადაგვყავს და ვადარებთ
 * სახელსაც და იდენტიფიკატორსაც („parac" → პარაცეტამოლი).
 */
export function matchesMedication(
  medication: Pick<Medication, 'name' | 'slug'>,
  query: string,
): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  if (medication.name.toLowerCase().includes(q)) return true;

  const needle = squash(q);
  if (!needle) return false;
  return squash(medication.name).includes(needle) || squash(medication.slug).includes(needle);
}

/** ძებნის შედეგი: ჯერ ისინი, რომელთა სახელიც ჩაწერილით იწყება. */
export function searchMedications<T extends Pick<Medication, 'name' | 'slug'>>(
  medications: T[],
  query: string,
): T[] {
  const q = query.trim().toLowerCase();
  const found = medications.filter((m) => matchesMedication(m, q));
  if (!q) return found;
  const starts = (m: T) =>
    m.name.toLowerCase().startsWith(q) || toLatin(m.name).startsWith(toLatin(q)) || m.slug.startsWith(q);
  return [...found.filter(starts), ...found.filter((m) => !starts(m))];
}

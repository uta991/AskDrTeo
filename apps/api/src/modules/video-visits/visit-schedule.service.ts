import { BadRequestException, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '@/common/prisma/prisma.service';
import { tbilisiDayKey } from '@/common/utils/tbilisi-time';
import { DAILY_CAPACITY } from './video-visits.config';

/**
 * ვიდეო ვიზიტის განრიგი — ადმინი პანელიდან მართავს.
 *
 * კვირის თითო დღეს აქვს: ტარდება თუ არა, დღეში რამდენი ჯავშანი
 * მიიღება და რა საათებში (მშობელს უჩანს, ექიმი ამ შუალედში ნიშნავს
 * ზუსტ დროს). ცალკეულ თარიღს შეიძლება საკუთარი წესი ჰქონდეს —
 * მაგ. დღესასწაულზე დაკეტვა.
 *
 * ინახება `app_settings`-ში ერთ ჩანაწერად; სანამ ადმინი არაფერს
 * შეცვლის, ძველი ქცევა რჩება — ყოველდღე, DAILY_CAPACITY ადგილი.
 */

const SETTING_KEY = 'video_visit_schedule';

export interface DayRule {
  open: boolean;
  capacity: number;
  /** "HH:MM" თბილისის დროით; null — საათი არ არის მითითებული */
  from: string | null;
  to: string | null;
}

export interface DateException extends DayRule {
  /** "YYYY-MM-DD" */
  date: string;
}

export interface VisitSchedule {
  /** გასაღები: 0 = კვირა, 1 = ორშაბათი … 6 = შაბათი */
  weekdays: Record<string, DayRule>;
  exceptions: DateException[];
}

const MAX_CAPACITY = 50;
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export function defaultSchedule(): VisitSchedule {
  const weekdays: Record<string, DayRule> = {};
  for (let day = 0; day < 7; day += 1) {
    weekdays[String(day)] = { open: true, capacity: DAILY_CAPACITY, from: null, to: null };
  }
  return { weekdays, exceptions: [] };
}

/** "YYYY-MM-DD" → კვირის დღე (0–6), კალენდარული თარიღით, დროის სარტყლის გარეშე. */
function weekdayOf(dayKey: string): number {
  const [y, m, d] = dayKey.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

@Injectable()
export class VisitScheduleService {
  constructor(private readonly prisma: PrismaService) {}

  async get(): Promise<VisitSchedule> {
    const row = await this.prisma.appSetting.findUnique({ where: { key: SETTING_KEY } });
    if (!row) return defaultSchedule();

    // შენახულს ნაგულისხმევთან ვაერთებთ — დაკარგული დღე ღიად ჩაითვლება
    const stored = row.value as unknown as Partial<VisitSchedule>;
    const base = defaultSchedule();
    return {
      weekdays: { ...base.weekdays, ...(stored.weekdays ?? {}) },
      exceptions: Array.isArray(stored.exceptions) ? stored.exceptions : [],
    };
  }

  async save(input: VisitSchedule): Promise<VisitSchedule> {
    const clean = this.validate(input);
    await this.prisma.appSetting.upsert({
      where: { key: SETTING_KEY },
      create: {
        key: SETTING_KEY,
        value: clean as unknown as Prisma.InputJsonValue,
        description: 'ვიდეო ვიზიტის განრიგი — დღეები, ტევადობა, საათები',
      },
      update: { value: clean as unknown as Prisma.InputJsonValue },
    });
    return clean;
  }

  /** ერთი თარიღის წესი კალენდრიდან — არსებულს ცვლის. */
  async setDay(input: DateException): Promise<VisitSchedule> {
    const schedule = await this.get();
    const rest = schedule.exceptions.filter((item) => item.date !== input.date);
    return this.save({ ...schedule, exceptions: [...rest, input] });
  }

  /** თარიღი კვირის დღის ჩვეულ წესს უბრუნდება. */
  async clearDay(date: string): Promise<VisitSchedule> {
    const schedule = await this.get();
    return this.save({
      ...schedule,
      exceptions: schedule.exceptions.filter((item) => item.date !== date),
    });
  }

  /** კონკრეტული დღის წესი: ჯერ გამონაკლისი, მერე კვირის დღე. */
  ruleFor(schedule: VisitSchedule, date: Date): DayRule {
    const key = tbilisiDayKey(date);
    const exception = schedule.exceptions.find((item) => item.date === key);
    if (exception) return exception;
    return schedule.weekdays[String(weekdayOf(key))] ?? defaultSchedule().weekdays['1'];
  }

  /** წესი ცალკე თარიღისთვისაა დაყენებული თუ კვირის დღიდან მოდის. */
  isCustom(schedule: VisitSchedule, date: Date): boolean {
    const key = tbilisiDayKey(date);
    return schedule.exceptions.some((item) => item.date === key);
  }

  /** ტევადობა — დაკეტილ დღეს 0. */
  capacityOf(rule: DayRule): number {
    return rule.open ? rule.capacity : 0;
  }

  // ─── შიდა ────────────────────────────────────────────────────────────

  private validate(input: VisitSchedule): VisitSchedule {
    if (!input || typeof input !== 'object') throw new BadRequestException('განრიგი არასწორია');

    const weekdays: Record<string, DayRule> = {};
    for (let day = 0; day < 7; day += 1) {
      weekdays[String(day)] = this.validateRule(input.weekdays?.[String(day)], `დღე ${day}`);
    }

    const seen = new Set<string>();
    const today = tbilisiDayKey(new Date());
    const exceptions: DateException[] = [];
    for (const item of Array.isArray(input.exceptions) ? input.exceptions : []) {
      if (!item || !DATE_RE.test(String(item.date))) {
        throw new BadRequestException('გამონაკლისის თარიღი არასწორია');
      }
      // წარსული თარიღი აღარაფერს ცვლის — სიას არ ვტვირთავთ
      if (item.date < today) continue;
      if (seen.has(item.date)) throw new BadRequestException(`${item.date} ორჯერაა მითითებული`);
      seen.add(item.date);
      exceptions.push({ date: item.date, ...this.validateRule(item, item.date) });
    }
    exceptions.sort((a, b) => a.date.localeCompare(b.date));

    return { weekdays, exceptions };
  }

  private validateRule(rule: Partial<DayRule> | undefined, label: string): DayRule {
    const open = Boolean(rule?.open);
    const capacity = Math.trunc(Number(rule?.capacity ?? 0));
    const from = rule?.from ? String(rule.from) : null;
    const to = rule?.to ? String(rule.to) : null;

    if (open) {
      if (!Number.isFinite(capacity) || capacity < 1 || capacity > MAX_CAPACITY) {
        throw new BadRequestException(`${label}: ჯავშნების რაოდენობა 1-დან ${MAX_CAPACITY}-მდე უნდა იყოს`);
      }
    }
    if ((from && !TIME_RE.test(from)) || (to && !TIME_RE.test(to))) {
      throw new BadRequestException(`${label}: საათი არასწორია`);
    }
    if (Boolean(from) !== Boolean(to)) {
      throw new BadRequestException(`${label}: მიუთითეთ საათის დასაწყისიც და დასასრულიც`);
    }
    if (from && to && from >= to) {
      throw new BadRequestException(`${label}: დასრულება დაწყებაზე გვიან უნდა იყოს`);
    }

    return {
      open,
      capacity: open ? capacity : Math.max(0, Number.isFinite(capacity) ? capacity : 0),
      from,
      to,
    };
  }
}

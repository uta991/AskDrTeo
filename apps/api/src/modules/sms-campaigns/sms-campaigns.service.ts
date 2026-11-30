import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import {
  AuditAction,
  Prisma,
  SmsCampaignStatus,
  SubscriptionStatus,
  UserRole,
  UserStatus,
} from '@prisma/client';
import { PrismaService } from '@/common/prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { SmsService } from '../sms/sms.service';
import type { AudienceDto, ContactsQueryDto } from './dto/audience.dto';

const PAGE_SIZE = 50;

/** ყოველ SMS-ს ბოლოში ემატება — თანხმობის გაუქმების გზა კანონით სავალდებულოა. */
export const OPT_OUT_FOOTER = '\nგამორთვა: askdrteo.com/profile';

/** ერთდროულად რამდენი SMS — provider-ს არ ვაწვებით. */
const CONCURRENCY = 4;

/**
 * ტელეფონიდან გაგზავნისას — სათითაოდ და პაუზით. ტელეფონი FST-თან
 * საერთოა და შესვლის კოდებიც მასზე მიდის: რიგი არ უნდა გაიჭედოს, ოპერატორმა
 * კი ერთბაშად ასობით SMS სპამად არ უნდა ჩათვალოს SIM.
 */
const PHONE_DELAY_MS = 4_000;

export interface Contact {
  id: string;
  firstName: string;
  lastName: string;
  phone: string;
  email: string | null;
  consent: boolean;
  paid: boolean;
  children: { firstName: string; ageMonths: number }[];
  createdAt: Date;
}

/**
 * საკონტაქტო ბაზა და მასობრივი SMS.
 *
 * კონტაქტები რეგისტრირებული მშობლებია. გაგზავნა მხოლოდ მათ, ვინც
 * სიახლეებსა და მილოცვებზე თანხმობა მისცა (`marketingConsentAt`) —
 * ეს კანონის მოთხოვნაა. თითოეულ SMS-ს გამორთვის გზა ახლავს.
 *
 * გაგზავნა ფონურად მიდის SMS Office-ით, შესვლის კოდების არხს არ ტვირთავს.
 */
@Injectable()
export class SmsCampaignsService {
  private readonly logger = new Logger(SmsCampaignsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly sms: SmsService,
    private readonly audit: AuditService,
  ) {}

  // ─── კონტაქტები ────────────────────────────────────────────────────────

  async contacts(query: ContactsQueryDto) {
    const where = this.where(query, query.consent ?? 'all', query.search);
    const page = query.page ?? 1;

    const [total, consented, users] = await Promise.all([
      this.prisma.user.count({ where }),
      this.prisma.user.count({ where: this.where(query, 'yes', query.search) }),
      this.prisma.user.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * PAGE_SIZE,
        take: PAGE_SIZE,
        select: CONTACT_SELECT,
      }),
    ]);

    return {
      items: users.map(toContact),
      total,
      consented,
      page,
      pages: Math.max(1, Math.ceil(total / PAGE_SIZE)),
      bulkConfigured: this.sms.bulkConfigured,
      bulkChannel: this.sms.bulkChannel,
    };
  }

  /** სრული სია CSV-ად — Excel-ში გასახსნელად. */
  async contactsCsv(query: ContactsQueryDto): Promise<string> {
    const users = await this.prisma.user.findMany({
      where: this.where(query, query.consent ?? 'all', query.search),
      orderBy: { createdAt: 'desc' },
      select: CONTACT_SELECT,
    });

    const rows = users.map(toContact).map((c) => [
      c.firstName,
      c.lastName,
      c.phone,
      c.email ?? '',
      c.paid ? 'ფასიანი' : 'უფასო',
      c.consent ? 'კი' : 'არა',
      c.children.map((ch) => `${ch.firstName} (${ch.ageMonths} თვ.)`).join('; '),
      c.createdAt.toISOString().slice(0, 10),
    ]);

    const header = ['სახელი', 'გვარი', 'ტელეფონი', 'ელ. ფოსტა', 'პაკეტი', 'თანხმობა', 'ბავშვები', 'რეგისტრაცია'];
    // BOM — რომ Excel-მა ქართული სწორად წაიკითხოს
    return '﻿' + [header, ...rows].map((r) => r.map(csvCell).join(',')).join('\r\n');
  }

  // ─── გაგზავნა ──────────────────────────────────────────────────────────

  /** რამდენს მიუვა და რამდენი SMS-ია ერთი შეტყობინება. */
  async preview(body: string, audience: AudienceDto) {
    const recipients = await this.prisma.user.count({ where: this.where(audience, 'yes') });
    const text = body.trim() + OPT_OUT_FOOTER;
    const segments = smsSegments(text);

    return {
      recipients,
      segments,
      totalSms: recipients * segments,
      text,
      bulkConfigured: this.sms.bulkConfigured,
      bulkChannel: this.sms.bulkChannel,
    };
  }

  async start(body: string, audience: AudienceDto, actorId: string) {
    if (!this.sms.bulkConfigured) {
      throw new BadRequestException(
        'SMS-ის გაგზავნის არხი არ არის გამართული',
      );
    }

    const users = await this.prisma.user.findMany({
      where: this.where(audience, 'yes'),
      select: { id: true, phone: true },
    });
    if (!users.length) throw new BadRequestException('ამ ფილტრით თანხმობის მქონე მშობელი არ არის');

    const text = body.trim() + OPT_OUT_FOOTER;
    const campaign = await this.prisma.smsCampaign.create({
      data: {
        body: text,
        audience: audience as unknown as Prisma.InputJsonValue,
        total: users.length,
        createdById: actorId,
      },
    });

    await this.audit.record({
      actorId,
      action: AuditAction.CREATE,
      entityType: 'SmsCampaign',
      entityId: campaign.id,
      after: { recipients: users.length, audience },
    });

    // ფონურად — ადმინი პასუხს არ ელოდება, სიაში პროგრესს ხედავს
    void this.run(campaign.id, text, users.filter((u): u is { id: string; phone: string } => !!u.phone));

    return campaign;
  }

  list() {
    return this.prisma.smsCampaign.findMany({
      orderBy: { createdAt: 'desc' },
      take: 50,
      include: { createdBy: { select: { firstName: true, lastName: true } } },
    });
  }

  private async run(id: string, text: string, users: { id: string; phone: string }[]) {
    let sent = 0;
    let failed = 0;
    const queue = [...users];
    const viaPhone = this.sms.bulkChannel === 'phone';

    const worker = async () => {
      for (let user = queue.shift(); user; user = queue.shift()) {
        const ok = await this.sms.send({
          phone: user.phone,
          body: text,
          userId: user.id,
          templateKey: `campaign:${id}`,
          channel: 'bulk',
        });
        if (ok) sent += 1;
        else failed += 1;

        if (viaPhone && queue.length) await new Promise((r) => setTimeout(r, PHONE_DELAY_MS));

        // პროგრესი ბაზაში — ადმინი ისტორიაში ხედავს (ტელეფონით ყოველ
        // შეტყობინებაზე, ისედაც ნელია; SMS Office-ით ყოველ 20-ზე)
        if (viaPhone || (sent + failed) % 20 === 0) {
          await this.prisma.smsCampaign.update({ where: { id }, data: { sent, failed } }).catch(() => undefined);
        }
      }
    };

    try {
      await Promise.all(Array.from({ length: viaPhone ? 1 : CONCURRENCY }, worker));
      await this.prisma.smsCampaign.update({
        where: { id },
        data: {
          sent,
          failed,
          finishedAt: new Date(),
          // ერთიც თუ ვერ გავიდა, მაგრამ დანარჩენი გავიდა — მაინც დასრულებულია
          status: sent > 0 ? SmsCampaignStatus.DONE : SmsCampaignStatus.FAILED,
        },
      });
      this.logger.log(`კამპანია ${id}: გაიგზავნა ${sent}, ვერ გაიგზავნა ${failed}`);
    } catch (error) {
      this.logger.error(`კამპანია ${id} შეწყდა: ${String(error)}`);
      await this.prisma.smsCampaign
        .update({ where: { id }, data: { sent, failed, status: SmsCampaignStatus.FAILED, finishedAt: new Date() } })
        .catch(() => undefined);
    }
  }

  // ─── ფილტრი ────────────────────────────────────────────────────────────

  private where(audience: AudienceDto, consent: 'all' | 'yes' | 'no', search?: string): Prisma.UserWhereInput {
    const and: Prisma.UserWhereInput[] = [
      { role: UserRole.PARENT, deletedAt: null, status: UserStatus.ACTIVE, phone: { not: null } },
    ];

    if (consent === 'yes') and.push({ marketingConsentAt: { not: null } });
    if (consent === 'no') and.push({ marketingConsentAt: null });

    const paidSubscription: Prisma.SubscriptionWhereInput = {
      status: { in: [SubscriptionStatus.ACTIVE, SubscriptionStatus.TRIALING] },
      OR: [{ currentPeriodEnd: null }, { currentPeriodEnd: { gt: new Date() } }],
      plan: { isFree: false },
    };
    if (audience.plan === 'paid') and.push({ subscriptions: { some: paidSubscription } });
    if (audience.plan === 'free') and.push({ subscriptions: { none: paidSubscription } });

    // ასაკი → დაბადების თარიღის დიაპაზონი: უმცროსი ბავშვი ახლახან დაიბადა
    if (audience.minAgeMonths !== undefined || audience.maxAgeMonths !== undefined) {
      const birthDate: Prisma.DateTimeFilter = {};
      if (audience.minAgeMonths !== undefined) birthDate.lte = monthsAgo(audience.minAgeMonths);
      if (audience.maxAgeMonths !== undefined) birthDate.gt = monthsAgo(audience.maxAgeMonths + 1);
      and.push({ children: { some: { deletedAt: null, birthDate } } });
    }

    if (search) {
      and.push({
        OR: [
          { firstName: { contains: search, mode: 'insensitive' } },
          { lastName: { contains: search, mode: 'insensitive' } },
          { phone: { contains: search.replace(/\s/g, '') } },
        ],
      });
    }

    return { AND: and };
  }
}

const CONTACT_SELECT = {
  id: true,
  firstName: true,
  lastName: true,
  phone: true,
  email: true,
  marketingConsentAt: true,
  createdAt: true,
  children: {
    where: { deletedAt: null },
    select: { firstName: true, birthDate: true },
    orderBy: { birthDate: 'desc' },
  },
  subscriptions: {
    where: {
      status: { in: [SubscriptionStatus.ACTIVE, SubscriptionStatus.TRIALING] },
      plan: { isFree: false },
    },
    select: { currentPeriodEnd: true },
  },
} satisfies Prisma.UserSelect;

type ContactRow = Prisma.UserGetPayload<{ select: typeof CONTACT_SELECT }>;

function toContact(user: ContactRow): Contact {
  const now = new Date();
  return {
    id: user.id,
    firstName: user.firstName,
    lastName: user.lastName,
    phone: user.phone ?? '',
    email: user.email,
    consent: !!user.marketingConsentAt,
    paid: user.subscriptions.some((s) => !s.currentPeriodEnd || s.currentPeriodEnd > now),
    children: user.children.map((c) => ({ firstName: c.firstName, ageMonths: ageInMonths(c.birthDate, now) })),
    createdAt: user.createdAt,
  };
}

function monthsAgo(months: number): Date {
  const d = new Date();
  d.setMonth(d.getMonth() - months);
  return d;
}

function ageInMonths(birth: Date, now: Date): number {
  let months = (now.getFullYear() - birth.getFullYear()) * 12 + (now.getMonth() - birth.getMonth());
  if (now.getDate() < birth.getDate()) months -= 1;
  return Math.max(0, months);
}

/**
 * SMS-ების რაოდენობა ერთ შეტყობინებაზე.
 * ქართული ასოები Unicode-ია: 70 სიმბოლო ერთში, გრძელი — 67-ით ნაწილდება.
 * მხოლოდ ლათინური — 160 / 153.
 */
export function smsSegments(text: string): number {
  // eslint-disable-next-line no-control-regex
  const unicode = /[^\x00-\x7F]/.test(text);
  const single = unicode ? 70 : 160;
  const part = unicode ? 67 : 153;
  const length = [...text].length;
  return length <= single ? 1 : Math.ceil(length / part);
}

function csvCell(value: string): string {
  return /[",\r\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
}

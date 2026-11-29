import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { PrismaService } from '@/common/prisma/prisma.service';
import { EntitlementsService } from '../entitlements/entitlements.service';
import { DISCLAIMER, type ChecklistGroup, type TravelVaccine } from './types';

const LOCKED = 'თქვენ არ გაქვთ გააქტიურებული ანგარიში, გთხოვთ გაააქტიუროთ პროფილიდან';

const STAFF: UserRole[] = [UserRole.OPERATOR, UserRole.ADMIN, UserRole.SUPER_ADMIN];

/** ფასი ₾-ში ტექსტად — 500 → „5 ₾", 550 → „5.50 ₾". */
export function formatGel(minor: number): string {
  const value = minor / 100;
  return `${minor % 100 === 0 ? value.toFixed(0) : value.toFixed(2)} ₾`;
}

/**
 * მშობლის გზამკვლევები.
 *
 * შიგთავსი ბაზიდან მოდის და ადმინი ცვლის (AdminGuidesService). წვდომა:
 *  • ფასის გარეშე guide — ანგარიშის გააქტიურებით (`parent_guides`);
 *  • ფასიანი — მხოლოდ ცალკე ყიდვით (GuidePurchase), პაკეტი არ ხსნის.
 * პერსონალი ყველაფერს ხედავს.
 */
@Injectable()
export class GuidesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly entitlements: EntitlementsService,
  ) {}

  /** გამოქვეყნებული გზამკვლევების სია — მენიუსა და ბადისთვის. */
  async list(userId: string) {
    const [guides, owned] = await Promise.all([
      this.prisma.guide.findMany({
        where: { isPublished: true, deletedAt: null },
        orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
        select: { id: true, slug: true, title: true, intro: true, icon: true, accentColor: true, priceMinor: true },
      }),
      this.prisma.guidePurchase.findMany({ where: { userId }, select: { guideId: true } }),
    ]);
    const ownedIds = new Set(owned.map((o) => o.guideId));

    return guides.map(({ id, priceMinor, ...guide }) => ({
      ...guide,
      priceMinor,
      price: priceMinor === null ? null : formatGel(priceMinor),
      owned: priceMinor !== null && ownedIds.has(id),
    }));
  }

  async findOne(slug: string, userId: string, role: UserRole) {
    const guide = await this.prisma.guide.findFirst({
      where: { slug, deletedAt: null, ...(STAFF.includes(role) ? {} : { isPublished: true }) },
      include: { cards: { orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }] } },
    });
    if (!guide) throw new NotFoundException('გზამკვლევი ვერ მოიძებნა');

    await this.assertAccess(guide, userId, role);

    const checklist = (guide.checklist as ChecklistGroup[] | null) ?? null;
    const child = await this.firstChild(userId);
    const checked = checklist && child ? await this.checkedKeys(child.id) : [];

    const videos = guide.videoCategorySlug
      ? await this.prisma.videoCategory.findUnique({
          where: { slug: guide.videoCategorySlug },
          select: { slug: true, name: true, _count: { select: { videos: true } } },
        })
      : null;

    return {
      slug: guide.slug,
      title: guide.title,
      intro: guide.intro,
      icon: guide.icon,
      accentColor: guide.accentColor,
      collapsible: guide.collapsible,
      cards: guide.cards.map((card) => ({
        key: card.id,
        title: card.title,
        meta: card.meta ?? undefined,
        body: card.body,
      })),
      checklist: checklist?.map((group) => ({
        ...group,
        items: group.items.map((item) => ({ ...item, done: checked.includes(item.key) })),
      })),
      vaccines: (guide.vaccines as TravelVaccine[] | null) ?? undefined,
      childName: child?.firstName ?? null,
      // კატეგორია ცარიელი რომ იყოს, ბმულს აზრი არ აქვს
      videos:
        videos && videos._count.videos > 0
          ? { slug: videos.slug, name: videos.name, count: videos._count.videos }
          : null,
      disclaimer: DISCLAIMER,
    };
  }

  /** ერთი პუნქტის მონიშვნა ან მოხსნა. აბრუნებს ახალ მდგომარეობას. */
  async toggle(slug: string, itemKey: string, done: boolean, userId: string, role: UserRole) {
    const guide = await this.prisma.guide.findFirst({ where: { slug, deletedAt: null } });
    const checklist = (guide?.checklist as ChecklistGroup[] | null) ?? null;
    if (!guide || !checklist) throw new NotFoundException('ამ გზამკვლევს ჩეკლისტი არ აქვს');

    await this.assertAccess(guide, userId, role);

    const known = checklist.some((group) => group.items.some((item) => item.key === itemKey));
    if (!known) throw new BadRequestException('უცნობი პუნქტი');

    const child = await this.firstChild(userId);
    if (!child) throw new BadRequestException('ჯერ დაამატეთ ბავშვის პროფილი');

    const current = await this.checkedKeys(child.id);
    const next = done
      ? Array.from(new Set([...current, itemKey]))
      : current.filter((key) => key !== itemKey);

    await this.prisma.travelChecklist.upsert({
      where: { childId: child.id },
      create: { childId: child.id, checked: next },
      update: { checked: next },
    });

    return { checked: next };
  }

  /**
   * ყველა მონიშვნის მოხსნა — ახალი მოგზაურობისთვის თავიდან დაწყება.
   * მხოლოდ ამ გზამკვლევის პუნქტები იშლება; სხვა ჩეკლისტს არ ეხება.
   */
  async resetChecklist(slug: string, userId: string, role: UserRole) {
    const guide = await this.prisma.guide.findFirst({ where: { slug, deletedAt: null } });
    const checklist = (guide?.checklist as ChecklistGroup[] | null) ?? null;
    if (!guide || !checklist) throw new NotFoundException('ამ გზამკვლევს ჩეკლისტი არ აქვს');

    await this.assertAccess(guide, userId, role);

    const child = await this.firstChild(userId);
    if (!child) return { checked: [] as string[] };

    const own = new Set(checklist.flatMap((group) => group.items.map((item) => item.key)));
    const next = (await this.checkedKeys(child.id)).filter((key) => !own.has(key));

    await this.prisma.travelChecklist.updateMany({
      where: { childId: child.id },
      data: { checked: next },
    });

    return { checked: [] as string[] };
  }

  private async assertAccess(
    guide: { id: string; priceMinor: number | null },
    userId: string,
    role: UserRole,
  ): Promise<void> {
    if (STAFF.includes(role)) return;

    if (guide.priceMinor !== null) {
      const owned = await this.prisma.guidePurchase.findUnique({
        where: { userId_guideId: { userId, guideId: guide.id } },
      });
      if (owned) return;
      throw new ForbiddenException({
        message: `ეს გზამკვლევი ცალკე იყიდება — ${formatGel(guide.priceMinor)}`,
        purchaseRequired: true,
        priceMinor: guide.priceMinor,
      });
    }

    if (await this.entitlements.can(userId, 'parent_guides')) return;
    throw new ForbiddenException(LOCKED);
  }

  private firstChild(userId: string) {
    return this.prisma.child.findFirst({
      where: { parentId: userId, deletedAt: null },
      orderBy: { createdAt: 'asc' },
      select: { id: true, firstName: true },
    });
  }

  private async checkedKeys(childId: string): Promise<string[]> {
    const row = await this.prisma.travelChecklist.findUnique({
      where: { childId },
      select: { checked: true },
    });
    return row?.checked ?? [];
  }
}


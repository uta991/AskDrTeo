import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { AuditAction, Prisma } from '@prisma/client';
import { randomBytes } from 'node:crypto';
import { PrismaService } from '@/common/prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import type {
  ChecklistDto,
  CreateGuideDto,
  GuideCardDto,
  UpdateGuideCardDto,
  UpdateGuideDto,
  VaccinesDto,
} from './dto/guide.dto';

/** მოკლე შემთხვევითი key — ჩეკლისტის პუნქტი მშობლის მონიშვნას ამით ინახავს. */
const newKey = () => randomBytes(4).toString('hex');

/** სათაურიდან ლათინური slug — ქართული ასოების ტრანსლიტერაცია. */
const GEO: Record<string, string> = {
  ა: 'a', ბ: 'b', გ: 'g', დ: 'd', ე: 'e', ვ: 'v', ზ: 'z', თ: 't', ი: 'i', კ: 'k', ლ: 'l', მ: 'm', ნ: 'n',
  ო: 'o', პ: 'p', ჟ: 'zh', რ: 'r', ს: 's', ტ: 't', უ: 'u', ფ: 'p', ქ: 'k', ღ: 'gh', ყ: 'q', შ: 'sh',
  ჩ: 'ch', ც: 'ts', ძ: 'dz', წ: 'ts', ჭ: 'ch', ხ: 'kh', ჯ: 'j', ჰ: 'h',
};
function slugify(title: string): string {
  const latin = [...title.toLowerCase()].map((c) => GEO[c] ?? c).join('');
  return latin.replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 50) || 'guide';
}

/**
 * გზამკვლევების მართვა ადმინის გვერდიდან.
 *
 * ყოველი ცვლილება ისტორიაში იწერება — სამედიცინო ტექსტზე უნდა ჩანდეს,
 * ვინ და როდის შეცვალა.
 */
@Injectable()
export class AdminGuidesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  list() {
    return this.prisma.guide.findMany({
      where: { deletedAt: null },
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
      include: { _count: { select: { cards: true, purchases: true } } },
    });
  }

  async findOne(id: string) {
    const guide = await this.prisma.guide.findFirst({
      where: { id, deletedAt: null },
      include: { cards: { orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }] } },
    });
    if (!guide) throw new NotFoundException('გზამკვლევი ვერ მოიძებნა');
    return guide;
  }

  async create(dto: CreateGuideDto, actorId: string) {
    const slug = dto.slug || (await this.freeSlug(slugify(dto.title)));
    const last = await this.prisma.guide.aggregate({ _max: { sortOrder: true } });

    const guide = await this.prisma.guide
      .create({
        data: {
          ...dto,
          slug,
          sortOrder: dto.sortOrder ?? (last._max.sortOrder ?? 0) + 1,
          isPublished: dto.isPublished ?? false,
        },
      })
      .catch((error: unknown) => this.rethrowSlug(error));

    await this.record(actorId, AuditAction.CREATE, guide.id, `გზამკვლევი შეიქმნა: ${guide.title}`);
    return guide;
  }

  async update(id: string, dto: UpdateGuideDto, actorId: string) {
    await this.findOne(id);
    const guide = await this.prisma.guide
      .update({ where: { id }, data: dto })
      .catch((error: unknown) => this.rethrowSlug(error));
    await this.record(actorId, AuditAction.UPDATE, id, `გზამკვლევი შეიცვალა: ${guide.title}`);
    return guide;
  }

  /** რბილი წაშლა — ნაყიდი guide-ის ისტორია და გადახდები რჩება. */
  async remove(id: string, actorId: string) {
    const guide = await this.findOne(id);
    await this.prisma.guide.update({
      where: { id },
      // slug თავისუფლდება — იგივე მისამართით ახალი შეიძლება შეიქმნას
      data: { deletedAt: new Date(), isPublished: false, slug: `${guide.slug}--deleted-${newKey()}` },
    });
    await this.record(actorId, AuditAction.DELETE, id, `გზამკვლევი წაიშალა: ${guide.title}`);
    return { id };
  }

  async addCard(guideId: string, dto: GuideCardDto, actorId: string) {
    await this.findOne(guideId);
    const last = await this.prisma.guideCard.aggregate({
      where: { guideId },
      _max: { sortOrder: true },
    });
    const card = await this.prisma.guideCard.create({
      data: { guideId, ...dto, sortOrder: (last._max.sortOrder ?? 0) + 1 },
    });
    await this.record(actorId, AuditAction.CREATE, guideId, `ბარათი დაემატა: ${card.title}`);
    return card;
  }

  async updateCard(cardId: string, dto: UpdateGuideCardDto, actorId: string) {
    const card = await this.prisma.guideCard.findUnique({ where: { id: cardId } });
    if (!card) throw new NotFoundException('ბარათი ვერ მოიძებნა');
    const updated = await this.prisma.guideCard.update({ where: { id: cardId }, data: dto });
    await this.record(actorId, AuditAction.UPDATE, card.guideId, `ბარათი შეიცვალა: ${updated.title}`, {
      before: { title: card.title, meta: card.meta, body: card.body },
    });
    return updated;
  }

  async removeCard(cardId: string, actorId: string) {
    const card = await this.prisma.guideCard.findUnique({ where: { id: cardId } });
    if (!card) throw new NotFoundException('ბარათი ვერ მოიძებნა');
    await this.prisma.guideCard.delete({ where: { id: cardId } });
    await this.record(actorId, AuditAction.DELETE, card.guideId, `ბარათი წაიშალა: ${card.title}`, {
      before: { title: card.title, meta: card.meta, body: card.body },
    });
    return { id: cardId };
  }

  /** ბარათების თანმიმდევრობა — სიაში მითითებული რიგით. */
  async reorderCards(guideId: string, ids: string[]) {
    await this.findOne(guideId);
    await this.prisma.$transaction(
      ids.map((id, index) =>
        this.prisma.guideCard.updateMany({ where: { id, guideId }, data: { sortOrder: index + 1 } }),
      ),
    );
    return this.findOne(guideId);
  }

  /** guide-ების თანმიმდევრობა ბადეში და სიაში. */
  async reorderGuides(ids: string[]) {
    await this.prisma.$transaction(
      ids.map((id, index) => this.prisma.guide.updateMany({ where: { id }, data: { sortOrder: index + 1 } })),
    );
    return this.list();
  }

  /**
   * ჩეკლისტი მთლიანად იცვლება. არსებული key-ები რჩება — თორემ მშობლის
   * მონიშნული პუნქტები მოიხსნებოდა; ახალ პუნქტს key თავად ენიჭება.
   */
  async setChecklist(guideId: string, dto: ChecklistDto, actorId: string) {
    await this.findOne(guideId);
    const groups = dto.groups.map((group) => ({
      key: group.key || newKey(),
      title: group.title,
      items: group.items.map((item) => ({
        key: item.key || newKey(),
        label: item.label,
        ...(item.hint ? { hint: item.hint } : {}),
      })),
    }));
    await this.prisma.guide.update({
      where: { id: guideId },
      data: { checklist: groups.length ? (groups as Prisma.InputJsonValue) : Prisma.DbNull },
    });
    await this.record(actorId, AuditAction.UPDATE, guideId, 'ჩეკლისტი შეიცვალა');
    return this.findOne(guideId);
  }

  async setVaccines(guideId: string, dto: VaccinesDto, actorId: string) {
    await this.findOne(guideId);
    const vaccines = dto.vaccines.map((v) => ({ key: v.key || newKey(), name: v.name, note: v.note }));
    await this.prisma.guide.update({
      where: { id: guideId },
      data: { vaccines: vaccines.length ? (vaccines as Prisma.InputJsonValue) : Prisma.DbNull },
    });
    await this.record(actorId, AuditAction.UPDATE, guideId, 'აცრების სია შეიცვალა');
    return this.findOne(guideId);
  }

  private async freeSlug(base: string): Promise<string> {
    for (let i = 0; i < 50; i++) {
      const slug = i === 0 ? base : `${base}-${i + 1}`;
      if (!(await this.prisma.guide.findUnique({ where: { slug } }))) return slug;
    }
    return `${base}-${newKey()}`;
  }

  private rethrowSlug(error: unknown): never {
    if ((error as { code?: string }).code === 'P2002') {
      throw new ConflictException('ასეთი მისამართი (slug) უკვე არსებობს');
    }
    throw error;
  }

  private record(
    actorId: string,
    action: AuditAction,
    guideId: string,
    description: string,
    extra: { before?: Record<string, unknown> } = {},
  ) {
    return this.audit.record({
      actorId,
      action,
      entityType: 'Guide',
      entityId: guideId,
      description,
      ...extra,
    });
  }
}

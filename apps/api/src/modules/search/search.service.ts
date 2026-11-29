import { Injectable } from '@nestjs/common';
import { VideoStatus } from '@prisma/client';
import { PrismaService } from '@/common/prisma/prisma.service';

export interface SearchHit {
  kind: 'guide' | 'card' | 'medication' | 'video';
  title: string;
  /** მოკლე ამონარიდი საძიებო სიტყვის გარშემო */
  snippet: string | null;
  /** საიტის გზა — აპი მას თავის ეკრანზე გადაიყვანს */
  href: string;
  /** რომელ განყოფილებაშია (ბარათისთვის — გზამკვლევის სახელი) */
  section: string | null;
}

/** ეს გზამკვლევები საკუთარ გვერდზე ცხოვრობს (/newborn), დანარჩენი — /guides/<slug>. */
const OWN_PAGE = new Set(['emergency', 'medications', 'newborn', 'nutrition', 'sleep', 'travel']);

const LIMIT_PER_KIND = 8;
const SNIPPET_RADIUS = 60;

export function guideHref(slug: string): string {
  return OWN_PAGE.has(slug) ? `/${slug}` : `/guides/${slug}`;
}

/**
 * საიტის ძებნა — გზამკვლევები, მათი ბარათები, მედიკამენტები, ვიდეოები.
 *
 * ბაზაში `contains` (ILIKE) საკმარისია: მასალა ასობითაა და არა
 * მილიონობით. ქართულს დიდი/პატარა ასო არ აქვს, ლათინურისთვის კი
 * `insensitive` მუშაობს.
 *
 * შედეგში მხოლოდ სათაური და მოკლე ამონარიდია — სრული ტექსტი გვერდზეა,
 * სადაც წვდომის შემოწმება ჩვეულებრივ ხდება.
 */
@Injectable()
export class SearchService {
  constructor(private readonly prisma: PrismaService) {}

  async search(raw: string): Promise<SearchHit[]> {
    const q = raw.trim().slice(0, 80);
    if (q.length < 2) return [];

    const match = { contains: q, mode: 'insensitive' as const };

    const [guides, cards, medications, videos] = await Promise.all([
      this.prisma.guide.findMany({
        where: { deletedAt: null, isPublished: true, OR: [{ title: match }, { intro: match }] },
        orderBy: { sortOrder: 'asc' },
        take: LIMIT_PER_KIND,
        select: { slug: true, title: true, intro: true },
      }),
      this.prisma.guideCard.findMany({
        where: {
          guide: { deletedAt: null, isPublished: true },
          OR: [{ title: match }, { body: match }, { meta: match }],
        },
        orderBy: [{ guide: { sortOrder: 'asc' } }, { sortOrder: 'asc' }],
        take: LIMIT_PER_KIND * 2,
        select: { title: true, body: true, guide: { select: { slug: true, title: true } } },
      }),
      this.prisma.medication.findMany({
        where: { deletedAt: null, isActive: true, OR: [{ name: match }, { note: match }] },
        take: LIMIT_PER_KIND,
        select: { name: true, note: true },
      }),
      this.prisma.video.findMany({
        where: {
          deletedAt: null,
          status: VideoStatus.PUBLISHED,
          OR: [{ title: match }, { description: match }],
        },
        take: LIMIT_PER_KIND,
        select: { slug: true, title: true, description: true },
      }),
    ]);

    // სათაურში დამთხვევა ტექსტში დამთხვევაზე მაღლა
    const titleFirst = <T>(items: T[], title: (item: T) => string) =>
      [...items].sort(
        (a, b) => Number(!includes(title(a), q)) - Number(!includes(title(b), q)),
      );

    return [
      ...titleFirst(guides, (g) => g.title).map<SearchHit>((g) => ({
        kind: 'guide',
        title: g.title,
        snippet: snippet(g.intro, q),
        href: guideHref(g.slug),
        section: null,
      })),
      ...titleFirst(cards, (c) => c.title).map<SearchHit>((c) => ({
        kind: 'card',
        title: c.title,
        snippet: snippet(c.body, q),
        href: guideHref(c.guide.slug),
        section: c.guide.title,
      })),
      ...medications.map<SearchHit>((m) => ({
        kind: 'medication',
        title: m.name,
        snippet: m.note ? snippet(m.note, q) : 'დოზის კალკულატორი',
        href: '/calculator',
        section: 'მედიკამენტები',
      })),
      ...videos.map<SearchHit>((v) => ({
        kind: 'video',
        title: v.title,
        snippet: v.description ? snippet(v.description, q) : null,
        href: `/videos/${v.slug}`,
        section: 'ვიდეოები',
      })),
    ];
  }
}

function includes(text: string, q: string): boolean {
  return text.toLowerCase().includes(q.toLowerCase());
}

/** ტექსტის ნაწილი საძიებო სიტყვის გარშემო; მარკდაუნის ნიშნების გარეშე. */
function snippet(text: string, q: string): string {
  const plain = text.replace(/[*_#>`]+/g, '').replace(/\s+/g, ' ').trim();
  const at = plain.toLowerCase().indexOf(q.toLowerCase());

  if (at < 0) return plain.length > SNIPPET_RADIUS * 2 ? `${plain.slice(0, SNIPPET_RADIUS * 2)}…` : plain;

  const start = Math.max(0, at - SNIPPET_RADIUS);
  const end = Math.min(plain.length, at + q.length + SNIPPET_RADIUS);
  return `${start > 0 ? '…' : ''}${plain.slice(start, end)}${end < plain.length ? '…' : ''}`;
}

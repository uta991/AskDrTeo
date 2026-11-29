import { Prisma, PrismaClient } from '@prisma/client';
import { GUIDES } from './guides-initial';

/**
 * გზამკვლევების ერთჯერადი გადატანა კოდიდან ბაზაში.
 *
 * მხოლოდ ქმნის — თუ slug უკვე არსებობს, ხელს არ ახლებს: ადმინის
 * შესწორებები განმეორებით გაშვებისას არ უნდა გადაიწეროს.
 *
 * გაშვება: npx tsx prisma/seed-guides.ts
 */
const LOOK: Record<string, { icon: string; accentColor: string }> = {
  emergency: { icon: 'sos', accentColor: '#E5484D' },
  newborn: { icon: 'baby', accentColor: '#E5484D' },
  nutrition: { icon: 'nutrition', accentColor: '#57A63A' },
  sleep: { icon: 'sleep', accentColor: '#5B67CA' },
  travel: { icon: 'traveler', accentColor: '#00A3C4' },
  medications: { icon: 'pill', accentColor: '#E8A400' },
};

const ORDER = ['emergency', 'medications', 'newborn', 'nutrition', 'sleep', 'travel'];

export async function seedGuides(prisma: PrismaClient): Promise<void> {
  let created = 0;

  for (const guide of Object.values(GUIDES)) {
    const exists = await prisma.guide.findUnique({ where: { slug: guide.slug } });
    if (exists) continue;

    await prisma.guide.create({
      data: {
        slug: guide.slug,
        title: guide.title,
        intro: guide.intro,
        icon: LOOK[guide.slug]?.icon ?? 'baby',
        accentColor: LOOK[guide.slug]?.accentColor ?? '#E8A400',
        collapsible: guide.collapsible ?? false,
        videoCategorySlug: guide.videoCategorySlug,
        checklist: guide.checklist ? (guide.checklist as unknown as Prisma.InputJsonValue) : Prisma.DbNull,
        vaccines: guide.vaccines ? (guide.vaccines as unknown as Prisma.InputJsonValue) : Prisma.DbNull,
        isPublished: true,
        sortOrder: ORDER.indexOf(guide.slug) + 1 || 99,
        cards: {
          create: guide.cards.map((card, index) => ({
            title: card.title,
            meta: card.meta ?? null,
            body: card.body,
            sortOrder: index + 1,
          })),
        },
      },
    });
    created++;
  }

  console.log(`✓ გზამკვლევები: ${created} გადავიდა ბაზაში, ${Object.keys(GUIDES).length - created} უკვე იყო`);
}

if (require.main === module) {
  const prisma = new PrismaClient();
  seedGuides(prisma)
    .catch((error) => {
      console.error(error);
      process.exit(1);
    })
    .finally(() => prisma.$disconnect());
}

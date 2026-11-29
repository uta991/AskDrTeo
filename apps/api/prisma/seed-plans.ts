import {
  BillingInterval,
  FeatureType,
  PlanStatus,
  PrismaClient,
  SubscriptionStatus,
} from '@prisma/client';

/**
 * პაკეტების ერთადერთი წყარო.
 *
 * ორი საფეხური: უფასო (რეგისტრაცია და ბავშვის პროფილი) და ერთი ფასიანი
 * პაკეტი, რომელშიც ყველაფერი შედის — 10 ₾ თვეში ან 55 ₾ წელიწადში.
 * ექიმთან ვიზიტი (100 ₾) და ცალკე guide-ები პაკეტის გარეთ იყიდება.
 *
 * ცალკე ფაილია, რომ პაკეტების გადაწყობა სრული seed-ის გაშვების გარეშე
 * შეიძლებოდეს — მუშა ბაზაზე დემო მომხმარებლების შექმნა დაუშვებელია.
 */

const FEATURES = [
  { key: 'video_library', name: 'ვიდეოთეკა', type: FeatureType.ACCESS, defaultValue: 'free_only' },
  // ოფლაინ ჩამოტვირთვა აპლიკაციის ფუნქციაა — პაკეტში მაშინ დაბრუნდება
  { key: 'video_download', name: 'ოფლაინ ჩამოტვირთვა', type: FeatureType.BOOLEAN, defaultValue: 'false', isActive: false },
  { key: 'chat_with_operator', name: 'ჩატი კონსულტანტთან', type: FeatureType.BOOLEAN, defaultValue: 'false' },
  { key: 'chat_priority', name: 'პრიორიტეტული პასუხი', type: FeatureType.BOOLEAN, defaultValue: 'false' },
  { key: 'max_children', name: 'ბავშვის პროფილები', type: FeatureType.LIMIT, unit: 'children', defaultValue: '1' },
  { key: 'growth_tracking', name: 'ზრდის დღიური', type: FeatureType.BOOLEAN, defaultValue: 'false' },
  { key: 'vaccination_calendar', name: 'აცრების კალენდარი', type: FeatureType.BOOLEAN, defaultValue: 'false' },
  { key: 'child_photo', name: 'ბავშვის ფოტო', type: FeatureType.BOOLEAN, defaultValue: 'false' },
  // წვდომას ახალშობილზე, კვებაზე, ძილზე, მოგზაურზე, მედიკამენტსა და SOS-ზე
  // ეს ერთი ფუნქცია წყვეტს
  { key: 'parent_guides', name: 'გზამკვლევები: ახალშობილი, კვება, ძილი, პატარა მოგზაური', type: FeatureType.BOOLEAN, defaultValue: 'false' },
  // მხოლოდ ვიტრინისთვის — პაკეტის ბარათზე ცალკე სტრიქონად, რომ მშობელმა
  // დაინახოს, რას იღებს. წვდომას parent_guides წყვეტს, ეს კოდში არ მოწმდება.
  { key: 'medications_info', name: 'მედიკამენტი — სიცხე, სიმპტომები, დოზები', type: FeatureType.BOOLEAN, defaultValue: 'false' },
  { key: 'sos_info', name: 'SOS — პირველი დახმარება', type: FeatureType.BOOLEAN, defaultValue: 'false' },
  // რეკლამა აპლიკაციაში საერთოდ არ არის — დაპირება ცარიელი იქნებოდა
  { key: 'ad_free', name: 'რეკლამის გარეშე', type: FeatureType.BOOLEAN, defaultValue: 'false', isActive: false },
  { key: 'dose_calculator', name: 'დოზის კალკულატორი', type: FeatureType.BOOLEAN, defaultValue: 'false' },
  { key: 'development_monitoring', name: 'განვითარების მონიტორინგი', type: FeatureType.BOOLEAN, defaultValue: 'false' },
  { key: 'ai_assistant', name: 'AI ასისტენტი', type: FeatureType.BOOLEAN, defaultValue: 'false' },
  {
    key: 'monthly_free_visit',
    name: 'უფასო ვიზიტი პედიატრთან',
    type: FeatureType.LIMIT,
    unit: 'visits',
    defaultValue: '0',
  },
  // ატვირთვის ლიმიტები ტიპების მიხედვით — ერთი საერთო რიცხვი 5MB-ს
  // ფოტოსთვის გონივრულს ხდიდა, ვიდეოსთვის კი უაზროს
  { isPublic: false, key: 'max_upload_mb_image', name: 'სურათის მაქს. ზომა', type: FeatureType.LIMIT, unit: 'MB', defaultValue: '5' },
  { isPublic: false, key: 'max_upload_mb_video', name: 'ვიდეოს მაქს. ზომა', type: FeatureType.LIMIT, unit: 'MB', defaultValue: '200' },
  { isPublic: false, key: 'max_upload_mb_document', name: 'დოკუმენტის მაქს. ზომა', type: FeatureType.LIMIT, unit: 'MB', defaultValue: '10' },
];

/** ფასიან პაკეტში ყველაფერი შედის — ერთხელ ჩამოთვლილი, რომ ორჯერ არ დაიწეროს. */
const FULL_ACCESS = {
  video_library: 'all',
  growth_tracking: true,
  development_monitoring: true,
  vaccination_calendar: true,
  dose_calculator: true,
  parent_guides: true,
  medications_info: true,
  sos_info: true,
  child_photo: true,
  max_children: 'unlimited',
  max_upload_mb_image: '10',
  max_upload_mb_document: '20',
  // ჩატი ვიზიტზეა მიბმული და არა პაკეტზე, AI გაუქმებულია — RETIRED_FEATURES
};

const PLANS = [
  {
    // რეგისტრაცია და პროფილი უფასოა, შიგთავსი — გააქტიურების შემდეგ
    code: 'free',
    name: 'უფასო',
    description: 'რეგისტრაცია და ბავშვის პროფილი. შიგთავსის სანახავად გაააქტიურეთ ანგარიში',
    isFree: true,
    isDefault: true,
    trialDays: 0,
    sortOrder: 1,
    colorHex: '#c4574d',
    prices: [],
    features: {
      video_library: false,
      growth_tracking: false,
      development_monitoring: false,
      vaccination_calendar: false,
      dose_calculator: false,
      parent_guides: false,
      medications_info: false,
      sos_info: false,
      child_photo: false,
      max_children: '3',
      max_upload_mb_image: '5',
      max_upload_mb_document: '5',
    },
  },
  {
    // კოდი „standard" რჩება — არსებული გამოწერები და პრომო კოდები მასზეა
    code: 'standard',
    name: 'AskDrTeo',
    description: 'ყველა განყოფილება: განვითარება, ზრდა, აცრები, კალკულატორი, ვიდეოები, გზამკვლევები, მედიკამენტი და SOS',
    badge: null,
    highlight: true,
    trialDays: 0,
    sortOrder: 2,
    colorHex: '#e8a400',
    prices: [
      // საბაზისო ფასი დოლარშია — $10 / $55; საქართველოში მისი
      // ეკვივალენტი ლარში (~2.7 კურსით). ვინ რას ხედავს — ქვეყნის მიხედვით.
      { currency: 'USD', amountMinor: 1000, interval: BillingInterval.MONTH },
      { currency: 'USD', amountMinor: 5500, interval: BillingInterval.YEAR },
      { currency: 'GEL', amountMinor: 2700, interval: BillingInterval.MONTH },
      { currency: 'GEL', amountMinor: 14900, interval: BillingInterval.YEAR },
    ],
    features: FULL_ACCESS,
  },
];

/** ფუნქციები, რომლებიც პაკეტებიდან მოიხსნა — სიაში აღარ ჩანს. */
// ჩატი ვიზიტით იხსნება, AI გაუქმებულია — პაკეტის ბარათზე აღარ უნდა ეწეროს
const RETIRED_FEATURES = ['ad_free', 'video_download', 'chat_with_operator', 'chat_priority', 'ai_assistant', 'monthly_free_visit'];

/** პაკეტები, რომლებიც აღარ იყიდება — გამომწერები მითითებულზე გადადიან. */
const RETIRED: { code: string; movedTo: string }[] = [
  { code: 'unlimited', movedTo: 'standard' },
  // პაკეტი ერთია — პრემიუმის გამომწერები მასზე გადადიან
  { code: 'premium', movedTo: 'standard' },
];

/** რიგი პაკეტის ბარათზე — ჯერ ყოველდღიური, ბოლოს ტექნიკური. */
const DISPLAY_ORDER = [
  'development_monitoring',
  'growth_tracking',
  'vaccination_calendar',
  'dose_calculator',
  'medications_info',
  'sos_info',
  'parent_guides',
  'video_library',
  'child_photo',
  'max_children',
];

function sortOrderOf(key: string, index: number): number {
  const at = DISPLAY_ORDER.indexOf(key);
  return at >= 0 ? at + 1 : DISPLAY_ORDER.length + index + 1;
}

export async function seedPlans(prisma: PrismaClient): Promise<void> {
  for (const [i, f] of FEATURES.entries()) {
    await prisma.feature.upsert({
      where: { key: f.key },
      update: {
        sortOrder: sortOrderOf(f.key, i),
        name: f.name,
        type: f.type,
        unit: f.unit,
        defaultValue: f.defaultValue,
        isActive: f.isActive ?? true,
        isPublic: f.isPublic ?? true,
      },
      create: { ...f, sortOrder: sortOrderOf(f.key, i) },
    });
  }
  console.log(`✓ ${FEATURES.length} ფუნქცია`);

  for (const p of PLANS) {
    const { prices, features, ...planData } = p;

    const plan = await prisma.plan.upsert({
      where: { code: p.code },
      update: {
        name: p.name,
        description: p.description,
        sortOrder: p.sortOrder,
        colorHex: p.colorHex,
        trialDays: p.trialDays,
        highlight: p.highlight ?? false,
        badge: p.badge ?? null,
      },
      create: { ...planData, status: PlanStatus.ACTIVE },
    });

    for (const price of prices) {
      await prisma.planPrice.upsert({
        where: {
          planId_currency_interval_intervalCount: {
            planId: plan.id,
            currency: price.currency,
            interval: price.interval,
            intervalCount: 1,
          },
        },
        update: { amountMinor: price.amountMinor },
        create: { planId: plan.id, ...price },
      });
    }

    for (const [key, value] of Object.entries(features)) {
      const feature = await prisma.feature.findUniqueOrThrow({ where: { key } });
      const enabled = typeof value === 'boolean' ? value : true;
      const stored = typeof value === 'boolean' ? null : String(value);

      await prisma.planFeature.upsert({
        where: { planId_featureId: { planId: plan.id, featureId: feature.id } },
        update: { enabled, value: stored },
        create: { planId: plan.id, featureId: feature.id, enabled, value: stored },
      });
    }
  }
  console.log(`✓ ${PLANS.length} პაკეტი ფასებითა და ფუნქციებით`);

  await retireFeatures(prisma);
  await retirePlans(prisma);
}

/**
 * მოხსნილი ფუნქციის გასუფთავება.
 *
 * ცნობარში ჩანაწერი რჩება (isActive: false), პაკეტებიდან კი ქრება —
 * თორემ მშობელს ისეთი დაპირება ეწერებოდა, რასაც სისტემა არ ასრულებს.
 */
async function retireFeatures(prisma: PrismaClient): Promise<void> {
  const features = await prisma.feature.findMany({
    where: { key: { in: RETIRED_FEATURES } },
    select: { id: true },
  });
  if (!features.length) return;

  const removed = await prisma.planFeature.deleteMany({
    where: { featureId: { in: features.map((f) => f.id) } },
  });

  if (removed.count) console.log(`✓ ${removed.count} ცარიელი დაპირება მოიხსნა პაკეტებიდან`);
}

/**
 * მოხსნილი პაკეტის ჩამქრობა.
 *
 * ჩანაწერი არ იშლება — გამოწერებისა და გადახდების ისტორია მასზე
 * მიუთითებს. მოქმედი გამომწერები ახალ პაკეტზე გადადიან, თავად პაკეტი
 * კი არქივდება და ფასების სიაში აღარ ჩნდება.
 */
async function retirePlans(prisma: PrismaClient): Promise<void> {
  for (const { code, movedTo } of RETIRED) {
    const plan = await prisma.plan.findUnique({ where: { code } });
    if (!plan || plan.status === PlanStatus.ARCHIVED) continue;

    const target = await prisma.plan.findUniqueOrThrow({ where: { code: movedTo } });

    const moved = await prisma.subscription.updateMany({
      where: {
        planId: plan.id,
        status: { in: [SubscriptionStatus.ACTIVE, SubscriptionStatus.TRIALING] },
      },
      data: { planId: target.id },
    });

    const promos = await prisma.promoCode.updateMany({
      where: { planId: plan.id },
      data: { planId: target.id },
    });

    await prisma.plan.update({
      where: { id: plan.id },
      data: { status: PlanStatus.ARCHIVED, isDefault: false, deletedAt: new Date() },
    });

    console.log(
      `✓ პაკეტი "${code}" არქივში — ${moved.count} გამოწერა და ${promos.count} პრომო "${movedTo}"-ზე`,
    );
  }
}

// პირდაპირ გაშვება: npx tsx prisma/seed-plans.ts
if (require.main === module) {
  const prisma = new PrismaClient();
  seedPlans(prisma)
    .catch((error) => {
      console.error(error);
      process.exit(1);
    })
    .finally(() => prisma.$disconnect());
}

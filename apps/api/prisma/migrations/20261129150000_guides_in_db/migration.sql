-- CreateTable
CREATE TABLE "guides" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "intro" TEXT NOT NULL,
    "icon" TEXT NOT NULL DEFAULT 'baby',
    "accentColor" TEXT NOT NULL DEFAULT '#E8A400',
    "collapsible" BOOLEAN NOT NULL DEFAULT false,
    "priceMinor" INTEGER,
    "videoCategorySlug" TEXT,
    "checklist" JSONB,
    "vaccines" JSONB,
    "isPublished" BOOLEAN NOT NULL DEFAULT true,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "guides_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "guide_cards" (
    "id" TEXT NOT NULL,
    "guideId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "meta" TEXT,
    "body" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "guide_cards_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "guide_purchases" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "guideId" TEXT NOT NULL,
    "paymentId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "guide_purchases_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "guides_slug_key" ON "guides"("slug");

-- CreateIndex
CREATE INDEX "guides_isPublished_sortOrder_idx" ON "guides"("isPublished", "sortOrder");

-- CreateIndex
CREATE INDEX "guide_cards_guideId_sortOrder_idx" ON "guide_cards"("guideId", "sortOrder");

-- CreateIndex
CREATE UNIQUE INDEX "guide_purchases_userId_guideId_key" ON "guide_purchases"("userId", "guideId");

-- AddForeignKey
ALTER TABLE "guide_cards" ADD CONSTRAINT "guide_cards_guideId_fkey" FOREIGN KEY ("guideId") REFERENCES "guides"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "guide_purchases" ADD CONSTRAINT "guide_purchases_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "guide_purchases" ADD CONSTRAINT "guide_purchases_guideId_fkey" FOREIGN KEY ("guideId") REFERENCES "guides"("id") ON DELETE CASCADE ON UPDATE CASCADE;

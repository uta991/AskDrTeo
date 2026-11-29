-- AlterTable
ALTER TABLE "subscriptions" ADD COLUMN     "storeProvider" "PaymentProvider",
ADD COLUMN     "externalId" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "subscriptions_externalId_key" ON "subscriptions"("externalId");

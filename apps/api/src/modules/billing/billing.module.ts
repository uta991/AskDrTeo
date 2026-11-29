import { Module } from '@nestjs/common';
import { BillingController } from './billing.controller';
import { RevenueCatService } from './revenuecat.service';

/** აპის შიგნით ყიდვა — App Store და Google Play, RevenueCat-ის გავლით. */
@Module({
  controllers: [BillingController],
  providers: [RevenueCatService],
})
export class BillingModule {}

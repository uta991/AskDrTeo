import { Body, Controller, Headers, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { ApiExcludeEndpoint } from '@nestjs/swagger';
import { Public } from '@/common/decorators/public.decorator';
import { RevenueCatService, type RevenueCatEvent } from './revenuecat.service';

@Controller('billing')
export class BillingController {
  constructor(private readonly revenuecat: RevenueCatService) {}

  /**
   * RevenueCat-ის webhook — App Store / Google Play-ის ყიდვა, განახლება,
   * გაუქმება. საჯაროა, მაგრამ Authorization საერთო საიდუმლოთი მოწმდება.
   */
  @Public()
  @Post('revenuecat')
  @HttpCode(HttpStatus.OK)
  @ApiExcludeEndpoint()
  revenuecatWebhook(
    @Headers('authorization') authorization: string | undefined,
    @Body() body: { event?: RevenueCatEvent },
  ) {
    this.revenuecat.assertAuthentic(authorization);
    if (!body?.event?.type) return { status: 'empty' };
    return this.revenuecat.handle(body.event);
  }
}

import { Injectable, Logger, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  AuditAction,
  PaymentProvider,
  PaymentStatus,
  Prisma,
  SubscriptionStatus,
} from '@prisma/client';
import { timingSafeEqual } from 'node:crypto';
import { PrismaService } from '@/common/prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { EntitlementsService } from '../entitlements/entitlements.service';
import { NotificationsService } from '../notifications/notifications.service';
import { STORE_PLAN_CODE, storeInterval } from './store-products';

/** https://www.revenuecat.com/docs/integrations/webhooks/event-types-and-fields */
export interface RevenueCatEvent {
  id: string;
  type: string;
  app_user_id: string;
  original_app_user_id?: string;
  aliases?: string[];
  product_id?: string;
  store?: 'APP_STORE' | 'PLAY_STORE' | string;
  environment?: 'SANDBOX' | 'PRODUCTION';
  purchased_at_ms?: number;
  expiration_at_ms?: number | null;
  transaction_id?: string;
  original_transaction_id?: string;
  price_in_purchased_currency?: number;
  currency?: string;
}

/** მოვლენები, რომლებიც წვდომას ხსნის ან ვადას აგრძელებს. */
const GRANTING = ['INITIAL_PURCHASE', 'RENEWAL', 'PRODUCT_CHANGE', 'UNCANCELLATION', 'SUBSCRIPTION_EXTENDED'];

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * App Store და Google Play-ის გამოწერები RevenueCat-ის გავლით.
 *
 * აპი RevenueCat-ში მომხმარებელს ჩვენი user.id-ით აბამს (`logIn`),
 * ამიტომ `app_user_id` პირდაპირ ჩვენი მომხმარებელია. მაღაზიის ქვითრის
 * შემოწმებას RevenueCat აკეთებს — ჩვენამდე მხოლოდ დადასტურებული
 * მოვლენა მოდის, ხელმოწერილი საერთო საიდუმლოთი.
 *
 * წვდომას `currentPeriodEnd` წყვეტს (EntitlementsService) — ვადის
 * გასვლა თავისით კეტავს ანგარიშს, EXPIRATION მოვლენის მოლოდინის გარეშეც.
 *
 * SANDBOX-იც იღებს წვდომას: Apple-ის განმხილველი სწორედ სატესტო
 * ყიდვით ამოწმებს აპს. TestFlight-ის ტესტერებიც ასე უფასოდ „ყიდულობენ" —
 * ეს მოსალოდნელია, ჩანაწერში environment ჩანს.
 */
@Injectable()
export class RevenueCatService {
  private readonly logger = new Logger(RevenueCatService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
    private readonly entitlements: EntitlementsService,
    private readonly notifications: NotificationsService,
    private readonly audit: AuditService,
  ) {}

  /** RevenueCat → Integrations → Webhooks → Authorization header. */
  assertAuthentic(header: string | undefined): void {
    const expected = this.config.get<string>('REVENUECAT_WEBHOOK_SECRET');
    if (!expected) throw new UnauthorizedException('webhook-ის საიდუმლო კონფიგურირებული არ არის');

    const given = Buffer.from((header ?? '').replace(/^Bearer\s+/i, ''));
    const want = Buffer.from(expected);
    if (given.length !== want.length || !timingSafeEqual(given, want)) {
      throw new UnauthorizedException('webhook-ის ხელმოწერა არასწორია');
    }
  }

  async handle(event: RevenueCatEvent): Promise<{ status: string }> {
    if (event.type === 'TEST') return { status: 'test' };

    const userId = await this.resolveUser(event);
    if (!userId) {
      this.logger.warn(`RevenueCat: უცნობი მომხმარებელი ${event.app_user_id} (${event.type})`);
      return { status: 'unknown-user' };
    }

    const externalId = event.original_transaction_id ?? event.transaction_id;
    if (!externalId) return { status: 'no-transaction' };

    if (GRANTING.includes(event.type)) return this.grant(userId, externalId, event);

    if (event.type === 'CANCELLATION') {
      // ავტომატური განახლება გაითიშა — ნაყიდი პერიოდი ბოლომდე მოქმედებს
      await this.prisma.subscription.updateMany({
        where: { externalId },
        data: { cancelAtPeriodEnd: true, canceledAt: new Date() },
      });
      return { status: 'cancel-at-period-end' };
    }

    if (event.type === 'EXPIRATION') {
      await this.prisma.subscription.updateMany({
        where: { externalId },
        data: { status: SubscriptionStatus.EXPIRED },
      });
      this.entitlements.invalidate(userId);
      return { status: 'expired' };
    }

    // BILLING_ISSUE, TRANSFER და სხვა — მაღაზია თავად ცდის ჩამოჭრას;
    // საბოლოო შედეგი RENEWAL-ით ან EXPIRATION-ით მოვა
    return { status: 'ignored' };
  }

  /**
   * წვდომის გახსნა ან გახანგრძლივება.
   *
   * ერთი გამოწერა ერთ original transaction-ზე: განახლება იმავე ჩანაწერს
   * უგრძელებს ვადას. გადახდის ჩანაწერი ტრანზაქციაზე უნიკალურია —
   * RevenueCat-ის განმეორებული მოვლენა ორმაგ შემოსავალს ვერ ჩაწერს.
   */
  private async grant(userId: string, externalId: string, event: RevenueCatEvent) {
    const interval = storeInterval(event.product_id);
    if (!interval || !event.expiration_at_ms) {
      this.logger.warn(`RevenueCat: უცნობი პროდუქტი ${event.product_id}`);
      return { status: 'unknown-product' };
    }

    const plan = await this.prisma.plan.findUniqueOrThrow({
      where: { code: STORE_PLAN_CODE },
      include: { prices: { where: { interval, intervalCount: 1 } } },
    });

    const end = new Date(event.expiration_at_ms);
    const provider = event.store === 'PLAY_STORE' ? PaymentProvider.GOOGLE_PLAY : PaymentProvider.APPLE_IAP;
    const now = new Date();

    const subscription = await this.prisma.$transaction(async (tx) => {
      // ერთდროულად ერთი აქტიური გამოწერა — ბარათით ან ადმინის მიცემული
      // წინა იკეტება, მაღაზიის ეს კი გრძელდება
      await tx.subscription.updateMany({
        where: {
          userId,
          status: { in: [SubscriptionStatus.ACTIVE, SubscriptionStatus.TRIALING] },
          NOT: { externalId },
        },
        data: { status: SubscriptionStatus.CANCELED, canceledAt: now },
      });

      return tx.subscription.upsert({
        where: { externalId },
        update: {
          userId,
          planPriceId: plan.prices[0]?.id ?? null,
          status: SubscriptionStatus.ACTIVE,
          currentPeriodStart: event.purchased_at_ms ? new Date(event.purchased_at_ms) : now,
          currentPeriodEnd: end,
          cancelAtPeriodEnd: false,
          canceledAt: null,
        },
        create: {
          userId,
          planId: plan.id,
          planPriceId: plan.prices[0]?.id ?? null,
          status: SubscriptionStatus.ACTIVE,
          currentPeriodStart: event.purchased_at_ms ? new Date(event.purchased_at_ms) : now,
          currentPeriodEnd: end,
          storeProvider: provider,
          externalId,
        },
      });
    });

    // ფულის მოძრაობა ჩანაწერად — UNCANCELLATION/EXTENDED ახალი გადახდა არ არის
    if ((event.type === 'INITIAL_PURCHASE' || event.type === 'RENEWAL') && event.transaction_id) {
      await this.prisma.payment
        .create({
          data: {
            userId,
            subscriptionId: subscription.id,
            provider,
            status: PaymentStatus.SUCCEEDED,
            currency: event.currency ?? 'GEL',
            amountMinor: Math.round((event.price_in_purchased_currency ?? 0) * 100),
            providerPaymentId: `${provider}:${event.transaction_id}`,
            paidAt: event.purchased_at_ms ? new Date(event.purchased_at_ms) : now,
            metadata: {
              kind: 'store_subscription',
              productId: event.product_id,
              environment: event.environment,
              eventId: event.id,
            } as Prisma.InputJsonValue,
          },
        })
        .catch((error: unknown) => {
          // P2002 — იგივე ტრანზაქცია უკვე ჩაწერილია (განმეორებული მოვლენა)
          if ((error as { code?: string }).code !== 'P2002') throw error;
        });
    }

    this.entitlements.invalidate(userId);

    if (event.type === 'INITIAL_PURCHASE') {
      await this.audit.record({
        actorId: userId,
        action: AuditAction.GRANT,
        entityType: 'Subscription',
        entityId: subscription.id,
        after: { plan: STORE_PLAN_CODE, validUntil: end, store: provider, environment: event.environment },
        description: `ანგარიში გააქტიურდა ${provider === PaymentProvider.APPLE_IAP ? 'App Store' : 'Google Play'}-ით`,
      });

      await this.notifications
        .push({
          userId,
          title: 'ანგარიში გააქტიურდა',
          body: 'ყველა განყოფილება ხელმისაწვდომია. სასიამოვნო სარგებლობას გისურვებთ!',
        })
        .catch(() => undefined);
    }

    return { status: 'granted' };
  }

  /** app_user_id ან მისი ერთ-ერთი alias ჩვენი მომხმარებლის UUID-ია. */
  private async resolveUser(event: RevenueCatEvent): Promise<string | null> {
    const candidates = [event.app_user_id, event.original_app_user_id, ...(event.aliases ?? [])]
      .filter((id): id is string => !!id && UUID.test(id));

    for (const id of candidates) {
      const user = await this.prisma.user.findUnique({ where: { id }, select: { id: true } });
      if (user) return user.id;
    }
    return null;
  }
}

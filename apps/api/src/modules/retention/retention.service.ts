import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { PrismaService } from '@/common/prisma/prisma.service';

const DAY = 24 * 60 * 60 * 1000;

/** SMS-ების ჟურნალი — მიწოდების პრობლემის გასარკვევად საკმარისია. */
const SMS_LOG_DAYS = 90;
/** გამოყენებული/ვადაგასული კოდები და შესვლის მცდელობები. */
const CODES_DAYS = 1;
/** დასრულებული სესიები და სანდო მოწყობილობები (IP, ბრაუზერი). */
const SESSIONS_DAYS = 30;
/** ისტორიის ჩანაწერებში IP და ბრაუზერი — ჩანაწერი რჩება, ეს ველები იშლება. */
const AUDIT_IP_DAYS = 90;

/**
 * ზედმეტი მონაცემის წაშლა — ღამით, დღეში ერთხელ.
 *
 * წესი: რაც საიტის მუშაობას აღარ სჭირდება, ბაზაში არ რჩება. რაც არ
 * ინახება, ვერც გაჟონავს. აქ მხოლოდ ტექნიკური ჩანაწერებია — მშობლის
 * ბავშვები, გადახდები, ჩატები და ა.შ. ხელუხლებელია.
 */
@Injectable()
export class RetentionService {
  private readonly logger = new Logger(RetentionService.name);

  constructor(private readonly prisma: PrismaService) {}

  @Cron('0 30 3 * * *', { timeZone: 'Asia/Tbilisi' })
  async run(): Promise<void> {
    const now = Date.now();
    const before = (days: number) => new Date(now - days * DAY);

    try {
      const sms = await this.prisma.smsMessage.deleteMany({
        where: { createdAt: { lt: before(SMS_LOG_DAYS) } },
      });

      const otp = await this.prisma.otpCode.deleteMany({
        where: { expiresAt: { lt: before(CODES_DAYS) } },
      });

      const challenges = await this.prisma.loginChallenge.deleteMany({
        where: { expiresAt: { lt: before(CODES_DAYS) } },
      });

      const sessions = await this.prisma.session.deleteMany({
        where: {
          OR: [
            { expiresAt: { lt: before(SESSIONS_DAYS) } },
            { revokedAt: { lt: before(SESSIONS_DAYS) } },
          ],
        },
      });

      const devices = await this.prisma.trustedDevice.deleteMany({
        where: {
          OR: [
            { expiresAt: { lt: before(SESSIONS_DAYS) } },
            { revokedAt: { lt: before(SESSIONS_DAYS) } },
          ],
        },
      });

      const audit = await this.prisma.auditLog.updateMany({
        where: {
          createdAt: { lt: before(AUDIT_IP_DAYS) },
          OR: [{ ipAddress: { not: null } }, { userAgent: { not: null } }],
        },
        data: { ipAddress: null, userAgent: null },
      });

      this.logger.log(
        `გასუფთავდა: SMS ${sms.count}, კოდები ${otp.count + challenges.count}, ` +
          `სესიები ${sessions.count + devices.count}, ისტორიის IP ${audit.count}`,
      );
    } catch (error) {
      this.logger.error(`გასუფთავება ვერ შესრულდა: ${error instanceof Error ? error.message : error}`);
    }
  }
}

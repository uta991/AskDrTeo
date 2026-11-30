import { Injectable, Logger, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createPublicKey, createVerify } from 'crypto';
import type { TbcCreateInput, TbcPayment } from './tbc.client';

/**
 * საქართველოს ბანკი (BOG) — ელ. კომერციის Payments API.
 *
 * იგივე სქემაა, რაც FST-ში მუშაობს: ტოკენი client_credentials-ით
 * (Client ID + Secret Key), შეკვეთა `/ecommerce/orders`-ზე, სტატუსი
 * `/receipt/{id}`-დან. გასაღებები სერვერს არ ტოვებს — ბრაუზერი მხოლოდ
 * ბანკის გვერდზე გადადის.
 *
 * ბარათს **არ ვინახავთ** — არც ჩვენთან, არც ბანკში. ბარათის დამახსოვრებას
 * BOG ცალკე მოთხოვნით (`/orders/{id}/cards`) რთავს და მას განზრახ არ
 * ვაგზავნით: მომხმარებელი ყოველ ჯერზე ბარათს თავიდან შეიყვანს. ბანკის
 * პასუხიდანაც მხოლოდ სტატუსს, თანხას და ტრანზაქციის ნომერს ვიღებთ.
 *
 * შედეგს `TbcPayment`-ის ფორმით ვაბრუნებთ, რომ გადახდის სერვისს
 * ბანკის განსხვავება არ აინტერესებდეს.
 */

const TOKEN_URL = 'https://oauth2.bog.ge/auth/realms/bog/protocol/openid-connect/token';
const ORDERS_URL = 'https://api.bog.ge/payments/v1/ecommerce/orders';
const RECEIPT_URL = 'https://api.bog.ge/payments/v1/receipt';

const REQUEST_TIMEOUT_MS = 20_000;
const TOKEN_SAFETY_MS = 60_000;

/** ბანკის საჯარო გასაღები — callback-ის ხელმოწერის შესამოწმებლად (BOG-ის დოკუმენტაციიდან). */
const BOG_PUBLIC_KEY = `-----BEGIN PUBLIC KEY-----
MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEAu4RUyAw3+CdkS3ZNILQh
zHI9Hemo+vKB9U2BSabppkKjzjjkf+0Sm76hSMiu/HFtYhqWOESryoCDJoqffY0Q
1VNt25aTxbj068QNUtnxQ7KQVLA+pG0smf+EBWlS1vBEAFbIas9d8c9b9sSEkTrr
TYQ90WIM8bGB6S/KLVoT1a7SnzabjoLc5Qf/SLDG5fu8dH8zckyeYKdRKSBJKvhx
tcBuHV4f7qsynQT+f2UYbESX/TLHwT5qFWZDHZ0YUOUIvb8n7JujVSGZO9/+ll/g
4ZIWhC1MlJgPObDwRkRd8NFOopgxMcMsDIZIoLbWKhHVq67hdbwpAq9K9WMmEhPn
PwIDAQAB
-----END PUBLIC KEY-----`;

interface BogSettings {
  clientId?: string;
  secretKey?: string;
}

interface BogReceipt {
  order_id?: string;
  external_order_id?: string;
  order_status?: { key?: string; value?: string };
  purchase_units?: {
    request_amount?: string | number;
    transfer_amount?: string | number;
    currency_code?: string;
  };
  payment_detail?: { transaction_id?: string; code?: string; code_description?: string };
  reject_reason?: string | null;
}

@Injectable()
export class BogClient {
  private readonly logger = new Logger(BogClient.name);

  private token: string | null = null;
  private tokenExpiresAt = 0;

  constructor(private readonly config: ConfigService) {}

  /** ჩართულია თუ არა — გასაღებების გარეშე ღილაკს არ ვაჩვენებთ. */
  get enabled(): boolean {
    const bog = this.settings;
    return Boolean(bog.clientId && bog.secretKey);
  }

  async createPayment(input: TbcCreateInput): Promise<TbcPayment> {
    const total = Number((input.amountMinor / 100).toFixed(2));

    const data = await this.request<{ id?: string; _links?: { redirect?: { href?: string } } }>(
      'POST',
      ORDERS_URL,
      {
        ...(input.callbackUrl ? { callback_url: input.callbackUrl } : {}),
        external_order_id: input.merchantPaymentId,
        purchase_units: {
          currency: input.currency,
          total_amount: total,
          basket: [
            {
              product_id: 'askdrteo',
              quantity: 1,
              unit_price: total,
              description: input.description.slice(0, 100),
            },
          ],
        },
        // ორივე შემთხვევაში ერთ გვერდზე ვბრუნდებით — ის თვითონ ეკითხება
        // სერვერს რეალურ სტატუსს, მისამართს არ ენდობა
        redirect_urls: { success: input.returnUrl, fail: input.returnUrl },
        ttl: 30,
      },
      { 'Accept-Language': 'ka', 'Idempotency-Key': input.merchantPaymentId },
    );

    const orderId = String(data?.id ?? '');
    const href = data?._links?.redirect?.href ?? null;
    if (!orderId) throw new ServiceUnavailableException('ბანკმა შეკვეთის ნომერი არ დააბრუნა');

    return {
      payId: orderId,
      status: 'created',
      amount: total,
      currency: input.currency,
      transactionId: null,
      checkoutUrl: href,
    };
  }

  /** ერთადერთი ჭეშმარიტების წყარო — შეკვეთის რეალური სტატუსი ბანკში. */
  async getPayment(orderId: string): Promise<TbcPayment> {
    const receipt = await this.request<BogReceipt>(
      'GET',
      `${RECEIPT_URL}/${encodeURIComponent(orderId)}`,
    );

    const key = String(receipt.order_status?.key ?? '').toLowerCase();
    // BOG-ის სტატუსებს საერთო ენაზე ვთარგმნით: completed → succeeded,
    // rejected → failed; დანარჩენი (created, processing…) — ჯერ მიმდინარეა
    const status = key === 'completed' ? 'succeeded' : key === 'rejected' ? 'failed' : key;

    const units = receipt.purchase_units ?? {};
    const amount = Number(units.transfer_amount ?? units.request_amount ?? 0);

    if (status === 'failed') {
      const reason = receipt.reject_reason ?? receipt.payment_detail?.code_description;
      if (reason) this.logger.warn(`BOG უარყო ${orderId}: ${reason}`);
    }

    return {
      payId: receipt.order_id ?? orderId,
      status,
      amount,
      currency: String(units.currency_code ?? ''),
      transactionId: receipt.payment_detail?.transaction_id ?? null,
      checkoutUrl: null,
    };
  }

  /**
   * callback-ის ხელმოწერა (SHA256withRSA, `Callback-Signature` header).
   * გადაწყვეტილებას მაინც ბანკის GET პასუხი იღებს — ეს მხოლოდ ზედმეტ
   * მოთხოვნებს ფილტრავს.
   */
  verifySignature(rawBody: string, signature?: string): boolean {
    if (!signature) return false;
    try {
      const verifier = createVerify('RSA-SHA256');
      verifier.update(rawBody, 'utf8');
      verifier.end();
      return verifier.verify(createPublicKey(BOG_PUBLIC_KEY), signature, 'base64');
    } catch {
      return false;
    }
  }

  // ─── შიდა ────────────────────────────────────────────────────────────

  private get settings(): BogSettings {
    return this.config.get<BogSettings>('payments.bog') ?? {};
  }

  private async request<T>(
    method: 'GET' | 'POST',
    url: string,
    body?: unknown,
    headers: Record<string, string> = {},
    retried = false,
  ): Promise<T> {
    const token = await this.accessToken();
    const res = await this.fetchWithTimeout(url, {
      method,
      headers: {
        Authorization: `Bearer ${token}`,
        ...(body ? { 'Content-Type': 'application/json' } : {}),
        ...headers,
      },
      body: body ? JSON.stringify(body) : undefined,
    });

    // ვადაგასული ტოკენი — ერთხელ ვანახლებთ და ვიმეორებთ
    if (res.status === 401 && !retried) {
      this.token = null;
      return this.request<T>(method, url, body, headers, true);
    }

    const text = await res.text();
    if (!res.ok) {
      this.logger.error(`BOG ${method} ${url} → ${res.status}: ${text.slice(0, 300)}`);
      throw new ServiceUnavailableException('ბანკთან კავშირი ვერ მოხერხდა');
    }
    return (text ? JSON.parse(text) : {}) as T;
  }

  private async accessToken(): Promise<string> {
    if (this.token && Date.now() < this.tokenExpiresAt) return this.token;

    const { clientId, secretKey } = this.settings;
    if (!clientId || !secretKey) {
      throw new ServiceUnavailableException('ბარათით გადახდა ჯერ არ არის ჩართული');
    }

    const res = await this.fetchWithTimeout(TOKEN_URL, {
      method: 'POST',
      headers: {
        Authorization: `Basic ${Buffer.from(`${clientId}:${secretKey}`).toString('base64')}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({ grant_type: 'client_credentials' }).toString(),
    });

    const text = await res.text();
    if (!res.ok) {
      this.logger.error(`BOG ტოკენი ვერ ავიღე: ${res.status} ${text.slice(0, 200)}`);
      throw new ServiceUnavailableException('ბანკთან კავშირი ვერ დამყარდა');
    }

    const data = JSON.parse(text) as { access_token?: string; expires_in?: number };
    if (!data.access_token) throw new ServiceUnavailableException('ბანკმა ტოკენი არ დააბრუნა');

    const ttl = Number(data.expires_in);
    const seconds = Number.isFinite(ttl) && ttl > 0 && ttl < 86_400 ? ttl : 3600;
    this.token = data.access_token;
    this.tokenExpiresAt = Date.now() + seconds * 1000 - TOKEN_SAFETY_MS;
    return this.token;
  }

  private async fetchWithTimeout(url: string, init: RequestInit): Promise<Response> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
    try {
      return await fetch(url, { ...init, signal: controller.signal });
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') {
        throw new ServiceUnavailableException('ბანკმა დროულად არ უპასუხა');
      }
      throw error;
    } finally {
      clearTimeout(timer);
    }
  }
}

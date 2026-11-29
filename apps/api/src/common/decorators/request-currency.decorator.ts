import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import type { Request } from 'express';
import { CURRENCY_HEADER, parseCurrency, type Currency } from '../utils/currency.util';

/** რომელ ვალუტაში უნდა ჩანდეს ფასი — `x-currency` თავსართიდან. */
export const RequestCurrency = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): Currency =>
    parseCurrency(ctx.switchToHttp().getRequest<Request>().headers[CURRENCY_HEADER]),
);

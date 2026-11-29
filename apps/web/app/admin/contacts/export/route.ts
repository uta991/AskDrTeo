import { NextResponse, type NextRequest } from 'next/server';
import { API_URL, getAccessToken } from '@/lib/session';

/**
 * საკონტაქტო სიის ჩამოტვირთვა (CSV).
 *
 * ტოკენი httpOnly cookie-შია — ბრაუზერი API-ს პირდაპირ ვერ მიმართავს,
 * ამიტომ ფაილი აქედან გადის. ფილტრები იგივეა, რაც გვერდზე.
 */
export async function GET(request: NextRequest) {
  const token = await getAccessToken();
  if (!token) return NextResponse.redirect(new URL('/login', request.url));

  const res = await fetch(`${API_URL}/admin/contacts/export${request.nextUrl.search}`, {
    headers: { Authorization: `Bearer ${token}` },
    cache: 'no-store',
  });

  if (!res.ok) {
    return new NextResponse('სია ვერ ჩამოიტვირთა', { status: res.status });
  }

  return new NextResponse(await res.text(), {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="askdrteo-contacts-${new Date().toISOString().slice(0, 10)}.csv"`,
    },
  });
}

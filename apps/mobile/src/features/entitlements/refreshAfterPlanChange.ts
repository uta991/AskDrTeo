import { useChildren } from '../children/children.store';
import { useMedications } from '../medications/medications.store';
import { useEntitlements } from './entitlements.store';

/**
 * პაკეტის შეცვლის შემდეგ (პრომო კოდი, ყიდვა) ყველაფრის ხელახლა წამოღება.
 *
 * მაღაზიები 5 წუთის განმავლობაში ძველ პასუხს იყენებენ — `force`-ის
 * გარეშე გააქტიურებული ანგარიში ისევ დაბლოკილად ჩანდა, სანამ
 * აპი არ გადაიტვირთებოდა. ბავშვის ფოტო (`avatarLocked`) და
 * მედიკამენტები სერვერიდან მოდის დაბლოკილი სახით, ამიტომ ისინიც.
 */
export async function refreshAfterPlanChange(): Promise<void> {
  await Promise.all([
    useEntitlements.getState().load(true),
    useChildren.getState().load(true),
    useMedications.getState().load(true),
  ].map((p) => p.catch(() => undefined)));
}

/** ადმინის API-ს პასუხების ფორმა — /admin/guides */

export const GUIDE_ICONS = [
  'baby',
  'nutrition',
  'sleep',
  'traveler',
  'sos',
  'pill',
  'thermometer',
  'head',
  'chart',
  'syringe',
  'play',
  'syrup',
] as const;

export interface ChecklistItem {
  key?: string;
  label: string;
  hint?: string;
}

export interface ChecklistGroup {
  key?: string;
  title: string;
  items: ChecklistItem[];
}

export interface GuideVaccine {
  key?: string;
  name: string;
  note: string;
}

export interface AdminGuideCard {
  id: string;
  title: string;
  meta: string | null;
  body: string;
  sortOrder: number;
}

export interface AdminGuide {
  id: string;
  slug: string;
  title: string;
  intro: string;
  icon: string;
  accentColor: string;
  collapsible: boolean;
  priceMinor: number | null;
  videoCategorySlug: string | null;
  checklist: ChecklistGroup[] | null;
  vaccines: GuideVaccine[] | null;
  isPublished: boolean;
  sortOrder: number;
}

export interface AdminGuideListItem extends AdminGuide {
  _count: { cards: number; purchases: number };
}

export interface AdminGuideDetail extends AdminGuide {
  cards: AdminGuideCard[];
}

export interface GuideActionState {
  error?: string;
  notice?: string;
}

/** თეთრები → ლარის ტექსტი ფორმისთვის (1500 → „15", 1550 → „15.50") */
export function minorToGel(minor: number | null): string {
  if (minor === null) return '';
  return minor % 100 === 0 ? String(minor / 100) : (minor / 100).toFixed(2);
}

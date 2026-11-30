export interface Audience {
  plan?: 'all' | 'paid' | 'free';
  minAgeMonths?: number;
  maxAgeMonths?: number;
}

export interface Contact {
  id: string;
  firstName: string;
  lastName: string;
  phone: string;
  email: string | null;
  consent: boolean;
  paid: boolean;
  children: { firstName: string; ageMonths: number }[];
  createdAt: string;
}

export interface ContactsPage {
  items: Contact[];
  total: number;
  consented: number;
  page: number;
  pages: number;
  bulkConfigured: boolean;
  bulkChannel?: 'smsoffice' | 'phone' | null;
}

export interface Campaign {
  id: string;
  body: string;
  status: 'SENDING' | 'DONE' | 'FAILED';
  total: number;
  sent: number;
  failed: number;
  createdAt: string;
  finishedAt: string | null;
  createdBy: { firstName: string; lastName: string } | null;
}

export interface CampaignPreview {
  recipients: number;
  segments: number;
  totalSms: number;
  text: string;
  bulkConfigured: boolean;
  bulkChannel?: 'smsoffice' | 'phone' | null;
}

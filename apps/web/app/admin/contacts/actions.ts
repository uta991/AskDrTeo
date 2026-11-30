'use server';

import { revalidatePath } from 'next/cache';
import { apiMutate } from '@/lib/session';
import type { Audience, CampaignPreview } from './types';

/** რამდენს მიუვა და რამდენი SMS-ია — გაგზავნამდე. */
export async function previewCampaign(
  body: string,
  audience: Audience,
): Promise<{ preview?: CampaignPreview; error?: string }> {
  try {
    return { preview: await apiMutate<CampaignPreview>('/admin/sms-campaigns/preview', 'POST', { body, audience }) };
  } catch (error) {
    return { error: error instanceof Error ? error.message : 'ვერ დაითვალა' };
  }
}

export async function sendCampaign(body: string, audience: Audience): Promise<{ error?: string }> {
  try {
    await apiMutate('/admin/sms-campaigns', 'POST', { body, audience });
    revalidatePath('/admin/contacts');
    return {};
  } catch (error) {
    return { error: error instanceof Error ? error.message : 'გაგზავნა ვერ დაიწყო' };
  }
}

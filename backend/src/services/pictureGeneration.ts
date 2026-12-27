import { getOpenAI, spendPaidCall, toAIServiceError } from '../aiClient';
import type { PictureSettings } from '../aiConfig';

/**
 * Pays for one picture. The prompt can refer to `photos`, which are `data:` addresses, by number.
 * Throws AIServiceError on any failure, and does not try again.
 */
export async function generatePicture(
  prompt: string,
  { timeoutMs, ...settings }: PictureSettings,
  photos: string[] = []
): Promise<Buffer> {
  try {
    const openai = getOpenAI();
    await spendPaidCall();
    const options = { timeout: timeoutMs, maxRetries: 0 };
    const response =
      photos.length > 0
        ? await openai.images.edit({ ...settings, prompt, images: photos.map(url => ({ image_url: url })) }, options)
        : await openai.images.generate({ ...settings, prompt }, options);
    const picture = response.data?.[0]?.b64_json;
    if (!picture) {
      throw new Error('The answer had no picture in it');
    }
    return Buffer.from(picture, 'base64');
  } catch (error) {
    throw toAIServiceError(error);
  }
}

import { getOpenAI, spendPaidCall, toAIServiceError } from '../aiClient';
import type { PictureSettings } from '../aiConfig';

/** Pays for one picture. Throws AIServiceError on any failure, and does not try again. */
export async function generatePicture(prompt: string, { timeoutMs, ...settings }: PictureSettings): Promise<Buffer> {
  try {
    const openai = getOpenAI();
    await spendPaidCall();
    const response = await openai.images.generate({ ...settings, prompt }, { timeout: timeoutMs, maxRetries: 0 });
    const picture = response.data?.[0]?.b64_json;
    if (!picture) {
      throw new Error('The answer had no picture in it');
    }
    return Buffer.from(picture, 'base64');
  } catch (error) {
    throw toAIServiceError(error);
  }
}

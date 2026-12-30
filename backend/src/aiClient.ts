import OpenAI from 'openai';
import { z } from 'zod';
import type { ChatCompletionMessageParam } from 'openai/resources/chat/completions';
import type { Response as ExpressResponse } from 'express';
import { AI_FEATURES, AIFeature } from './aiConfig';
import { countPaidCall } from './services/paidCallQuota';
import { log } from './shared/log';

export type AIErrorCode =
  | 'not_configured'
  | 'auth'
  | 'quota'
  | 'rate_limited'
  | 'model_unavailable'
  | 'timeout'
  | 'bad_response'
  | 'daily_limit'
  | 'refused'
  | 'unavailable';

const USER_MESSAGES: Record<AIErrorCode, string> = {
  not_configured: 'AI features are not set up on the server (OPENAI_API_KEY is missing).',
  auth: 'The AI service rejected the server\'s API key.',
  quota: 'The AI service account is out of credit.',
  rate_limited: 'The AI service is busy. Please try again in a minute.',
  model_unavailable: 'The configured AI model is no longer available.',
  timeout: 'The AI service took too long to respond. Please try again.',
  bad_response: 'The AI service returned an answer we could not use. Please try again.',
  daily_limit: 'The app has used all of its AI requests for today. Please try again tomorrow.',
  refused: 'The AI service refused to make this. That can happen when clothes are sheer or show a lot of skin.',
  unavailable: 'The AI service is unavailable right now. Please try again.',
};

/** An AI or product search failure. `message` is safe to show to the user. */
export class AIServiceError extends Error {
  constructor(
    readonly code: AIErrorCode,
    message: string = USER_MESSAGES[code],
    readonly cause?: unknown
  ) {
    super(message);
    this.name = 'AIServiceError';
  }

  get httpStatus(): number {
    if (this.code === 'timeout') return 504;
    if (this.code === 'bad_response') return 502;
    if (this.code === 'daily_limit') return 429;
    if (this.code === 'refused') return 422;
    return 503;
  }
}

export type JsonSchema = Record<string, unknown>;

/** Strict structured outputs need every property required and no extras. */
export const objectSchema = (properties: Record<string, JsonSchema>): JsonSchema => ({
  type: 'object',
  properties,
  required: Object.keys(properties),
  additionalProperties: false,
});
export const arrayOf = (items: JsonSchema): JsonSchema => ({ type: 'array', items });
export const STRING: JsonSchema = { type: 'string' };
export const NUMBER: JsonSchema = { type: 'number' };
export const BOOLEAN: JsonSchema = { type: 'boolean' };
export const NULLABLE_STRING: JsonSchema = { type: ['string', 'null'] };

/** Slow enough that a second attempt would outlast the browser's patience. */
const SLOW_FEATURES: AIFeature[] = ['outfitStylist', 'strongOutfitStylist'];

/** Tokens used by this process so far, by model. The test bench turns them into a cost. */
export const tokensUsed: Record<string, { prompt: number; completion: number }> = {};

let client: OpenAI | null = null;

export function isAIConfigured(): boolean {
  return Boolean(process.env.OPENAI_API_KEY);
}

export function getOpenAI(): OpenAI {
  if (!process.env.OPENAI_API_KEY) {
    throw new AIServiceError('not_configured');
  }
  if (!client) {
    client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY, maxRetries: 1 });
  }
  return client;
}

/** Counts one paid request (AI or web search) towards the app's daily limit, and throws once it is used up. */
export async function spendPaidCall(): Promise<void> {
  if (!(await countPaidCall())) {
    throw new AIServiceError('daily_limit');
  }
}

export function toAIServiceError(error: unknown): AIServiceError {
  if (error instanceof AIServiceError) return error;

  let code: AIErrorCode = 'unavailable';
  if (error instanceof OpenAI.APIConnectionTimeoutError || error instanceof OpenAI.APIUserAbortError) {
    code = 'timeout';
  } else if (error instanceof OpenAI.APIError) {
    if (error.status === 401 || error.status === 403) code = 'auth';
    else if (error.code === 'moderation_blocked') code = 'refused';
    else if (error.status === 404) code = 'model_unavailable';
    else if (error.status === 429) code = error.type === 'insufficient_quota' ? 'quota' : 'rate_limited';
  }
  return new AIServiceError(code, undefined, error);
}

/** A 400 for a request with a photo usually means that OpenAI could not download it, which many shops block. */
export function couldNotReadPhoto(error: unknown): boolean {
  return error instanceof AIServiceError && error.cause instanceof OpenAI.APIError && error.cause.status === 400;
}

/** A link that the AI service has to download itself. Photos sent as `data:` addresses do not count. */
const hasPhotoLink = (messages: ChatCompletionMessageParam[]): boolean =>
  messages.some(
    ({ content }) =>
      Array.isArray(content) &&
      content.some(part => part.type === 'image_url' && !part.image_url.url.startsWith('data:'))
  );

/** Runs one chat request that must answer with JSON matching `schema`. Throws AIServiceError on any failure. */
export async function requestJson<T>(
  feature: AIFeature,
  schema: JsonSchema,
  messages: ChatCompletionMessageParam[]
): Promise<T> {
  const config = AI_FEATURES[feature];
  const startedAt = Date.now();
  try {
    const openai = getOpenAI();
    await spendPaidCall();
    const response = await openai.chat.completions.create(
      {
        model: config.model,
        messages,
        reasoning_effort: config.reasoningEffort,
        max_completion_tokens: config.maxOutputTokens,
        response_format: { type: 'json_schema', json_schema: { name: feature, strict: true, schema } },
      },
      { timeout: config.timeoutMs, ...(SLOW_FEATURES.includes(feature) ? { maxRetries: 0 } : {}) }
    );

    const usage = response.usage;
    const used = (tokensUsed[config.model] ??= { prompt: 0, completion: 0 });
    used.prompt += usage?.prompt_tokens ?? 0;
    used.completion += usage?.completion_tokens ?? 0;
    log.info('AI request', {
      feature,
      model: config.model,
      ms: Date.now() - startedAt,
      promptTokens: usage?.prompt_tokens,
      completionTokens: usage?.completion_tokens,
    });

    const choice = response.choices[0];
    return parseJsonAnswer<T>(choice?.message?.content, choice?.finish_reason);
  } catch (error) {
    const aiError = toAIServiceError(error);
    const details = { feature, model: config.model, ms: Date.now() - startedAt };
    if (couldNotReadPhoto(aiError) && hasPhotoLink(messages)) {
      // Every feature that sends a link carries on without the photo
      log.warn('The AI service could not read a linked photo', aiError, details);
    } else {
      log.error('An AI request failed', aiError, details);
    }
    throw aiError;
  }
}

/** Like `requestJson`, with the answer described and checked by a Zod schema. Use this one in new code. */
export async function requestAnswer<Schema extends z.ZodType>(
  feature: AIFeature,
  schema: Schema,
  messages: ChatCompletionMessageParam[]
): Promise<z.infer<Schema>> {
  const answer = await requestJson<unknown>(feature, z.toJSONSchema(schema, { target: 'draft-7' }), messages);
  const checked = schema.safeParse(answer);
  if (!checked.success) {
    throw new AIServiceError('bad_response', undefined, checked.error);
  }
  return checked.data;
}

export function parseJsonAnswer<T>(content: string | null | undefined, finishReason?: string | null): T {
  if (!content || finishReason === 'length' || finishReason === 'content_filter') {
    throw new AIServiceError('bad_response', undefined, `empty or cut-off answer (finish reason: ${finishReason})`);
  }
  try {
    return JSON.parse(content) as T;
  } catch (error) {
    throw new AIServiceError('bad_response', undefined, error);
  }
}

/** Sends the failure to the browser if it came from an AI service. Returns false for any other error. */
export function sendAIError(res: ExpressResponse, error: unknown): boolean {
  if (!(error instanceof AIServiceError)) return false;
  res.status(error.httpStatus).json({ error: error.message, code: `ai_${error.code}` });
  return true;
}

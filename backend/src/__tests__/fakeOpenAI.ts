/**
 * Stand-in for the OpenAI client. setup.ts installs it for every test file, so no
 * test can reach the real API. Queue a reply with queueAIResponse(); a call with
 * nothing queued fails, as if the API were down.
 */
export const fakeCreateCompletion = jest.fn();
export const fakeGenerateImage = jest.fn();
export const fakeEditImage = jest.fn();

const { default: RealOpenAI } = jest.requireActual('openai');

export class FakeOpenAI {
  // aiClient.ts checks failures against the client's own error classes
  static APIError = RealOpenAI.APIError;
  static APIConnectionTimeoutError = RealOpenAI.APIConnectionTimeoutError;
  static APIUserAbortError = RealOpenAI.APIUserAbortError;

  chat = { completions: { create: fakeCreateCompletion } };
  images = { generate: fakeGenerateImage, edit: fakeEditImage };
}

export function resetFakeAI(): void {
  fakeCreateCompletion.mockReset();
  fakeCreateCompletion.mockRejectedValue(new Error('No fake AI response queued'));
  fakeGenerateImage.mockReset();
  fakeGenerateImage.mockRejectedValue(new Error('No fake picture queued'));
  fakeEditImage.mockReset();
  fakeEditImage.mockRejectedValue(new Error('No fake picture queued'));
}

export function queueAIResponse(content: unknown): void {
  fakeCreateCompletion.mockResolvedValueOnce({
    choices: [
      { message: { content: typeof content === 'string' ? content : JSON.stringify(content) } },
    ],
  });
}

resetFakeAI();

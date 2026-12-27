/**
 * Stand-in for the OpenAI client. setup.ts installs it for every test file, so no
 * test can reach the real API. Queue a reply with queueAIResponse(); a call with
 * nothing queued fails, as if the API were down.
 */
export const fakeCreateCompletion = jest.fn();

export class FakeOpenAI {
  chat = { completions: { create: fakeCreateCompletion } };
}

export function resetFakeAI(): void {
  fakeCreateCompletion.mockReset();
  fakeCreateCompletion.mockRejectedValue(new Error('No fake AI response queued'));
}

export function queueAIResponse(content: unknown): void {
  fakeCreateCompletion.mockResolvedValueOnce({
    choices: [
      { message: { content: typeof content === 'string' ? content : JSON.stringify(content) } },
    ],
  });
}

resetFakeAI();

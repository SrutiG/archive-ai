/** The answer as JSON. Throws when the server refused, so that a failed load never looks like an empty one. */
export async function readJson<T>(request: Promise<Response>): Promise<T> {
  const response = await request;
  if (!response.ok) {
    throw new Error(`${response.url} answered with status ${response.status}`);
  }
  return response.json();
}

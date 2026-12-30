/** Throws the server's own message when it refused, so that it can be shown. */
export async function requireSuccess(request: Promise<Response>, failure: string): Promise<Response> {
  const response = await request;
  if (!response.ok) {
    const { error } = await response.json();
    throw new Error(error || failure);
  }
  return response;
}

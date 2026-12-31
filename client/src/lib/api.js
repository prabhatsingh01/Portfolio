export async function api(path, { method = 'GET', body } = {}) {
  const isForm = body instanceof FormData;
  let response;
  try {
    response = await fetch(`/api${path}`, {
    signal: AbortSignal.timeout(isForm ? 120000 : 30000),
    method,
    credentials: 'same-origin',
    headers: { 'X-Requested-With': 'portfolio', ...(body && !isForm ? { 'Content-Type': 'application/json' } : {}) },
    body: body ? (isForm ? body : JSON.stringify(body)) : undefined,
  });
  } catch {
    throw new Error('The server could not be reached. Check your connection and try again.');
  }
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(data.error || 'The server could not be reached.');
    error.status = response.status;
    throw error;
  }
  return data;
}

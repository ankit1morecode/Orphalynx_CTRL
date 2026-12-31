export async function api(path, { method = 'GET', body, signal } = {}) {
  const response = await fetch(`/api${path}`, {
    method,
    credentials: 'same-origin',
    signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(7000)]) : AbortSignal.timeout(7000),
    headers: method === 'GET' ? {} : { 'Content-Type': 'application/json' },
    body: method === 'GET' ? undefined : JSON.stringify(body ?? {}),
  });
  if (response.status === 204) return null;
  const data = response.headers.get('content-type')?.includes('application/json') ? await response.json() : null;
  if (!response.ok || !data) {
    throw Object.assign(new Error(data?.error ?? 'The API is unavailable. Try again shortly.'), { status: response.status });
  }
  return data;
}

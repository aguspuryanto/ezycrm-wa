export async function tk<T>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(`https://api.tokenkoding.id${path}`, {
    ...init,
    signal: AbortSignal.timeout(15_000),
    headers: {
      Authorization: `Bearer ${process.env.TOKENKODING_API_KEY}`,
      'Content-Type': 'application/json',
      ...init.headers,
    },
  })
  const body = await res.json().catch(() => null)
  if (!res.ok) throw new Error(`TokenKoding ${res.status}: ${body?.error?.code ?? 'gagal'}`)
  return body as T
}

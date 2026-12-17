/** Stop a stuck prose stream. Ignore isolated stutters, punctuation and short drills. */
export function repeatsPhrase(reply: string, request: string): boolean {
  if (reply.length < 40) return false;
  const text = reply.slice(-768).replace(/\s+/gu, '');
  const match = /(.{8,64}?)\1{4}/u.exec(text);
  return !!match && /\p{L}/u.test(match[0]) && !request.replace(/\s+/gu, '').includes(match[0]);
}

/** CEDICT marks borrowings inline. Keep the meaning readable on small screens. */
export function glosses(definitions: readonly string[]): string[] {
  return [
    ...new Set(
      definitions
        .map((d) =>
          d
            .replace(/\s*\(loanword\)/gi, '')
            .replace(/^\(used in loanwords?(?: for its phonetic value)?\)$/i, 'sound only')
            .trim(),
        )
        .filter(Boolean),
    ),
  ];
}

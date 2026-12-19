/** Saved note IDs appear in later model prompts. Use one sequence per
 * isolated test database so repeated runs see identical tool results. */
export function fixtureNoteIds(): () => string {
  let index = 0;
  return () => (++index).toString(36).padStart(5, '0');
}

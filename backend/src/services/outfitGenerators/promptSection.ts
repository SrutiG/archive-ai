export function section(heading: string, lines: string[]): string {
  const written = lines.filter(Boolean);
  return written.length > 0 ? `# ${heading}\n${written.join('\n')}` : '';
}

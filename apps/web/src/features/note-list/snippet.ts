/** Marks around a matched word in an excerpt, set by search_memos(). */
const HIT_START = "\uE000";
const HIT_END = "\uE001";

export interface SnippetPart {
  text: string;
  hit: boolean;
}

/** Splits an excerpt into plain and matched runs, for rendering as text. */
export function snippetParts(snippet: string): SnippetPart[] {
  const parts: SnippetPart[] = [];
  for (const chunk of snippet.split(HIT_START)) {
    const end = chunk.indexOf(HIT_END);
    if (end === -1) {
      if (chunk) parts.push({ text: chunk, hit: false });
      continue;
    }
    parts.push({ text: chunk.slice(0, end), hit: true });
    const rest = chunk.slice(end + 1);
    if (rest) parts.push({ text: rest, hit: false });
  }
  return parts;
}

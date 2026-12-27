/**
 * Keeps a hostile or broken web page from using up the server's memory or CPU.
 *
 * Size alone is not enough: a few hundred KB of nested tags takes the HTML parser many seconds, and
 * nothing else runs in the meantime.
 */
import * as cheerio from 'cheerio';
import { adapter } from 'parse5-htmlparser2-tree-adapter';

export const MAX_PAGE_BYTES = 5 * 1024 * 1024;
const MAX_DEPTH = 256;
const MAX_NODES = 50_000;
/** Text length times depth. Reading the text of every element, as the scraper does, costs about this much. */
const MAX_TEXT_WORK = 100_000_000;

export class PageLimitError extends Error {
  readonly code = 'PAGE_LIMIT';

  constructor(message: string) {
    super(message);
    this.name = 'PageLimitError';
  }
}

interface PageResponse {
  body: {
    getReader(): {
      read(): Promise<{ done: boolean; value?: Uint8Array }>;
      cancel(): Promise<void>;
    };
  } | null;
}

/** Reads a response as text, and stops the download once it is over the limit. */
export async function readPageText(response: PageResponse, maxBytes = MAX_PAGE_BYTES): Promise<string> {
  return new TextDecoder().decode(await readBytes(response, maxBytes));
}

/** Reads a response, and stops the download once it is over the limit. */
export async function readBytes(response: PageResponse, maxBytes: number): Promise<Buffer> {
  if (!response.body) {
    return Buffer.alloc(0);
  }
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done || !value) {
      return Buffer.concat(chunks);
    }
    size += value.byteLength;
    if (size > maxBytes) {
      await reader.cancel().catch(() => undefined);
      throw new PageLimitError('This address holds too much to read');
    }
    chunks.push(value);
  }
}

/**
 * Finds `<name> = {...};` in a script and returns the object's text. A regular expression that looks for
 * both ends at once takes quadratic time on a page that repeats the start and never closes it.
 */
export function findAssignedObject(html: string, assignment: RegExp): string | undefined {
  const match = assignment.exec(html);
  if (!match) {
    return undefined;
  }
  const start = match.index + match[0].length;
  const end = html.indexOf('};', start);
  return html[start] === '{' && end !== -1 ? html.slice(start, end + 1) : undefined;
}

export type LoadedPage = cheerio.CheerioAPI;

/** cheerio.load for pages we do not control. Stops in the middle of parsing when a limit is reached. */
export function loadPage(html: string): LoadedPage {
  let nodes = 0;
  let textWork = 0;
  const refuse = () => {
    throw new PageLimitError('This page is too complex to read');
  };

  const countNode = (parent: { parentNode: unknown }) => {
    nodes += 1;
    if (nodes > MAX_NODES || depthOf(parent) > MAX_DEPTH) refuse();
  };

  // The parser hands over text one word at a time, so words must not count as nodes. Most words have the
  // same parent as the one before, which saves working out the depth again.
  let textParent: unknown;
  let textDepth = 0;
  const countText = (parent: { parentNode: unknown }, text: string) => {
    if (parent !== textParent) {
      textParent = parent;
      textDepth = depthOf(parent);
    }
    textWork += text.length * textDepth;
    if (textWork > MAX_TEXT_WORK) refuse();
  };

  const limitedAdapter: typeof adapter = {
    ...adapter,
    appendChild(parent, child) {
      countNode(parent);
      adapter.appendChild(parent, child);
    },
    insertBefore(parent, child, reference) {
      countNode(parent);
      adapter.insertBefore(parent, child, reference);
    },
    insertText(parent, text) {
      countText(parent, text);
      adapter.insertText(parent, text);
    },
    insertTextBefore(parent, text, reference) {
      countText(parent, text);
      adapter.insertTextBefore(parent, text, reference);
    },
  };
  return cheerio.load(html, { treeAdapter: limitedAdapter } as cheerio.CheerioOptions);
}

/** Counts no further than one past the limit, so that checking a deep page stays cheap. */
function depthOf(node: { parentNode: unknown }): number {
  let depth = 0;
  let current: unknown = node;
  while (current && depth <= MAX_DEPTH) {
    depth += 1;
    current = (current as { parentNode: unknown }).parentNode;
  }
  return depth;
}

import { findAssignedObject, loadPage, PageLimitError, readPageText } from '../security/pageLimits';

describe('reading a page', () => {
  it('returns the text, with characters that are split between chunks intact', async () => {
    const bytes = new TextEncoder().encode('Caf\u00e9 coat');
    const body = new ReadableStream({
      start(controller) {
        bytes.forEach(byte => controller.enqueue(new Uint8Array([byte])));
        controller.close();
      },
    });
    expect(await readPageText(new Response(body))).toBe('Caf\u00e9 coat');
  });

  it('stops downloading at the limit', async () => {
    let sent = 0;
    const endless = new ReadableStream({
      pull(controller) {
        sent += 1000;
        controller.enqueue(new Uint8Array(1000));
      },
    });
    await expect(readPageText(new Response(endless), 10_000)).rejects.toThrow(PageLimitError);
    expect(sent).toBeLessThan(20_000);
  });
});

describe('parsing a page', () => {
  it('reads an ordinary product page', () => {
    const $ = loadPage('<title>Wool coat</title><body><table><tr><td>Navy</table><h1>Wool <b>coat</b></h1>');
    expect($('h1').text()).toBe('Wool coat');
    expect($('tbody td').text()).toBe('Navy');
  });

  it('reads a large shop page with a lot of text and scripts', () => {
    const products = '<div><a href="/p"><img src="p.jpg"></a><p>A warm wool coat in navy blue</p></div>'.repeat(2_000);
    const script = `<script>${'var price = 10; '.repeat(60_000)}</script>`;
    const $ = loadPage(`<body><h1>Wool coat</h1>${products}<p>${'word '.repeat(100_000)}</p>${script}`);
    expect($('h1').text()).toBe('Wool coat');
    expect($('img')).toHaveLength(2_000);
  });

  const manyTags = (make: (index: number) => string, count: number) => Array.from({ length: count }, (_, i) => make(i)).join('');

  it.each([
    ['nested tags', manyTags(() => '<div>', 40_000)],
    ['nesting hidden by stray closing tags', manyTags(() => '<div><object></div></object>', 10_000)],
    ['formatting that every paragraph repeats', manyTags(i => `<p><b id=${i}></p>`, 6_000)],
    ['too many elements', manyTags(() => '<p>a</p>', 60_000)],
    ['many short words deep inside', manyTags(() => '<div>', 200) + 'x '.repeat(1_000_000)],
    ['long text deep inside', manyTags(() => '<div>', 200) + 'x'.repeat(1_000_000)],
  ])('stops early on %s', (_name, html) => {
    const startedAt = Date.now();
    expect(() => loadPage(html)).toThrow(PageLimitError);
    expect(Date.now() - startedAt).toBeLessThan(2_000);
  });
});

describe('finding an object in a script', () => {
  const assignment = /window\.state\s*=\s*(?=\{)/i;

  it('returns the object', () => {
    expect(findAssignedObject('a; window.state = {"a":{"b":1}}; {};', assignment)).toBe('{"a":{"b":1}}');
    expect(findAssignedObject('window.state = {"a":1}', assignment)).toBeUndefined();
    expect(findAssignedObject('nothing here', assignment)).toBeUndefined();
  });

  it('stays fast when the start repeats and never closes', () => {
    const startedAt = Date.now();
    expect(findAssignedObject('window.state={'.repeat(300_000), assignment)).toBeUndefined();
    expect(Date.now() - startedAt).toBeLessThan(1_000);
  });
});

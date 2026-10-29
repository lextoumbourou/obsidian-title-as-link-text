import { CachedMetadata, HeadingCache, LinkCache } from 'obsidian';
import { setupTest } from './test-utils';

const titled = (title: string) => ({
  frontmatter: { title },
  headings: [{ heading: title }] as HeadingCache[],
  links: []
} as unknown as CachedMetadata);

const source = (original: string) => ({
  links: [{ link: 'note2', original }] as LinkCache[],
  frontmatter: undefined
} as CachedMetadata);

describe('LinkUpdater - frontmatter', () => {
  it('escapes an apostrophe in a title written into a single-quoted YAML string', async () => {
    const content = '---\nsource: \'[[note2]]\'\n---\n\nSee [[note2]].';
    const { linkUpdater, sourceFile, vault } = setupTest(
      { 'note1.md': content, 'note2.md': '# x' },
      { 'note1.md': source('[[note2]]'), 'note2.md': titled('Kyriacos\'s note') }
    );

    expect(await linkUpdater.updateLinksInNote(sourceFile)).toBe(2);
    expect(await vault.read(sourceFile)).toBe(
      '---\nsource: \'[[note2|Kyriacos\'\'s note]]\'\n---\n\nSee [[note2|Kyriacos\'s note]].'
    );
  });

  it('does not keep rewriting a correctly escaped single-quoted link', async () => {
    const content = '---\nsource: \'[[note2|Kyriacos\'\'s note]]\'\n---\n';
    const { linkUpdater, sourceFile, vault } = setupTest(
      { 'note1.md': content, 'note2.md': '# x' },
      { 'note1.md': source('[[note2|Kyriacos\'s note]]'), 'note2.md': titled('Kyriacos\'s note') }
    );

    expect(await linkUpdater.updateLinksInNote(sourceFile)).toBe(0);
    expect(await vault.read(sourceFile)).toBe(content);
  });

  it('escapes double quotes in a title written into a double-quoted YAML string', async () => {
    const content = '---\nsource: "[[note2]]"\n---\n';
    const { linkUpdater, sourceFile, vault } = setupTest(
      { 'note1.md': content, 'note2.md': '# x' },
      { 'note1.md': source('[[note2]]'), 'note2.md': titled('The "Herald" photo') }
    );

    await linkUpdater.updateLinksInNote(sourceFile);
    expect(await vault.read(sourceFile)).toBe('---\nsource: "[[note2|The \\"Herald\\" photo]]"\n---\n');
  });

  it('treats an apostrophe inside a plain YAML value as text, not a quote', async () => {
    const content = '---\nnote: Lex\'s copy of [[note2]]\n---\n';
    const { linkUpdater, sourceFile, vault } = setupTest(
      { 'note1.md': content, 'note2.md': '# x' },
      { 'note1.md': source('[[note2]]'), 'note2.md': titled('Kyriacos\'s note') }
    );

    await linkUpdater.updateLinksInNote(sourceFile);
    expect(await vault.read(sourceFile)).toBe('---\nnote: Lex\'s copy of [[note2|Kyriacos\'s note]]\n---\n');
  });
});

describe('LinkUpdater - tables', () => {
  it('escapes the alias pipe when it adds display text inside a table row', async () => {
    const content = '| Fact | Source |\n|---|---|\n| born | [[note2]] |';
    const { linkUpdater, sourceFile, vault } = setupTest(
      { 'note1.md': content, 'note2.md': '# x' },
      { 'note1.md': source('[[note2]]'), 'note2.md': titled('Real Title') }
    );

    await linkUpdater.updateLinksInNote(sourceFile);
    expect(await vault.read(sourceFile)).toBe('| Fact | Source |\n|---|---|\n| born | [[note2\\|Real Title]] |');
  });

  it('repairs an unescaped alias pipe in a table row', async () => {
    const content = '| Fact | Source |\n|---|---|\n| born | [[note2|Real Title]] |';
    const { linkUpdater, sourceFile, vault } = setupTest(
      { 'note1.md': content, 'note2.md': '# x' },
      { 'note1.md': source('[[note2|Real Title]]'), 'note2.md': titled('Real Title') }
    );

    await linkUpdater.updateLinksInNote(sourceFile);
    expect(await vault.read(sourceFile)).toBe('| Fact | Source |\n|---|---|\n| born | [[note2\\|Real Title]] |');
  });

  it('updates an already-escaped table link and keeps it escaped', async () => {
    const content = '| Fact | Source |\n|---|---|\n| born | [[note2\\|Old Title]] |';
    const { linkUpdater, sourceFile, vault } = setupTest(
      { 'note1.md': content, 'note2.md': '# x' },
      { 'note1.md': source('[[note2\\|Old Title]]'), 'note2.md': titled('Real Title') }
    );

    await linkUpdater.updateLinksInNote(sourceFile);
    expect(await vault.read(sourceFile)).toBe('| Fact | Source |\n|---|---|\n| born | [[note2\\|Real Title]] |');
  });

  it('leaves an already-correct escaped table link unchanged', async () => {
    const content = '| Fact | Source |\n|---|---|\n| born | [[note2\\|Real Title]] |';
    const { linkUpdater, sourceFile, vault } = setupTest(
      { 'note1.md': content, 'note2.md': '# x' },
      { 'note1.md': source('[[note2\\|Real Title]]'), 'note2.md': titled('Real Title') }
    );

    expect(await linkUpdater.updateLinksInNote(sourceFile)).toBe(0);
    expect(await vault.read(sourceFile)).toBe(content);
  });

  it('does not escape pipes in ordinary lines', async () => {
    const content = 'Born in [[note2]], 1925 | not a table';
    const { linkUpdater, sourceFile, vault } = setupTest(
      { 'note1.md': content, 'note2.md': '# x' },
      { 'note1.md': source('[[note2]]'), 'note2.md': titled('Real Title') }
    );

    await linkUpdater.updateLinksInNote(sourceFile);
    expect(await vault.read(sourceFile)).toBe('Born in [[note2|Real Title]], 1925 | not a table');
  });
});

import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  norm, cleanTitle, similarity, artistName, parseResponse, rank, queries, findSong, songUrl,
} from '../extension/src/match.js';

const fixtures = join(import.meta.dirname, 'fixtures', 'search');
const sample = readFileSync(join(fixtures, 'search-response.txt'), 'utf8');
const recorded = JSON.parse(readFileSync(join(fixtures, 'recorded.json'), 'utf8')).responses;

/** @param {string} title @param {string} artist @param {string} url */
const doc = (title, artist, url) => ({ title, artist, url });

describe('norm', () => {
  it('drops accents, case, apostrophes and punctuation, and reads & as "e"', () => {
    expect(norm('Águas de Março')).toBe('aguas de marco');
    expect(norm("Guns N' Roses")).toBe('guns n roses');
    expect(norm('Chitãozinho & Xororó')).toBe('chitaozinho e xororo');
    expect(norm('AC/DC')).toBe('ac dc');
    expect(norm('')).toBe('');
  });
});

describe('cleanTitle', () => {
  it.each([
    ['Here Comes The Sun - Remastered 2009', 'Here Comes The Sun'],
    ['Pós - Ao Vivo', 'Pós'],
    ['Creep - Acoustic', 'Creep'],
    ["(I Can't Get No) Satisfaction - Mono Version", "(I Can't Get No) Satisfaction"],
    ['Shallow (feat. Bradley Cooper)', 'Shallow'],
    ['Shallow feat. Bradley Cooper', 'Shallow'],
    ['Evidências (Ao Vivo)', 'Evidências'],
  ])('%s → %s', (title, clean) => expect(cleanTitle(title)).toBe(clean));

  it('keeps parts that are not additions', () => {
    expect(cleanTitle('Pais e Filhos / Stand By Me (pot-pourri)')).toBe('Pais e Filhos / Stand By Me (pot-pourri)');
    expect(cleanTitle('Live and Let Die')).toBe('Live and Let Die');
    expect(cleanTitle('Mas, Que Nada!')).toBe('Mas, Que Nada!');
  });

  it('never returns an empty title', () => {
    expect(cleanTitle('(Live)')).toBe('(Live)');
  });
});

describe('similarity', () => {
  it('is 1 for the same text and 0 for nothing in common or empty text', () => {
    expect(similarity('Wonderwall', 'wonderwall')).toBe(1);
    expect(similarity('Pais e Filhos', 'Pais e Filhos')).toBe(1);
    expect(similarity('', 'Wonderwall')).toBe(0);
    expect(similarity('abc', 'xyz')).toBe(0);
  });

  it('stays high for small spelling differences', () => {
    expect(similarity('Quase Sem Querer', 'Quase Sem Quere')).toBeGreaterThan(0.9);
    expect(similarity("Sweet Child O' Mine", 'Sweet Child O Mine')).toBe(1);
  });
});

describe('artistName', () => {
  it('drops a leading article', () => {
    expect(artistName('The Beatles')).toBe('beatles');
    expect(artistName('Os Paralamas do Sucesso')).toBe('paralamas do sucesso');
  });

  it('knows artists that Cifra Club names differently', () => {
    expect(artistName('Antônio Carlos Jobim')).toBe('tom jobim');
    expect(artistName('Tom Jobim')).toBe('tom jobim');
  });
});

describe('parseResponse', () => {
  it('reads songs out of the wrapped answer, with their Cifra Club address', () => {
    expect(parseResponse(sample)).toEqual([
      doc('Pais e Filhos', 'Legião Urbana', 'https://www.cifraclub.com.br/legiao-urbana/pais-filhos/'),
      doc('Pais e Filhos / Stand By Me (pot-pourri)', 'Legião Urbana', 'https://www.cifraclub.com.br/legiao-urbana/pais-e-filhos-stand-by-me-pot-pourri/'),
      doc('A Fonte', 'Legião Urbana', 'https://www.cifraclub.com.br/legiao-urbana/a-fonte/'),
    ]);
  });

  it('skips results that are not songs or have no address', () => {
    const text = '({"response":{"docs":[{"t":"1","m":"Legião Urbana","d":"legiao-urbana"},{"t":"2","m":"X","a":"Y","d":"y"},{"t":2,"m":"Ok","a":"Z","d":"z","u":"ok"}]}})';
    expect(parseResponse(text)).toEqual([doc('Ok', 'Z', 'https://www.cifraclub.com.br/z/ok/')]);
  });

  it('throws on an answer it cannot read', () => {
    expect(() => parseResponse('<html>blocked</html>')).toThrow();
  });
});

describe('songUrl', () => {
  it('builds the address from the artist and song slugs', () => {
    expect(songUrl('the-beatles', 'here-comes-the-sun-483')).toBe('https://www.cifraclub.com.br/the-beatles/here-comes-the-sun-483/');
  });
});

describe('queries', () => {
  it('searches the clean title with each of the first two artists, then the title alone', () => {
    expect(queries({ title: 'Live and Let Die - 2018 Remaster', artists: ['Paul McCartney', 'Wings', 'Linda McCartney'] }))
      .toEqual(['Live and Let Die Paul McCartney', 'Live and Let Die Wings', 'Live and Let Die']);
  });

  it('drops parenthesised parts from the search text', () => {
    expect(queries({ title: "(I Can't Get No) Satisfaction - Mono Version", artists: ['The Rolling Stones'] }))
      .toEqual(['Satisfaction The Rolling Stones', 'Satisfaction']);
  });
});

describe('rank', () => {
  const track = { title: 'Com Você - Ao Vivo', artists: ['Marisa Monte'] };

  it('splits the same song by the same artist from the same title by others', () => {
    const result = rank(track, [
      doc('Com Você', 'Sandy & Junior', 'https://www.cifraclub.com.br/sandy-e-junior-musicas/com-voce/'),
      doc('Com Você', 'Marisa Monte', 'https://www.cifraclub.com.br/marisa-monte/com-voce/'),
      doc('Ainda Bem', 'Marisa Monte', 'https://www.cifraclub.com.br/marisa-monte/ainda-bem/'),
    ]);
    expect(result.matches.map((d) => d.url)).toEqual(['https://www.cifraclub.com.br/marisa-monte/com-voce/']);
    expect(result.others.map((d) => d.url)).toEqual(['https://www.cifraclub.com.br/sandy-e-junior-musicas/com-voce/']);
  });

  it('never offers another artist for a title that only looks alike', () => {
    const result = rank({ title: 'Creep', artists: ['Radiohead'] }, [doc('Creeper', 'Someone', 'https://www.cifraclub.com.br/someone/creeper/')]);
    expect(result).toEqual({ matches: [], others: [] });
  });

  it('counts an address once and keeps at most five of each', () => {
    const same = doc('Com Você', 'Marisa Monte', 'https://www.cifraclub.com.br/marisa-monte/com-voce/');
    const others = Array.from({ length: 7 }, (_, i) => doc('Com Você', `Artist ${i}`, `https://www.cifraclub.com.br/a${i}/com-voce/`));
    const result = rank(track, [same, same, ...others]);
    expect(result.matches).toHaveLength(1);
    expect(result.others).toHaveLength(5);
  });
});

describe('findSong', () => {
  it('stops searching at the first query that finds the song', async () => {
    /** @type {string[]} */
    const asked = [];
    const result = await findSong({ title: 'Pais e Filhos', artists: ['Legião Urbana'] }, async (q) => { asked.push(q); return parseResponse(sample); });
    expect(asked).toEqual(['Pais e Filhos Legião Urbana']);
    expect(result.matches[0].url).toBe('https://www.cifraclub.com.br/legiao-urbana/pais-filhos/');
  });

  it('passes on a search failure', async () => {
    await expect(findSong({ title: 'X', artists: ['Y'] }, async () => { throw new Error('offline'); })).rejects.toThrow('offline');
  });
});

describe('the 22 songs checked live (test/fixtures/search/matching-results.md)', () => {
  const rows = readFileSync(join(fixtures, 'matching-results.md'), 'utf8')
    .split('\n').filter((l) => l.startsWith('| ') && !l.startsWith('| Title') && !l.startsWith('|---'))
    .map((l) => l.split('|').slice(1, -1).map((c) => c.trim()));

  it('has all 22 rows', () => expect(rows).toHaveLength(22));

  it.each(rows)('%s by %s → %s %s', async (title, artists, expected, page) => {
    const track = { title: title.replace(/\s*\(invented\)$/, ''), artists: artists.split(', ') };
    const result = await findSong(track, async (q) => {
      if (!(q in recorded)) throw new Error(`no recorded answer for "${q}"`);
      return parseResponse(recorded[q]);
    });
    const kind = result.matches.length ? 'match' : result.others.length ? 'other artist' : 'none';
    expect(kind).toBe(expected);
    const first = result.matches[0] ?? result.others[0];
    expect(first ? new URL(first.url).pathname.slice(1, -1) : '').toBe(page);
  });
});

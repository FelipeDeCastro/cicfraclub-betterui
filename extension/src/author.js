// @ts-check
// Who made the extension: credited on the news card, the popup, the website and the store listing.
export const AUTHOR = Object.freeze({ name: 'Felipe Castro', url: 'https://www.linkedin.com/in/felipepvc/' });

/**
 * "Feito por <a>Felipe Castro</a>": the author's name links to LinkedIn, in a new tab.
 * @param {Document} doc @param {(key: string) => string} t
 */
export function credit(doc, t) {
  const p = doc.createElement('p');
  p.setAttribute('data-credit', '');
  const link = doc.createElement('a');
  link.href = AUTHOR.url;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  link.textContent = AUTHOR.name;
  p.append(`${t('madeBy')} `, link);
  return p;
}

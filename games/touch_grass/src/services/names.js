// Which nicknames are allowed. The Edge Function has the same rules, because only the server can enforce them:
// keep both in step (tests/names.test.mjs compares them).
export const NAME_MAX = 16;
// Letters of any language, digits, spaces and a few signs. No < > & " so that a name can never be read as HTML.
const ALLOWED = /^[\p{L}\p{M}\p{N} _.\-!?*+~#']+$/u;
const BLOCKED = ['fuck', 'shit', 'cunt', 'bitch', 'nigg', 'fagg', 'whore', 'slut', 'rape', 'penis', 'vagina', 'hitler', 'nazi', 'porn', 'dick', 'cock', 'pussy', 'asshole', 'retard'];
const HARMLESS = /cockpit|cocktail|peacock|hancock|woodcock|cockatoo|dickens|dickson|grape|drape|scrape|therap|trapez/g;

export const tidyName = (raw) => String(raw ?? '').normalize('NFC').replace(/\s+/g, ' ').trim();
export function rude(name) {
  const flat = name.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/0/g, 'o').replace(/[1!|]/g, 'i').replace(/3/g, 'e').replace(/[4@]/g, 'a').replace(/[5$]/g, 's').replace(/7/g, 't').replace(/[^a-z]/g, '').replace(HARMLESS, '');
  return BLOCKED.some((w) => flat.includes(w));
}
// What is wrong with a name, or ''
export function nameProblem(name) {
  if (!name) return 'Type a nickname first.';
  if (Array.from(name).length > NAME_MAX) return `A nickname can have up to ${NAME_MAX} characters.`;
  if (!ALLOWED.test(name) || !/[\p{L}\p{N}]/u.test(name)) return 'Use letters, numbers, spaces and simple signs.';
  if (rude(name)) return 'Please choose another nickname.';
  return '';
}

// Exact mentions are editable in the final summary. Speech lookalikes always
// require an explicit confirmation and never become a lead by themselves.
export const zones = ['Berazategui', 'Quilmes', 'Hudson', 'Bernal', 'City Bell', 'Ruta 2'];
const towns = [
  'Quilmes Centro',
  ...zones,
  'La Plata',
  'CABA',
  'Villa España',
  'Ranelagh',
  'Ezpeleta',
  'Plátanos',
  'Florencio Varela',
  'Gutiérrez',
  'Pereyra',
  'Sourigues',
];
const fold = (s) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
const townPattern = new RegExp('\\b(' + towns.map(fold).join('|') + ')\\b', 'g');
const negative = /\b(?:no|menos|excepto)(?: es| estoy| vivo)?(?: en| de)?\s*$/;
const zoneOnly =
  /^(?:hola\s+)?(?:(?:soy|estoy|vivo|es|seria|queda|la obra es|el trabajo es)\s+)?(?:(?:en|de|por|zona|la zona de)\s*)?$/;
const alternatives = [
  [
    'Berazategui',
    /\b(?:[bv]era\s*[sz]a\s*te\s*g(?:u?i|uy|y)|[bv]era\s*sa\s*tegui|(?:[bvm]era|era)\s+sat[eé]ll?ite|(?:[bv]e[rbl][aá]s?|[bv]er[aá])\s+(?:atari|sategui|satequi|s[aá]tegui)|c[aá]sate)(?=\s|[.,!?]|$)/iu,
  ],
  ['Quilmes', /\b(?:kilmes|qu[ií]lmez|quil\s+mes|quilmes|qu[ií]lmis|kilmis)\b/iu],
];
function hit(text, city, index, length, uncertain) {
  const before = fold(text.slice(0, index))
    .replace(/[,!¡.]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  const after = fold(text.slice(index + length)).replace(/[,.!?\s]/g, '');
  return { city, index, length, uncertain, only: zoneOnly.test(before) && !after };
}
const workPlace = /\b(?:obra|trabajo|proyecto|reforma)\s+(?:(?:es|seria|queda|se hace|va a ser)\s+)?en\s+$/;
const correction = /\b(?:perdon|me corrijo|quise decir|en realidad|mejor dicho)[, ]+(?:(?:es )?en )?$/;
export function mentions(text) {
  const phrase = fold(text);
  const matches = Array.from(phrase.matchAll(townPattern)).filter(
    (m) => !negative.test(phrase.slice(0, m.index)),
  );
  const corrected = matches.findLast((m) => correction.test(phrase.slice(0, m.index)));
  const explicit = matches.filter((m) => workPlace.test(phrase.slice(0, m.index)));
  const hasAlternatives = /\b(?:o|u|y)\s+(?:en )?$/.test(phrase.slice(0, matches.at(-1)?.index));
  const selected = corrected ? [corrected] : explicit.length === 1 && !hasAlternatives ? explicit : matches;
  const zoneStatement =
    matches.length > 1 &&
    !phrase
      .replace(townPattern, ' ')
      .replace(
        /\b(?:soy|de|en|vivo|pero|la|el|obra|trabajo|es|seria|queda|o|y|perdon|me|corrijo|quise|decir|realidad|mejor|dicho|no)\b/g,
        '',
      )
      .replace(/[\s,.!?]/g, '');
  return selected.map((m) => {
    const item = hit(
      text,
      towns.find((city) => fold(city) === m[0]),
      m.index,
      m[0].length,
      false,
    );
    return { ...item, only: item.only || zoneStatement };
  });
}

export function locate(text, speech = false) {
  const phrase = fold(text);
  const matches = mentions(text);
  if (new Set(matches.map((m) => m.city)).size > 1) return null;
  const exact = matches[0];
  if (!speech) return exact || null;
  for (const [city, pattern] of alternatives) {
    const m = pattern.exec(text);
    if (!m) continue;
    const before = phrase.slice(0, m.index);
    if (exact && !workPlace.test(before)) continue;
    if (exact && m.index === exact.index) continue;
    if (negative.test(before)) continue;
    if (before.trim() && !/\b(?:en|de|por|zona|localidad|desde)\s+$/.test(before)) continue;
    if (fold(m[0]) === 'casate' && !/\b(?:en|de)\s+$/.test(before)) continue;
    const hint = hit(text, city, m.index, m[0].length, true);
    if (exact) hint.only = mentions(confirmPlace(text, hint))[0]?.only ?? false;
    return hint;
  }
  return exact || null;
}
export function confirmPlace(text, hint) {
  return text.slice(0, hint.index) + hint.city + text.slice(hint.index + hint.length);
}

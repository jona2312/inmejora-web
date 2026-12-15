// Exact mentions are editable in the final summary. Speech lookalikes always
// require an explicit confirmation and never become a lead by themselves.
const towns = [
  'Berazategui',
  'Hudson',
  'Quilmes',
  'Bernal',
  'City Bell',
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
    /\b(?:[bv]era\s*[sz]a\s*te\s*g(?:u?i|uy|y)|[bv]era\s*sa\s*tegui|(?:[bvm]era|era)\s+sat[eé]lite|(?:[bv]e[rbl][aá]s?|[bv]er[aá])\s+(?:atari|sategui|satequi|s[aá]tegui)|c[aá]sate)(?=\s|[.,!?]|$)/iu,
  ],
  ['Quilmes', /\b(?:kilmes|qu[ií]lmez|quil\s+mes|quilmes|qu[ií]lmis|kilmis)\b/iu],
];
function hit(text, city, index, length, uncertain) {
  const before = fold(text.slice(0, index)).trim();
  const after = fold(text.slice(index + length)).replace(/[,.!?\s]/g, '');
  return { city, index, length, uncertain, only: zoneOnly.test(before) && !after };
}
export function locate(text, speech = false) {
  const phrase = fold(text);
  const matches = Array.from(phrase.matchAll(townPattern)).filter(
    (m) => !negative.test(phrase.slice(0, m.index)),
  );
  if (new Set(matches.map((m) => m[0])).size > 1) return null;
  if (matches.length) {
    const m = matches[0];
    return hit(
      text,
      towns.find((city) => fold(city) === m[0]),
      m.index,
      m[0].length,
      false,
    );
  }
  if (!speech) return null;
  for (const [city, pattern] of alternatives) {
    const m = pattern.exec(text);
    if (!m) continue;
    const before = phrase.slice(0, m.index);
    if (negative.test(before)) continue;
    if (before.trim() && !/\b(?:en|de|por|zona|localidad|desde)\s+$/.test(before)) continue;
    if (fold(m[0]) === 'casate' && !/\b(?:en|de)\s+$/.test(before)) continue;
    return hit(text, city, m.index, m[0].length, true);
  }
  return null;
}
export function confirmPlace(text, hint) {
  return text.slice(0, hint.index) + hint.city + text.slice(hint.index + hint.length);
}

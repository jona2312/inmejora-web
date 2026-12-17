// Declarations keep spoken amounts and local formatting. No price or exchange-rate arithmetic.
export const investmentOptions = {
  defined: 'Tengo un monto definido',
  approximate: 'Tengo un estimado',
  range: 'Tengo un rango',
  limit: 'Tengo un tope',
  guidance: 'Necesito orientación sobre costos',
  stages: 'Quiero hacerlo por etapas',
  advisor: 'Prefiero hablar con un asesor',
};
export const startOptions = {
  asap: 'Lo antes posible',
  month: 'En el próximo mes',
  one_to_three: 'En 1 a 3 meses',
  three_to_six: 'En 3 a 6 meses',
  later: 'En más de 6 meses',
  specific: 'Otra fecha o plazo',
  flexible: 'Todavía sin fecha',
};
export const monetary = (kind) => ['defined', 'approximate', 'range', 'limit'].includes(kind);
const fold = (s) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
const unit = /(?:u\$s|us\$|usd|dolares?|dolar|ars|pesos?(?: argentinos?)?|\$)/.source;
const digit = /(?:\d{1,3}(?:[ .]\d{3})+(?:,\d{1,2})?|\d+(?:[.,]\d+)?)/.source;
const word =
  /(?:un[oa]?|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|once|doce|trece|catorce|quince|dieci\w+|veinti\w+|veinte|treinta|cuarenta|cincuenta|sesenta|setenta|ochenta|noventa|cien(?:to)?|quinientos|[a-z]+cientos)/
    .source;
const tens = '(?:treinta|cuarenta|cincuenta|sesenta|setenta|ochenta|noventa)';
const count =
  '(?:' + digit + '|(?:' + word + ' )?' + tens + ' y ' + word + '|' + word + '(?: ' + word + ')?)';
const quantity = count + '(?: (?:millon(?:es)?(?: y medio| ' + count + ' mil)?|mil)|k)?';
const amount = new RegExp(
  '(?:^|[^a-z0-9.,])(?:(' +
    unit +
    ') *)?(' +
    quantity +
    ')(?: *(?:de )?(' +
    unit +
    ')(?![a-z]))?(?![a-z0-9]|[.,]\\d)',
  'g',
);
function readInvestment(s, original) {
  let result, last;
  // Keep both ends even when the same currency is repeated at each end of a range.
  for (const m of s.matchAll(amount)) {
    const [, prefix, number, suffix] = m;
    const offset = m.index + m[0].indexOf(number);
    const value = original.slice(offset, offset + number.length);
    const before = s.slice(0, m.index).trimEnd();
    const after = s.slice(m.index + m[0].length);
    const money = prefix || suffix;
    const budget =
      /(?:presupuesto|inversion|invertir|gastar|dispongo de|cuento con|tope|maximo)(?: (?:es|de|unos?|hasta|entre|aprox|aproximadamente|alrededor de|es de|de entre|de hasta))?[ :]*$/.test(
        before,
      );
    const joiner = last && s.slice(last.end, m.index + 1).trim();
    const range =
      last &&
      /^(?:a|hasta|y|-)$/.test(joiner) &&
      (last.between || joiner !== 'y' || (last.currency && money));
    const currency = money && (/^(?:u|dolar)/.test(money) ? 'USD' : 'ARS');
    const current = {
      value,
      currency,
      budget,
      between: /(?:entre|desde)$/.test(before),
      end: m.index + m[0].length,
    };
    const prior = last;
    last = current;
    if (range && !/^ *(?:dias?|semanas?|meses?|anos?|metros?|m2)\b/.test(after)) {
      const combined = prior.value + ' ' + joiner + ' ' + value;
      const code = currency || prior.currency;
      if (currency && prior.currency && prior.currency !== currency) return;
      if (
        combined.length <= 60 &&
        (code || prior.budget || /\b(?:mil|millones|mill[oó]n)\b/i.test(combined))
      ) {
        result = { kind: 'range', amount: combined, ...(code && { currency: code }) };
        continue;
      }
    }
    if (!money && /^un[oa]?$/i.test(value)) continue;
    if (!money && !budget && !/\b(?:mil|millones|mill[oó]n)\b/i.test(value)) continue;
    if (!money && /^ *(?:m2?|metros?|dias?|semanas?|meses?|anos?|ambientes?|x)\b/.test(after)) continue;
    if (/(?:no tengo|no cuento con|me (?:cobraron|cotizaron)|cuesta|salio|costo|por m2)$/.test(before))
      continue;
    if (value.length > 60) continue;
    let kind = 'defined';
    if (current.between) kind = 'range';
    else if (/(?:hasta|maximo|tope|no mas de|tope de)$/.test(before)) kind = 'limit';
    else if (
      /(?:aprox|alrededor|unos?\b|estimad|mas o menos)/.test(before.slice(-30)) ||
      /^ *(?:aprox|mas o menos)/.test(after)
    )
      kind = 'approximate';
    result = { kind, amount: value, ...(currency && { currency }) };
  }
  if (result) return result;
  if (/\b(?:por etapas|en etapas|de a poco)\b/.test(s)) return { kind: 'stages' };
  if (/\b(?:hablar|conversar|consultar)(?:lo)? con (?:un|una|el|la) asesor/.test(s))
    return { kind: 'advisor' };
  if (
    /\b(?:no (?:tengo|se|defini) (?:un |el )?(?:presupuesto|cuanto)|sin presupuesto|necesito orientacion|no se que invertir|cuanto (?:cuesta|sale|costaria))\b/.test(
      s,
    )
  )
    return { kind: 'guidance' };
  if (/\b(?:tengo|cuento con) (?:un |el )?presupuesto (?:definido|cerrado|fijo)\b/.test(s))
    return { kind: 'defined' };
}

const month =
  /(?:enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|setiembre|octubre|noviembre|diciembre)/
    .source;
const when = new RegExp(
  /\b(?:en un plazo de |en |para |a |el |dentro de |de aca a |a partir de |a mediados de |a (?:fines|principios) de |desde )/
    .source +
    '(?:' +
    /(?:el )?(?:mes de |\d{1,2} de )?/.source +
    month +
    /(?: (?:de )?\d{4})?|\d{1,2}\/\d{1,2}(?:\/\d{2,4})?|/.source +
    count +
    '(?: a ' +
    count +
    ')? ' +
    /(?:dias?|semanas?|mes(?:es)?|anos?)|(?:el )?(?:mes|ano) (?:que viene|proximo)|(?:la )?semana (?:que viene|proxima)|(?:el )?(?:proximo mes|proximo ano)|fin de ano/
      .source +
    ')\\b|' +
    /\b(?:hoy|manana|esta semana|este mes|la semana que viene)\b/.source,
  'g',
);
function readStart(s, original) {
  if (
    /\b(?:sin fecha|no tengo fecha|no se cuando|todavia no defini cuando|sin apuro|cuando se pueda)\b/.test(
      s,
    )
  )
    return { kind: 'flexible' };
  if (/\b(?:no (?:es )?urgente|no (?:tengo )?prisa|no hay apuro)\b/.test(s)) return { kind: 'flexible' };
  if (
    /\b(?:lo antes posible|cuanto antes|urgente|de inmediato|(?:empezar|iniciar|arrancar) ya)\b/.test(s)
  )
    return { kind: 'asap' };
  const matches = [...s.matchAll(when)].filter(
    (m) =>
      !/^ *(?:tengo que |debo |quiero )?(?:terminar|finalizar|entregar)/.test(
        s.slice(m.index + m[0].length),
      ) &&
      !/(?:terminar|terminad[oa]|finalizar|list[oa]|entregar|dura|pagar|cuotas|no|hice|pinte|cotizacion|presupuesto) (?:la obra )?$/.test(
        s.slice(0, m.index),
      ),
  );
  const last = matches.at(-1);
  if (last && last[0].length <= 80)
    return { kind: 'specific', detail: original.slice(last.index, last.index + last[0].length) };
}
export const paymentOptions = {"cash":"Efectivo","transfer":"Transferencia bancaria","debit":"Tarjeta de débito","credit":"Tarjeta de crédito","installments":"Tarjeta de crédito en cuotas","mixed":"Pago combinado","financing":"Quiero conocer las alternativas de financiación","advisor":"Prefiero conversarlo con un asesor"};

// Recognize preferences only. Never derive settlement instructions or an amount.
function paymentPreference(s) {
  const part=s.split(/\b(?:perdon|mejor dicho|en realidad|me corrijo)\b/).at(-1);
  const positive = part.replace(/\b(?:sin |no (?:quiero |puedo )?(?:pagar )?(?:en |con )?)(?:tarjeta de )?(?:credito|debito|cuotas|efectivo|transferencia|financiacion|pago combinado|pago mixto)\b/g, '');
  if (/\b(?:pago combinado|combinar (?:medios|pagos)|pago mixto)\b/.test(positive)) return 'mixed';
  if (/\b(?:parte|mitad|resto)\b/.test(positive) && /\btarjeta\b/.test(positive) && /\b(?:efectivo|transferencia)\b/.test(positive) && !/\bo\b/.test(positive)) return 'mixed';
  const matches=[];
  if (/\b(?:efectivo|cash)\b/.test(positive)) matches.push('cash');
  if (/\b(?:transferencias?|transferir)\b/.test(positive)) matches.push('transfer');
  if (/\bdebito\b/.test(positive)) matches.push('debit');
  if (/\bcuotas?\b/.test(positive) && /\b(?:credito|tarjeta)\b/.test(positive)) matches.push('installments');
  else if (/\b(?:tarjeta (?:de )?credito|con credito)\b/.test(positive)) matches.push('credit');
  if (matches.length>1) return /\bo\b/.test(positive) ? undefined : 'mixed';
  if (matches.length) return matches[0];
  if (/\b(?:financiar|financiacion|financiamiento|en cuotas)\b/.test(positive)) return 'financing';
  if (/\b(?:pago|pagar|pagos)\b/.test(positive) && /\basesor(?:a)?\b/.test(positive)) return 'advisor';
}
export function readPlanning(text = '') {
  const original = text.normalize('NFC').replace(/\s+/g, ' ');
  const s = fold(original);
  const investment = /\b(?:pago|pagar|pagos)\b/.test(s) && /\basesor(?:a)?\b/.test(s) && !/presupuesto|inversion/.test(s)
    ? undefined : readInvestment(s, original);
  const start = readStart(s, original);
  const payment = paymentPreference(s);
  return { ...(investment && { investment }), ...(start && { start }), ...(payment && {payment}) };
}

// Recompute on story edits. Explicit selections (including clearing a field) win independently.
export function projectPlanning({ text, scope, priorPlan, zonePlan, planningEdits }) {
  return { ...priorPlan, ...readPlanning(text), ...readPlanning(scope), ...zonePlan, ...planningEdits };
}

export function declaredPlan(data) {
  const { investment, start, payment } = projectPlanning(data);
  const plan = {};
  if (payment) plan.payment=payment;
  if (investment) {
    const { kind, currency, amount } = investment;
    plan.investment = { kind };
    if (monetary(kind)) {
      if (amount?.trim()) plan.investment.amount = amount.trim();
      if (currency) plan.investment.currency = currency;
    }
  }
  if (start) {
    plan.start = { kind: start.kind };
    if (start.kind === 'specific' && start.detail?.trim()) plan.start.detail = start.detail.trim();
  }
  return plan;
}

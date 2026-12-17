import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronRight,
  ImagePlus,
  MessageCircle,
  ListChecks,
  Pencil,
  PaintRoller,
  Grid2X2,
  House,
  LampDesk,
  Trees,
  Wrench,
  Hammer,
  Ellipsis,
  LockKeyhole,
} from 'lucide-react';
import { createProjectCoreClient } from '../../lib/projectCoreClient';
import {
  services,
  interpret,
  campaign,
  lead,
  contactFor,
  nationalMobile,
  preparePhotos,
  delivery,
} from './flow';
import { Dictate, Sound, prompts, useReadQuestions } from './Voice';
import { locate, confirmPlace, mentions, zones } from './localities';
import Planning, { PlanSummary } from './PlanningFields.jsx';
import { projectPlanning, readPlanning } from './planning.js';
import './diagnostico.css';

const icons = [PaintRoller, Grid2X2, House, LampDesk, Trees, Wrench, Hammer, Ellipsis];
const blank = {
  service: null,
  text: '',
  scope: '',
  room: '',
  measurements: '',
  locality: '',
  reference: '',
  name: '',
  channel: 'whatsapp',
  phone: '',
  prefix: '+549',
  customPrefix: '',
  email: '',
  consent: false,
};
const steps = ['idea', 'scope', 'place', 'review'];

function Blueprint() {
  return (
    <svg className="dx-plan" viewBox="0 0 300 175" fill="none" aria-hidden="true">
      <g stroke="currentColor" strokeLinejoin="round">
        <path
          opacity=".28"
          strokeDasharray="3 4"
          d="M4 75H296M44 3V170M250 12V166M13 133H298M117 0V160M0 102H300"
        />
        <path d="M20 135L20 77L117 22L215 77V135M10 76L117 15L223 75M117 22L117 135M0 135H300M158 43L250 43L288 74V135M215 77H288M42 135V81L117 38L192 81V135" />
        <path fill="currentColor" opacity=".15" d="M44 82L115 41V134H44Z" />
        <path d="M43 81H192M81 134V81M155 134V81M225 134V91H277V134M250 91V134M32 144H279M28 140L36 148M275 140L283 148" />
        <path strokeWidth="2" d="M9 76L117 15L223 75M20 135H288" />
      </g>
    </svg>
  );
}

export default function Diagnostico({ demo = false }) {
  const [hint, setHint] = useState(null);
  const [choices, setChoices] = useState([]);
  const [otherZone, setOtherZone] = useState(false);
  const [contactError, setContactError] = useState('');
  const [previewContact, setPreviewContact] = useState('');
  const [lastStory, setLastStory] = useState('');
  const [step, setStep] = useState('start');
  const [talk, setTalk] = useState(false);
  const [listening, setListening] = useState(false);
  const [sound, setSound] = useState(false);
  const [data, setData] = useState(blank);
  const [photos, setPhotos] = useState([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);
  const [source] = useState(() => campaign(window.location.search));
  const send = useRef(null);
  const lock = useRef(false);
  const title = useRef(null);
  const reform = talk && step === 'scope' && data.service?.title === 'Reformas generales';
  const prompt = {
    idea: data.locality || data.priorPlan || lastStory ? 'work' : 'welcome',
    scope: reform ? 'renovation' : data.service?.question,
    place: hint ? (hint.city === 'Berazategui' ? 'confirm-bera' : 'confirm-quilmes') : 'zone',
    review: 'review',
  }[step];
  const question = {
    start: 'Empecemos por entenderte',
    idea: talk ? (prompt === 'welcome' ? 'Contame tu idea' : prompts.work.text) : '¿Qué querés hacer?',
    scope: reform ? 'Reformas generales' : data.service?.question,
    place: prompts[prompt]?.text,
    review: '¿Así lo querés pedir?',
    existing: 'Ya hay una consulta en esta sesión',
    partial: 'Recibimos tu pedido. Faltan fotos.',
    received: 'Recibimos tu pedido',
    example: 'Simulación. No se envió ningún pedido',
    uncertain: 'Falta confirmar la recepción',
  }[step];
  useReadQuestions(prompt, sound && steps.includes(step));
  useEffect(() => {
    if (step !== 'start') {
      title.current?.focus({ preventScroll: true });
      window.scrollTo(0, 0);
    }
  }, [step]);
  function go(next) {
    if (next === 'start') window.scrollTo(0, 0);
    setError('');
    if (next !== 'place') {
      setHint(null);
      setChoices([]);
      setOtherZone(false);
    }
    setContactError('');
    setStep(next);
  }
  function update(fields) {
    if (
      'channel' in fields ||
      'phone' in fields ||
      'email' in fields ||
      'prefix' in fields ||
      'customPrefix' in fields
    )
      setContactError('');
    setData((prev) => ({ ...prev, ...fields }));
    setError('');
  }
  const field = (key) => ({
    readOnly: listening,
    value: data[key],
    onChange: (e) => update({ [key]: e.target.value }),
  });
  const dictate = (key, limit) => (
    <Dictate
      key={step}
      onActive={setListening}
      onResult={(value) => {
        const next = [data[key].trim(), value.trim()].filter(Boolean).join(' ');
        if (key === 'locality') {
          const found = locate(value, true);
          const plan = readPlanning(value);
          if (Object.keys(plan).length) update({ zonePlan: { ...data.zonePlan, ...plan } });
          if (found?.uncertain) return setHint({ ...found, field: key });
          if (found) return selectCity(found.city);
          setError('Elegí la zona abajo o escribila en Otra zona.');
          return;
        }
        update({ [key]: next });
        if (next.length > limit)
          return setError('Revisá el texto. Acortalo en ' + (next.length - limit) + ' caracteres.');
        if (key === 'text') nextIdea(next, true);
        if (key === 'scope') finishScope(next);
      }}
    />
  );
  function choose(service) {
    if (service !== data.service) update({ service, scope: '' });
    go('scope');
  }
  function start(conversation) {
    setTalk(conversation);
    setSound(conversation);
    go('idea');
  }
  function selectCity(city) {
    update({ locality: city });
    setOtherZone(!zones.includes(city));
    setChoices([]);
    setHint(null);
    if (!data.service) return go('idea');
    if (talk && city !== 'Ruta 2') go('review');
  }
  function acceptCity() {
    if (!hint.only && hint.field !== 'locality') {
      const text = confirmPlace(data[hint.field], hint);
      update({ [hint.field]: text });
      if (hint.field === 'text') setLastStory(text);
    }
    selectCity(hint.city);
  }
  function finishScope(scope) {
    if (!scope.trim() && !data.text.trim()) return setError('Elegí una opción o contanos qué necesitás.');
    const found = locate(scope, true);
    if (found?.uncertain) {
      setHint({ ...found, field: 'scope' });
      return go('place');
    }
    const info = interpret(scope);
    if (info.room && !data.room) update({ room: info.room });
    if (info.locality && !data.locality) update({ locality: info.locality });
    go(info.locality || data.locality ? 'review' : 'place');
  }
  function nextIdea(text = data.text, speech = false) {
    text = text.trim();
    if (text.length > 1750) return setError('Acortá el relato a 1750 caracteres para continuar.');
    if (
      text.length < 4 ||
      /^(?:hola|hol[aá] buenas|buenas(?: tardes| noches)?|buen día|buenos días|presupuesto|hola cómo estás)[!.?¿¡ ]*$/i.test(
        text,
      ) ||
      !/[aeiouáéíóú]/i.test(text)
    ) {
      if (speech) start(false);
      return setError('Podés escribir tu idea o elegir una opción.');
    }
    const found = locate(text, true);
    const cities = [...new Set(mentions(text).map((item) => item.city))];
    const info = interpret(text);
    const onlyZones =
      cities.length > 1 &&
      !info.room &&
      !info.service.match &&
      !/\b(quiero|necesito|hacer|cambiar|colocar|instalar)\b/i.test(text);
    const spokenPlan = readPlanning(text);
    // A customer can start with a budget or a date before describing the work.
    const planningFirst =
      !data.service &&
      !info.service.match &&
      !info.room &&
      (spokenPlan.investment || spokenPlan.start || spokenPlan.payment) &&
      /^(?:tengo |cuento con |mi presupuesto |dispongo de |(?:prefiero|quiero) (?:pagar|invertir|empezar|arrancar) |me gustaría empezar |usd |ars )/i.test(
        text,
      ) &&
      !/\b(?:para (?!empezar|arrancar)|hacer|construir|cambiar|colocar|instalar|necesito|quisiera)\b/i.test(
        text,
      );
    if (found?.only || onlyZones || planningFirst) {
      update({
        text: '',
        service: null,
        scope: '',
        ...(Object.keys(spokenPlan).length && { priorPlan: { ...data.priorPlan, ...spokenPlan } }),
      });
      setLastStory('');
      if (planningFirst && !found && !cities.length) return;
      if (found && !found.uncertain) return update({ locality: found.city });
      update({ locality: '' });
      setChoices(cities);
      if (found) setHint({ ...found, field: 'text' });
      return go('place');
    }
    if (
      speech &&
      !info.service.match &&
      !info.room &&
      !found &&
      !cities.length &&
      !/\b(quiero|necesito|hacer|cambiar|colocar|instalar)\b/i.test(text)
    ) {
      start(false);
      return setError('Elegí una opción. Conservamos el texto para que puedas corregirlo.');
    }
    // A manual correction wins over a repeated mention in the story.
    const previous = lastStory;
    const priorCities = new Set(mentions(previous).map((item) => item.city));
    const samePlaces =
      previous &&
      data.locality &&
      priorCities.size === cities.length &&
      cities.every((city) => priorCities.has(city)) &&
      locate(previous, true)?.city === found?.city;
    const locality = samePlaces ? data.locality : info.locality || data.locality;
    setLastStory(text);
    update({
      text,
      locality,
      service: previous === text && data.service ? data.service : info.service,
      room: info.room && info.room !== interpret(previous).room ? info.room : data.room,
    });
    if (!samePlaces && (found?.uncertain || cities.length > 1)) {
      update({ locality: '' });
      setChoices(cities);
      if (found?.uncertain) setHint({ ...found, field: 'text' });
      return go('place');
    }
    if (locality) return go('review');
    if (/^reformas? generales[.! ]*$/i.test(text) && !data.scope) return go('scope');
    go('place');
  }
  async function attach(event) {
    const files = Array.from(event.target.files);
    event.target.value = '';
    if (!files.length || lock.current) return;
    lock.current = true;
    setBusy(true);
    setError('');
    try {
      setPhotos(await preparePhotos(files));
    } catch (e) {
      setError(e.message);
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  async function submit(event) {
    event.preventDefault();
    if (lock.current) return;
    try {
      contactFor(data);
    } catch (e) {
      setError('');
      setContactError(e.message);
      return;
    }
    let values;
    try {
      values = lead(data, source);
    } catch (e) {
      setError(e.message);
      return;
    }
    if (demo) {
      setPreviewContact(values.phone || values.email);
      go('example');
      return;
    }
    lock.current = true;
    setBusy(true);
    setError('');
    try {
      send.current ??= delivery(createProjectCoreClient());
      const receipt = await send.current(values, photos);
      setResult(receipt);
      go(receipt.status);
    } catch (e) {
      if (e.status === 422) {
        go('review');
        setError('El equipo no recibió el pedido. Revisá los datos y volvé a enviarlo.');
      } else go('uncertain');
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  const sequence = talk
    ? [
        'idea',
        ...(step === 'scope' || data.scope ? ['scope'] : []),
        ...(step === 'place' ? ['place'] : []),
        'review',
      ]
    : steps;
  const index = sequence.indexOf(step);
  const review = step === 'review';
  const extras = (
    <details>
      <summary>Ambiente, medidas y fotos · Opcional</summary>
      <label>
        Ambiente o sector <small>Opcional</small>
        <input maxLength={100} placeholder="Ej. Cocina" {...field('room')} />
      </label>
      <label>
        Medidas <small>Opcional</small>
        <input maxLength={100} placeholder="Ej. 3 × 4 m" {...field('measurements')} />
      </label>
      <label className="dx-photos">
        <ImagePlus /> {photos.length ? 'Reemplazar fotos' : 'Agregar fotos privadas'}
        <input
          type="file"
          aria-label="Fotos privadas"
          multiple
          accept="image/jpeg,image/png,image/webp"
          onChange={attach}
        />
      </label>
      <small>Opcional · Hasta 4 fotos JPG, PNG o WebP de 2 MB cada una.</small>
      {photos.length > 0 && (
        <button type="button" className="dx-link" onClick={() => setPhotos([])}>
          Quitar fotos ({photos.length})
        </button>
      )}
    </details>
  );
  const plan = projectPlanning(data);
  const summary = (
    <div className="dx-summary">
      <div>
        <strong>{data.service?.title}</strong>
        {review && (
          <button
            type="button"
            className="dx-link"
            onClick={() => {
              setTalk(false);
              setSound(false);
              go('scope');
            }}
          >
            <Pencil /> Editar trabajo
          </button>
        )}
      </div>
      {data.text.trim() && <p>{data.text}</p>}
      {review && data.text && (
        <button type="button" className="dx-link" onClick={() => start(true)}>
          Corregir lo que dije
        </button>
      )}
      {data.scope.trim() && <p>{data.scope}</p>}
      <div>
        <strong>
          {[data.locality, data.locality === 'Ruta 2' && data.reference, data.room]
            .filter(Boolean)
            .join(' · ')}
        </strong>
        {review && (
          <button
            type="button"
            className="dx-link"
            onClick={() => {
              setOtherZone(!zones.includes(data.locality));
              go('place');
            }}
          >
            <Pencil /> Lugar y fotos
          </button>
        )}
      </div>
      {data.measurements && <p>{data.measurements}</p>}
      <PlanSummary {...plan} />
      {photos.length > 0 && <p>Fotos seleccionadas · {photos.length}</p>}
    </div>
  );
  return (
    <section className="dx" data-clarity-mask="true" aria-label="Diagnóstico del proyecto">
      <div className="dx-shell">
        {demo && (
          <header>
            <strong>
              IN<span>MEJORA</span>
            </strong>
            <small>DEMO · SIN ENVÍOS</small>
          </header>
        )}
        {index >= 0 && (
          <div className="dx-tools">
            <button
              type="button"
              disabled={busy || listening}
              className="dx-link"
              onClick={() => go(sequence[index - 1] || 'start')}
            >
              <ArrowLeft /> Atrás
            </button>
            {talk && !listening && <Sound on={sound} toggle={() => setSound(!sound)} />}
            <small>
              {talk
                ? { idea: 'Tu idea', scope: 'Detalles', place: 'Zona', review: 'Revisión' }[step]
                : index + 1 + ' / ' + sequence.length}
            </small>
          </div>
        )}
        {index >= 0 && !talk && (
          <div className="dx-progress">
            {sequence.map((s, i) => (
              <i key={s} className={i <= index ? 'lit' : ''} />
            ))}
          </div>
        )}
        {step === 'start' && <Blueprint />}
        <h1 tabIndex="-1" ref={title}>
          {question}
          {step === 'start' && <span>.</span>}
        </h1>
        {step === 'start' && (
          <>
            <p>
              ¿Qué querés mejorar en tu casa o negocio? Desde pintar un ambiente hasta una reforma completa,
              te acompañamos con el diseño, el presupuesto y la obra.
            </p>
            <button className="dx-choice primary" onClick={() => start(false)}>
              <ListChecks />
              <span>
                Comenzar diagnóstico<small>Elegí opciones paso a paso</small>
              </span>
              <ChevronRight />
            </button>
            <button className="dx-choice" onClick={() => start(true)}>
              <MessageCircle />
              <span>
                Hablar con la asistente<small>Escribí o dictá · Voz generada por IA</small>
              </span>
              <ChevronRight />
            </button>
            <small className="dx-note">
              <LockKeyhole />
              {demo ? 'Prueba privada. Usá datos ficticios.' : 'Sin registro. Vos decidís cuándo enviar.'}
            </small>
          </>
        )}
        <form
          noValidate
          onSubmit={(e) => {
            if (review) return submit(e);
            e.preventDefault();
            if (busy || listening || hint) return;
            if (step === 'idea' && talk) return nextIdea();
            if (step === 'scope') return finishScope(data.scope);
            if (step === 'place') {
              if (data.locality.trim().length < 2) return setError('Indicá la zona del trabajo.');
              const found = locate(data.locality, true);
              if (found?.uncertain) return setHint({ ...found, field: 'locality' });
              if (new Set(mentions(data.locality).map((m) => m.city)).size > 1)
                return setError('Elegí una sola zona para el trabajo.');
              if (!data.service) return selectCity(data.locality.trim());
              go('review');
            }
          }}
        >
          <fieldset disabled={busy}>
            {step === 'idea' &&
              (talk ? (
                <>
                  {data.locality && <p className="dx-bubble">Zona del trabajo · {data.locality}</p>}
                  {data.priorPlan && <PlanSummary {...data.priorPlan} />}
                  {prompt === 'welcome' && <p>{prompts.welcome.text}</p>}
                  {demo && <small>Para dictar, abrí el archivo descargado en Chrome o Edge.</small>}
                  {dictate('text', 1750)}
                  <textarea
                    {...field('text')}
                    maxLength={1750}
                    rows={3}
                    aria-label="Tu idea"
                    placeholder="O escribí acá, por ejemplo, quiero renovar la cocina…"
                  />

                  <button
                    className="dx-link"
                    type="button"
                    disabled={listening}
                    onClick={() => {
                      const info = interpret(data.text);
                      if (!data.locality && info.locality) update({ locality: info.locality });
                      if (!data.room && info.room) update({ room: info.room });
                      start(false);
                    }}
                  >
                    Prefiero elegir opciones
                  </button>
                </>
              ) : (
                <div className="dx-grid">
                  {services.map((service, i) => {
                    const Icon = icons[i];
                    return (
                      <button
                        key={service.title}
                        className="dx-choice"
                        type="button"
                        onClick={() => choose(service)}
                      >
                        <Icon />
                        {service.title}
                      </button>
                    );
                  })}
                </div>
              ))}
            {step === 'scope' && (
              <>
                {reform ? (
                  <p>{prompts.renovation.text}</p>
                ) : (
                  data.text.trim() && <p className="dx-bubble">{data.text}</p>
                )}
                <label>
                  Trabajo
                  <select
                    disabled={listening}
                    value={data.service.title}
                    onChange={(e) => choose(services.find((s) => s.title === e.target.value))}
                  >
                    {services.map((s) => (
                      <option key={s.title}>{s.title}</option>
                    ))}
                  </select>
                </label>
                <div className="dx-chips dx-scope">
                  {data.service.options.map((option) => (
                    <button
                      key={option}
                      type="button"
                      className="dx-chip"
                      aria-pressed={data.scope === option}
                      disabled={listening}
                      onClick={() => {
                        update({ scope: option });
                        go(data.locality ? 'review' : 'place');
                      }}
                    >
                      {option}
                    </button>
                  ))}
                </div>
                <textarea
                  rows="2"
                  maxLength={550}
                  aria-label="Detalle del trabajo"
                  placeholder="O contalo con tus palabras…"
                  {...field('scope')}
                />
                {talk && dictate('scope', 550)}
                {data.service.title === 'Reforma estructural' && (
                  <small>Un profesional deberá evaluar la estructura antes de definir el trabajo.</small>
                )}
                {data.text.trim() && (
                  <button
                    type="button"
                    className="dx-link"
                    onClick={() => {
                      setTalk(true);
                      go('idea');
                    }}
                  >
                    Editar mi relato
                  </button>
                )}
              </>
            )}
            {step === 'place' && (
              <>
                {hint ? (
                  <>
                    {data.text && <p className="dx-bubble">{data.text}</p>}
                    <p>Confirmá la zona o elegí otra para seguir.</p>
                    <button className="dx-main" type="button" onClick={acceptCity}>
                      Sí, en {hint.city}
                      <Check />
                    </button>
                    <button
                      className="dx-link"
                      type="button"
                      onClick={() => {
                        if (hint.field === 'locality') update({ locality: '' });
                        setOtherZone(false);
                        setHint(null);
                      }}
                    >
                      Cambiar zona
                    </button>
                  </>
                ) : (
                  <>
                    {data.text && <p className="dx-bubble">{data.text}</p>}
                    <p>
                      {choices.length > 1
                        ? 'Mencionaste varias zonas. Elegí una para esta obra.'
                        : talk
                          ? 'Si querés, podés elegirla acá abajo.'
                          : 'Con la zona alcanza. No hace falta la dirección.'}
                    </p>
                    <div className="dx-zones">
                      {[...new Set([...choices, ...zones])].map((city) => (
                        <button
                          type="button"
                          className="dx-chip"
                          key={city}
                          disabled={listening}
                          aria-pressed={data.locality === city && !otherZone}
                          onClick={() => selectCity(city)}
                        >
                          {city}
                        </button>
                      ))}
                      <button
                        type="button"
                        className="dx-chip"
                        disabled={listening}
                        aria-pressed={otherZone}
                        onClick={() => {
                          if (!otherZone) update({ locality: '' });
                          setOtherZone(true);
                        }}
                      >
                        Otra zona
                      </button>
                    </div>
                    {(otherZone || (data.locality && !zones.includes(data.locality))) && (
                      <label>
                        Zona del trabajo
                        <input
                          maxLength={100}
                          autoComplete="address-level2"
                          placeholder="Ej. Quilmes Centro"
                          {...field('locality')}
                        />
                      </label>
                    )}
                    {data.locality === 'Ruta 2' && (
                      <label>
                        Kilómetro o barrio <small>Opcional</small>
                        <input maxLength={85} placeholder="Ej. km 42" {...field('reference')} />
                      </label>
                    )}
                    {talk && dictate('locality', 100)}
                    {data.service && extras}
                  </>
                )}
              </>
            )}
            {review && (
              <>
                {summary}
                <Planning
                  plan={plan}
                  change={(key, value) => update({ planningEdits: { ...data.planningEdits, [key]: value } })}
                />
                {extras}
                {data.service.title === 'Reforma estructural' && (
                  <small>La viabilidad requiere una evaluación profesional.</small>
                )}
                <label>
                  ¿Cómo te llamás?
                  <input
                    autoComplete={demo ? 'off' : 'given-name'}
                    maxLength={100}
                    placeholder="Tu nombre"
                    {...field('name')}
                  />
                </label>
                <div className="dx-contact">
                  <strong>{data.channel === 'email' ? 'Correo electrónico' : 'WhatsApp'}</strong>
                  <button
                    type="button"
                    className="dx-link"
                    onClick={() =>
                      update({
                        channel: data.channel === 'email' ? 'whatsapp' : 'email',
                      })
                    }
                  >
                    {data.channel === 'email' ? 'Usar WhatsApp' : 'Usar correo'}
                  </button>
                </div>
                {data.channel === 'email' ? (
                  <input
                    type="email"
                    aria-label="Correo electrónico"
                    autoComplete={demo ? 'off' : 'email'}
                    autoCapitalize="none"
                    aria-invalid={!!contactError}
                    aria-describedby="dx-contact-error"
                    maxLength={254}
                    placeholder="tu@correo.com"
                    {...field('email')}
                  />
                ) : (
                  <>
                    <div className="dx-phone">
                      <select
                        aria-label="Prefijo de país"
                        value={data.prefix}
                        onChange={(e) => update({ prefix: e.target.value, phone: '' })}
                      >
                        <option value="+549">🇦🇷 +54 9</option>
                        <option value="+598">🇺🇾 +598</option>
                        <option value="+55">🇧🇷 +55</option>
                        <option value="+56">🇨🇱 +56</option>
                        <option value="+595">🇵🇾 +595</option>
                        <option value="+591">🇧🇴 +591</option>
                        <option value="+">Otro país</option>
                      </select>
                      <input
                        type="tel"
                        inputMode="tel"
                        autoComplete={demo ? 'off' : 'tel-national'}
                        maxLength={40}
                        aria-label="WhatsApp"
                        placeholder="Área y número"
                        aria-invalid={!!contactError}
                        aria-describedby="dx-phone-help dx-contact-error"
                        value={data.phone}
                        onChange={(e) => {
                          const raw = e.target.value;
                          const number = data.prefix === '+549' && nationalMobile(raw);
                          update({
                            phone: number && /^(?:\+?54|0)/.test(raw.replace(/[\s()-]/g, '')) ? number : raw,
                          });
                        }}
                      />
                    </div>
                    {data.prefix === '+' && (
                      <label>
                        Prefijo internacional
                        <input
                          type="tel"
                          inputMode="tel"
                          maxLength={4}
                          placeholder="+34"
                          {...field('customPrefix')}
                        />
                      </label>
                    )}
                    <small id="dx-phone-help">
                      {data.prefix === '+549'
                        ? 'Ingresá el código de área y el número, sin 0 ni 15'
                        : 'Ingresá el número del país seleccionado.'}
                    </small>
                  </>
                )}
                {contactError && (
                  <p id="dx-contact-error" role="alert">
                    {contactError}
                  </p>
                )}
                {demo && <small>Usá datos ficticios para esta prueba.</small>}
                <label className="dx-check">
                  <input
                    type="checkbox"
                    checked={data.consent}
                    onChange={(e) => update({ consent: e.target.checked })}
                  />
                  Autorizo a INMEJORA a guardar mi consulta y fotos de forma privada y contactarme por este
                  pedido.
                </label>
                <small>
                  El equipo revisará el trabajo antes de cotizar. No se confirma una visita ni un precio.
                </small>
              </>
            )}
            {error && <p role="alert">{error}</p>}
            {index >= 0 && !hint && (index > 0 || talk) ? (
              <button type="submit" disabled={listening} className="dx-main">
                {busy
                  ? 'Procesando…'
                  : review
                    ? demo
                      ? 'Ver pedido de prueba'
                      : 'Pedir cotización'
                    : step === 'place'
                      ? data.service
                        ? 'Revisar pedido'
                        : 'Continuar'
                      : 'Continuar'}
                <ArrowRight />
              </button>
            ) : null}
          </fieldset>
        </form>
        {step === 'existing' && (
          <p>
            No enviamos este pedido ni sus fotos. Desde tu consulta anterior podés retomar la conversación.
          </p>
        )}
        {step === 'received' && (
          <p>
            <Check /> Tu solicitud quedó registrada para revisión del equipo. Te contactaremos por el medio
            que elegiste.
          </p>
        )}
        {step === 'partial' && (
          <p>
            Quedan {result.remaining} fotos por confirmar. Podés reintentar sin volver a enviar el pedido.
            Mantené esta página abierta hasta terminar.
          </p>
        )}
        {step === 'uncertain' && (
          <p>No pudimos verificar el envío. Reintentá desde acá para consultar el mismo pedido.</p>
        )}
        {['uncertain', 'partial'].includes(step) && (
          <button className="dx-main" disabled={busy} onClick={submit}>
            {busy ? 'Verificando…' : 'Reintentar'}
          </button>
        )}
        {['received', 'existing'].includes(step) && (
          <a className="dx-link" href="/contacto">
            Abrir mi consulta <ArrowRight />
          </a>
        )}
        {step === 'example' && (
          <>
            {summary}
            <p>
              {data.name} · {previewContact}
            </p>
            <button
              className="dx-main"
              onClick={() => {
                setPhotos([]);
                setData(blank);
                setLastStory('');
                setPreviewContact('');
                go('start');
              }}
            >
              Probar otra vez
            </button>
          </>
        )}
      </div>
    </section>
  );
}

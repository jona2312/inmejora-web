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
import { services, interpret, campaign, lead, preparePhotos, delivery } from './flow';
import { Dictate, Sound, useReadQuestions } from './Voice';
import { locate, confirmPlace } from './localities';
import './diagnostico.css';

const icons = [PaintRoller, Grid2X2, House, LampDesk, Trees, Wrench, Hammer, Ellipsis];
const blank = {
  service: null,
  text: '',
  scope: '',
  room: '',
  measurements: '',
  locality: '',
  name: '',
  contact: '',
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
  const [knownCity, setKnownCity] = useState('');
  const [fast, setFast] = useState(false);
  const [previousText, setPreviousText] = useState('');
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
  const question = {
    start: 'Empecemos por entenderte',
    idea: talk ? '¿Qué te gustaría hacer en tu espacio?' : '¿Qué querés hacer?',
    scope: data.service?.question,
    place: hint ? '¿Es en ' + hint.city + '?' : '¿En qué localidad es el trabajo?',
    review: '¿Así lo querés pedir?',
    existing: 'Ya hay una consulta en esta sesión',
    partial: 'Recibimos tu pedido. Faltan fotos.',
    received: 'Recibimos tu pedido',
    example: 'Así lo vería el equipo',
    uncertain: 'Falta confirmar la recepción',
  }[step];
  const followUp = {
    Pintura: ['pintura', 'Podemos ayudarte a elegir las terminaciones y cotizar la pintura.'],
    'Pisos y revestimientos': ['pisos', 'Podemos evaluar qué piso te conviene y cotizar la colocación.'],
    Remodelación: ['reforma', 'Podemos ayudarte con la reforma, desde el diseño hasta la obra.'],
  }[data.service?.title];
  const spoken = {
    idea: knownCity ? 'plan' : question,
    place: hint
      ? hint.city === 'Berazategui'
        ? 'confirm-bera'
        : 'confirm-quilmes'
      : followUp?.[0] || question,
    review: 'Revisá el pedido y dejá tu nombre y un medio de contacto.',
  };
  useReadQuestions(spoken[step] || question, sound && steps.includes(step));
  useEffect(() => {
    if (step !== 'start') {
      title.current?.focus({ preventScroll: true });
      window.scrollTo(0, 0);
    }
  }, [step]);
  function go(next) {
    if (next === 'start') window.scrollTo(0, 0);
    setError('');
    if (next !== 'place') setHint(null);
    if (next === 'start') setKnownCity('');
    setStep(next);
  }
  function update(fields) {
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
          const place = locate(next, true);
          if (place?.uncertain) {
            setHint({ ...place, field: 'locality' });
            return;
          }
          if (place) {
            selectCity(place.city);
            return;
          }
        }
        update({ [key]: next });
        if (next.length > limit) {
          setError(
            'Guardé el texto para que lo revises. Acortalo en ' + (next.length - limit) + ' caracteres.',
          );
          return;
        }
        if (key === 'text') nextIdea(next, true);
      }}
    />
  );
  function choose(service) {
    if (service !== data.service) update({ service, scope: '' });
    go('scope');
  }
  function start(conversation) {
    setFast(conversation);
    setTalk(conversation);
    setSound(conversation);
    go('idea');
  }
  function selectCity(city) {
    if (fast) setKnownCity('');
    update({ locality: city });
    if (fast && !data.text.trim()) return askWork(city);
    if (fast) go('review');
    else setHint(null);
  }
  function askWork(city) {
    setKnownCity(city);
    setPreviousText('');
    update({ locality: city, text: '', service: null, scope: '' });
    go('idea');
  }
  function acceptCity() {
    if (hint.field === 'locality') return selectCity(hint.city);
    if (hint.only) return askWork(hint.city);
    const text = confirmPlace(data.text, hint);
    update({ locality: hint.city, text });
    setPreviousText(text);
    go('review');
  }
  function nextIdea(text = data.text, speech = false) {
    if (
      text.trim().length < 4 ||
      /^(hola|buenas|buen día|buenos días|presupuesto)[!.? ]*$/i.test(text.trim())
    )
      return setError('Contame un poco más o elegí una opción.');
    if (text.trim().length > 1750)
      return setError(
        'Acortá tu relato en ' + (text.trim().length - 1750) + ' caracteres antes de continuar.',
      );
    const found = locate(text, speech);
    if (found?.only && !found.uncertain) return askWork(found.city);
    const info = interpret(text);
    const changed = previousText !== text;
    if (changed) {
      if (info.locality || found?.uncertain) setKnownCity('');
      else if (knownCity) info.locality = knownCity;
      update({ ...info, text, scope: '' });
      setPreviousText(text);
    }
    setFast(true);
    if (found?.uncertain) {
      setHint({ ...found, field: 'text' });
      go('place');
    } else go((changed ? info.locality : data.locality) ? 'review' : 'place');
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
    let values;
    try {
      values = lead(data, source);
    } catch (e) {
      setError(e.message);
      return;
    }
    if (demo) {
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
  const sequence = fast
    ? ['idea', ...(step === 'place' || !interpret(data.text).locality ? ['place'] : []), 'review']
    : steps;
  const index = sequence.indexOf(step);
  const review = step === 'review';
  const summary = (
    <div className="dx-summary">
      <div>
        <strong>{data.service?.title}</strong>
        {review && (
          <button
            type="button"
            className="dx-link"
            onClick={() => {
              setFast(false);
              go('scope');
            }}
          >
            <Pencil /> Editar trabajo
          </button>
        )}
      </div>
      {data.text.trim() && <p>{data.text}</p>}
      {review && talk && data.text && (
        <button type="button" className="dx-link" onClick={() => go('idea')}>
          Corregir lo que dije
        </button>
      )}
      {data.scope.trim() && <p>{data.scope}</p>}
      <div>
        <strong>{[data.locality, data.room].filter(Boolean).join(' · ')}</strong>
        {review && (
          <button
            type="button"
            className="dx-link"
            onClick={() => {
              setFast(false);
              go('place');
            }}
          >
            <Pencil /> Lugar y fotos
          </button>
        )}
      </div>
      {data.measurements && <p>{data.measurements}</p>}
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
        {demo && step === 'start' && (
          <small className="dx-demo-note">
            Para usar el micrófono, abrí el archivo descargado en Chrome o Edge.
          </small>
        )}
        {index >= 0 && (
          <div className="dx-tools">
            <button
              type="button"
              disabled={busy}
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
              Desde pintar un ambiente hasta renovar tu casa entera, te ayudamos con el diseño, la cotización
              y la obra.
            </p>
            <button className="dx-choice primary" onClick={() => start(true)}>
              <MessageCircle />
              <span>
                Hablar con la asistente<small>Asistente virtual por voz o texto</small>
              </span>
              <ChevronRight />
            </button>
            <button className="dx-choice" onClick={() => start(false)}>
              <ListChecks />
              <span>
                Comenzar diagnóstico<small>Elegí opciones paso a paso</small>
              </span>
              <ChevronRight />
            </button>
            <small className="dx-note">
              <LockKeyhole />
              Sin registro. Vos decidís cuándo enviar.
            </small>
          </>
        )}
        <form
          onSubmit={(e) => {
            if (review) return submit(e);
            e.preventDefault();
            if (busy || listening || hint) return;
            if (step === 'idea' && talk) return nextIdea();
            if (step === 'scope') {
              if (!data.scope.trim() && !data.text.trim())
                return setError('Elegí una opción o contanos qué necesitás.');
              go('place');
            }
            if (step === 'place') {
              if (data.locality.trim().length < 2) return setError('Indicá la localidad del trabajo.');
              if (fast && !data.text) return askWork(data.locality.trim());
              go('review');
            }
          }}
        >
          <fieldset disabled={busy}>
            {step === 'idea' &&
              (talk ? (
                <>
                  {knownCity && <p>Ya tengo la zona, {knownCity}. ¿Qué te gustaría mejorar primero?</p>}
                  {!knownCity && (
                    <p>
                      Te acompañamos desde el diseño hasta la obra terminada. Con tu idea alcanza para
                      empezar.
                    </p>
                  )}
                  {dictate('text', 1750)}
                  <textarea
                    {...field('text')}
                    maxLength={1750}
                    rows={3}
                    aria-label="Tu idea"
                    placeholder="O escribí acá, por ejemplo, quiero renovar la cocina…"
                  />

                  <button className="dx-link" type="button" onClick={() => start(false)}>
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
                {data.text.trim() && <p className="dx-bubble">{data.text}</p>}
                <label>
                  Trabajo
                  <select
                    value={data.service.title}
                    onChange={(e) => choose(services.find((s) => s.title === e.target.value))}
                  >
                    {services.map((s) => (
                      <option key={s.title}>{s.title}</option>
                    ))}
                  </select>
                </label>
                <div className="dx-chips">
                  {data.service.options.map((option) => (
                    <button
                      key={option}
                      type="button"
                      className="dx-chip"
                      aria-pressed={data.scope === option}
                      disabled={listening}
                      onClick={() => update({ scope: option })}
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
                    <p>La localidad no se escuchó con claridad. Confirmala para seguir.</p>
                    <button className="dx-main" type="button" onClick={acceptCity}>
                      Sí, en {hint.city}
                      <Check />
                    </button>
                    <button
                      className="dx-link"
                      type="button"
                      onClick={() => {
                        if (hint.only && hint.field === 'text') {
                          update({ text: '' });
                          setPreviousText('');
                        }
                        setHint(null);
                      }}
                    >
                      Es en otra localidad
                    </button>
                  </>
                ) : (
                  <>
                    {fast && followUp && <p>{followUp[1]}</p>}
                    {fast && data.text && <p className="dx-bubble">{data.text}</p>}
                    <p>Con la localidad alcanza. No hace falta la dirección.</p>
                    <label>
                      Localidad
                      <input
                        maxLength={100}
                        autoComplete="address-level2"
                        placeholder="Ej. Quilmes"
                        {...field('locality')}
                      />
                    </label>
                    {talk && !data.locality && dictate('locality', 100)}
                    <div className="dx-chips">
                      {['Berazategui', 'Quilmes', 'Hudson', 'Bernal', 'City Bell'].map((city) => (
                        <button
                          type="button"
                          className="dx-chip"
                          key={city}
                          disabled={listening}
                          onClick={() => {
                            if (!data.text && fast) askWork(city);
                            else selectCity(city);
                          }}
                        >
                          {city}
                        </button>
                      ))}
                    </div>
                    <details open={!fast || undefined}>
                      <summary>Sumar fotos, ambiente o medidas</summary>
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
                  </>
                )}
              </>
            )}
            {review && (
              <>
                {summary}
                {data.service.title === 'Reforma estructural' && (
                  <small>La viabilidad requiere una evaluación profesional.</small>
                )}
                <label>
                  ¿Cómo te llamás?
                  <input
                    autoComplete="given-name"
                    maxLength={100}
                    placeholder="Tu nombre"
                    {...field('name')}
                  />
                </label>
                <label>
                  ¿Dónde te contactamos?
                  <input
                    maxLength={254}
                    autoCapitalize="none"
                    placeholder="Correo o WhatsApp con +54"
                    {...field('contact')}
                  />
                </label>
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
                      ? 'Revisar pedido'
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
              {data.name} · {data.contact}
            </p>
            <p>Simulación. No se envió ni guardó el pedido.</p>
            <button
              className="dx-main"
              onClick={() => {
                setPhotos([]);
                setData(blank);
                setPreviousText('');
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

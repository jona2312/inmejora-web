import React, { useEffect, useMemo, useState } from 'react';
import { heroSceneOrder } from '@/data/heroScenes';

// Duración de cada escena: entra el "antes", barrido de luz, queda el "después".
export const HERO_LOOP_SECONDS = 5;

const LOOP_CSS = `
@keyframes hero-in { from { opacity: 0; } to { opacity: 1; } }
@keyframes hero-after {
  0%, 28% { clip-path: inset(0 100% 0 0); }
  48%, 100% { clip-path: inset(0 0 0 0); }
}
@keyframes hero-line {
  0%, 28% { left: 0%; opacity: 0; }
  29% { left: 1%; opacity: 1; }
  47% { left: 99%; opacity: 1; }
  48%, 100% { left: 100%; opacity: 0; }
}
.hero-scene { animation: hero-in .5s ease-out both; }
.hero-after { animation: hero-after ${HERO_LOOP_SECONDS}s cubic-bezier(.65,0,.25,1) both; }
.hero-line { opacity: 0; animation: hero-line ${HERO_LOOP_SECONDS}s cubic-bezier(.65,0,.25,1) both; }
@media (prefers-reduced-motion: reduce) {
  .hero-scene, .hero-after { animation: none; }
  .hero-line { display: none; }
}
`;

const SceneImage = ({ base, alt, focus, priority, className = '', ...rest }) => (
  <picture>
    <source srcSet={`${base}.webp`} type="image/webp" />
    <img
      src={`${base}.jpg`}
      alt={alt}
      fetchPriority={priority ? 'high' : 'auto'}
      decoding="async"
      draggable={false}
      className={`absolute inset-0 w-full h-full object-cover select-none ${className}`}
      style={{ objectPosition: focus }}
      {...rest}
    />
  </picture>
);

// Fondo del héroe: pasa solo, en bucle, del ambiente sin reformar al terminado,
// y en cada vuelta muestra una escena distinta. No tiene controles: la
// comparación manual vive en otras secciones del sitio.
const HeroBeforeAfter = () => {
  const scenes = useMemo(() => heroSceneOrder(), []);
  const [turn, setTurn] = useState(0);
  const [isNarrow, setIsNarrow] = useState(false);

  useEffect(() => {
    const narrow = window.matchMedia('(max-width: 640px)');
    const onChange = () => setIsNarrow(narrow.matches);
    onChange();
    narrow.addEventListener('change', onChange);
    return () => narrow.removeEventListener('change', onChange);
  }, []);

  const count = scenes.length;
  const scene = count ? scenes[turn % count] : null;
  const previous = count && turn > 0 ? scenes[(turn - 1) % count] : null;
  const next = count > 1 ? scenes[(turn + 1) % count] : null;

  // Deja lista la escena siguiente para que el cambio no parpadee.
  useEffect(() => {
    if (!next) return;
    [next.before, next.after].forEach((base) => {
      const img = new Image();
      img.src = `${base}.webp`;
    });
  }, [next]);

  if (!scene) return <div className="absolute inset-0 bg-neutral-900" />;

  const focusOf = (s) => (isNarrow ? s.focusMobile : s.focusDesktop);

  return (
    <div className="absolute inset-0 w-full h-full overflow-hidden" data-hero-scene={scene.id} data-hero-turn={turn}>
      <style>{LOOP_CSS}</style>

      {/* El "después" de la escena anterior queda de fondo mientras entra la nueva */}
      {previous && (
        <SceneImage base={previous.after} alt="" focus={focusOf(previous)} className="brightness-105 saturate-[1.08]" aria-hidden="true" />
      )}

      <div key={turn} className="hero-scene absolute inset-0">
        <SceneImage base={scene.before} alt={scene.altBefore} focus={focusOf(scene)} priority={turn === 0} />
        <SceneImage
          base={scene.after}
          alt={scene.altAfter}
          focus={focusOf(scene)}
          className="hero-after brightness-105 saturate-[1.08]"
          onAnimationEnd={(e) => {
            if (e.animationName === 'hero-after') setTurn((t) => t + 1);
          }}
        />
        <div
          aria-hidden="true"
          className="hero-line absolute top-0 bottom-0 w-[3px] bg-[#FCD34D] shadow-[0_0_30px_10px_rgba(252,211,77,0.65)] z-10 pointer-events-none"
        />
      </div>

      {/* Capa liviana: solo oscurece detrás del texto y de la barra de navegación */}
      <div
        aria-hidden="true"
        className="absolute inset-0 z-10 pointer-events-none"
        style={{
          background:
            'radial-gradient(ellipse 60% 45% at 50% 50%, rgba(0,0,0,0.38) 0%, rgba(0,0,0,0.12) 70%, rgba(0,0,0,0) 100%), linear-gradient(180deg, rgba(0,0,0,0.32) 0%, rgba(0,0,0,0) 20%, rgba(0,0,0,0) 72%, rgba(0,0,0,0.38) 100%)',
        }}
      />

      <p
        data-hero-label
        className="absolute z-30 left-3 bottom-3 text-white/90 text-[11px] leading-tight bg-black/40 rounded px-2 py-0.5"
      >
        <span className="hidden sm:inline">Antes: estado original · Después: </span>
        <span className="sm:hidden">Después: </span>
        visualización generada con IA
      </p>
    </div>
  );
};

export default HeroBeforeAfter;

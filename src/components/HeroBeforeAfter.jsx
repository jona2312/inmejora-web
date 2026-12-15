import React, { useEffect, useMemo, useState } from 'react';
import { pickHeroScene } from '@/data/heroScenes';

// Duración de un ciclo completo: antes → barrido → después → vuelta al antes.
export const HERO_LOOP_SECONDS = 5;

const LOOP_CSS = `
@keyframes hero-after {
  0%, 24% { clip-path: inset(0 100% 0 0); opacity: 1; }
  44%, 92% { clip-path: inset(0 0 0 0); opacity: 1; }
  100% { clip-path: inset(0 0 0 0); opacity: 0; }
}
@keyframes hero-line {
  0%, 24% { left: 0%; opacity: 0; }
  25% { left: 1%; opacity: 1; }
  43% { left: 99%; opacity: 1; }
  44%, 100% { left: 100%; opacity: 0; }
}
.hero-after { animation: hero-after ${HERO_LOOP_SECONDS}s cubic-bezier(.65,0,.25,1) infinite; }
.hero-line { animation: hero-line ${HERO_LOOP_SECONDS}s cubic-bezier(.65,0,.25,1) infinite; }
@media (prefers-reduced-motion: reduce) {
  .hero-after { animation: none; }
  .hero-line { display: none; }
}
`;

const SceneImage = ({ base, alt, focus, priority, className = '' }) => (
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
    />
  </picture>
);

// Fondo del héroe: pasa solo, en bucle, del ambiente sin reformar al terminado.
// No tiene controles: la comparación manual vive en otras secciones del sitio.
const HeroBeforeAfter = () => {
  const scene = useMemo(() => pickHeroScene(), []);
  const [isNarrow, setIsNarrow] = useState(false);

  useEffect(() => {
    const narrow = window.matchMedia('(max-width: 640px)');
    const onChange = () => setIsNarrow(narrow.matches);
    onChange();
    narrow.addEventListener('change', onChange);
    return () => narrow.removeEventListener('change', onChange);
  }, []);

  if (!scene) return <div className="absolute inset-0 bg-neutral-900" />;

  const focus = isNarrow ? scene.focusMobile : scene.focusDesktop;

  return (
    <div className="absolute inset-0 w-full h-full overflow-hidden" data-hero-scene={scene.id}>
      <style>{LOOP_CSS}</style>
      <SceneImage base={scene.before} alt={scene.altBefore} focus={focus} priority />
      <SceneImage
        base={scene.after}
        alt={scene.altAfter}
        focus={focus}
        className="hero-after brightness-105 saturate-[1.08]"
      />
      <div
        aria-hidden="true"
        className="hero-line absolute top-0 bottom-0 w-[3px] bg-[#FCD34D] shadow-[0_0_30px_10px_rgba(252,211,77,0.65)] z-10 pointer-events-none"
      />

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

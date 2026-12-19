import React from 'react';
import { motion } from 'framer-motion';
import { ArrowDown, Camera } from 'lucide-react';
import HeroBeforeAfter from './HeroBeforeAfter';
import CTAButton from '@/components/CTAButton';
import { whatsappLinkProps } from '@/config/contact';

const HERO_WHATSAPP_MESSAGE = 'Hola INMEJORA, te mando una foto de mi espacio para cotizar la reforma.';

const Hero = () => {
  const fotoLink = whatsappLinkProps(HERO_WHATSAPP_MESSAGE, { origin: 'home', point: 'Hero foto' });

  const scrollToContent = () => {
    const nextSection = document.getElementById('hero-text');
    if (nextSection) {
      nextSection.scrollIntoView({ behavior: 'smooth' });
    } else {
      window.scrollTo({
        top: window.innerHeight,
        behavior: 'smooth'
      });
    }
  };

  return (
    <section id="inicio" className="relative h-screen w-full flex flex-col items-center justify-center overflow-hidden">
      <HeroBeforeAfter />

      <div className="relative z-20 container mx-auto px-4 pb-12 sm:pb-0 flex flex-col items-center justify-center h-full text-center">
        
        <motion.div
          initial={{ opacity: 1, scale: 1 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 1, ease: "easeOut" }}
          className="mb-6 md:mb-8"
        >
          <div className="flex items-baseline justify-center select-none mb-4">
            <span className="text-6xl md:text-8xl lg:text-9xl font-black text-white tracking-tighter shadow-black drop-shadow-2xl">
              IN
            </span>
            <span 
              className="text-6xl md:text-8xl lg:text-9xl font-black text-[#FCD34D] tracking-tighter ml-1 md:ml-2 drop-shadow-[0_0_25px_rgba(252,211,77,0.4)]"
            >
              MEJORA
            </span>
          </div>
          <h1 className="text-white text-lg md:text-2xl font-medium max-w-2xl mx-auto drop-shadow-lg leading-snug">
            Imaginá tu reforma antes de hacerla.
          </h1>
          <p className="text-white text-sm md:text-base font-medium max-w-xl mx-auto mt-3 drop-shadow-[0_2px_6px_rgba(0,0,0,0.95)]">
            Mandanos fotos de tu espacio y te respondemos en 24 a 72 h desde que tenemos los datos completos.
          </p>
        </motion.div>

        <motion.div
          initial={{ opacity: 1, y: 0 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, delay: 0.5 }}
          className="flex flex-col sm:flex-row items-center gap-4 mt-4 w-full sm:w-auto px-4 sm:px-0"
        >
          <a
            {...fotoLink}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-full bg-[hsl(var(--accent-cta))] px-6 py-4 text-base whitespace-nowrap sm:px-10 sm:text-lg md:px-12 md:py-5 md:text-xl font-bold text-white shadow-[0_0_15px_hsl(var(--accent-cta)/0.3)] transition-all duration-300 hover:bg-[hsl(24_100%_45%)]"
          >
            <Camera className="w-5 h-5" aria-hidden="true" />
            Mandá una foto de tu espacio
          </a>
          <CTAButton 
            text="Pedí un presupuesto" 
            href="/presupuesto" 
            variant="secondary" 
            size="lg" 
            className="w-full sm:w-auto text-white border-white/50 hover:bg-white/10 hover:border-white bg-black/30 backdrop-blur-sm" 
          />
        </motion.div>
      </div>

      <motion.div
        initial={{ opacity: 1 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 1.5, duration: 1 }}
        className="absolute bottom-10 left-1/2 transform -translate-x-1/2 z-20 cursor-pointer"
        onClick={scrollToContent}
      >
        <motion.div
          animate={{ y: [0, 10, 0] }}
          transition={{ duration: 2, repeat: Infinity, ease: "easeInOut" }}
        >
          <ArrowDown className="text-white/70 hover:text-[#FCD34D] w-8 h-8 md:w-10 md:h-10 transition-colors" />
        </motion.div>
      </motion.div>
    </section>
  );
};

export default Hero;
import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Cookie } from 'lucide-react';
import { Button } from '@/components/ui/button';

const CookieBanner = () => {
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    // Check if user has already made a choice
    const consent = localStorage.getItem('inmejora_cookie_consent');
    if (!consent) {
      // Show banner after a short delay for better UX
      const timer = setTimeout(() => {
        setIsVisible(true);
      }, 1000);
      return () => clearTimeout(timer);
    }
  }, []);

  const handleAcceptAll = () => {
    localStorage.setItem('inmejora_cookie_consent', 'all');
    setIsVisible(false);
  };

  const handleEssentialOnly = () => {
    localStorage.setItem('inmejora_cookie_consent', 'essential');
    setIsVisible(false);
  };

  return (
    <AnimatePresence>
      {isVisible && (
        <motion.div
          initial={{ y: 100, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: 100, opacity: 0 }}
          transition={{ duration: 0.4, ease: 'easeOut' }}
          className="fixed bottom-0 left-0 right-0 z-[9999] bg-[#1a1a1a] border-t border-[#333] shadow-2xl"
        >
          <div className="container mx-auto px-4 py-2.5 md:py-4" data-cookie-banner>
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-2 md:gap-6">
              <div className="flex items-start gap-3 flex-1">
                <div className="hidden md:flex flex-shrink-0 w-10 h-10 rounded-full bg-[#d4af37]/20 items-center justify-center">
                  <Cookie className="w-5 h-5 text-[#d4af37]" />
                </div>
                <p className="text-gray-300 text-xs md:text-sm leading-snug">
                  <span className="text-white font-semibold">Uso de cookies.</span>{' '}
                  Las usamos para mejorar tu experiencia
                  <span className="hidden sm:inline">, conforme a la Ley 25.326 de Protección de Datos Personales</span>.{' '}
                  <span className="hidden sm:inline">Podés aceptar todas o solo las esenciales.{' '}</span>
                  <a href="/politica-de-privacidad" className="text-[#d4af37] hover:underline font-medium">
                    Política de Privacidad
                  </a>
                  {' · '}
                  <a href="/terminos-y-condiciones" className="text-[#d4af37] hover:underline font-medium">
                    Términos y Condiciones
                  </a>
                </p>
              </div>

              <div className="flex flex-row gap-2 w-full md:w-auto md:flex-shrink-0">
                <Button
                  onClick={handleEssentialOnly}
                  variant="outline"
                  className="flex-1 md:flex-none bg-transparent border-2 border-[#d4af37] text-[#d4af37] hover:bg-[#d4af37]/10 font-semibold text-sm px-4 h-11 rounded-xl transition-all duration-300"
                >
                  Solo esenciales
                </Button>
                <Button
                  onClick={handleAcceptAll}
                  className="flex-1 md:flex-none bg-[#d4af37] text-black hover:bg-[#b5952f] font-bold text-sm px-4 h-11 rounded-xl transition-all duration-300"
                >
                  Aceptar todo
                </Button>
              </div>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export default CookieBanner;
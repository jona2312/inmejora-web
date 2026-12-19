import React, { useState } from 'react';
import { Helmet } from 'react-helmet';
import { motion, AnimatePresence } from 'framer-motion';
import { ChevronDown, MessageCircle } from 'lucide-react';
import { whatsappLinkProps } from '@/config/contact';
import ScrollAnimationWrapper from '@/components/ScrollAnimationWrapper';

// Solo afirmaciones que INMEJORA puede sostener hoy. El plazo es de respuesta, no de entrega.
const faqs = [
  {
    id: 1,
    question: "¿Cómo empiezo?",
    answer: "Mandanos por WhatsApp fotos de tu espacio, medidas aproximadas si las tenés y qué te gustaría cambiar. Si preferís, también podés pedir el presupuesto desde la web."
  },
  {
    id: 2,
    question: "¿Cuánto tardan en responder?",
    answer: "Te respondemos en 24 a 72 h desde que tenemos los datos completos: fotos, medidas aproximadas y qué querés cambiar. Es el plazo de respuesta, no el de entrega de imágenes ni del presupuesto final."
  },
  {
    id: 3,
    question: "¿Las imágenes con IA son el diseño final?",
    answer: "No. Son visualizaciones para que imagines el resultado y puedas decidir. El diseño y los materiales se ajustan con vos antes de empezar la obra."
  },
  {
    id: 4,
    question: "¿Cómo se arma el presupuesto?",
    answer: "Es a medida: depende de la superficie, los materiales, el estado del espacio y el alcance del trabajo. Si querés avanzar, coordinamos una visita para ver el espacio y preparar el presupuesto final."
  },
  {
    id: 5,
    question: "¿En qué zona trabajan?",
    answer: "En Zona Sur del Gran Buenos Aires. Si estás en otra zona, escribinos y te decimos si podemos llegar."
  }
];

const FAQItem = ({ faq, isOpen, onClick }) => {

  return (
    <div className="border border-gray-800 bg-[#141414] rounded-xl overflow-hidden mb-4 hover:border-gray-700 transition-colors duration-300">
      <button
        className="w-full px-6 py-5 text-left flex justify-between items-center focus:outline-none group"
        onClick={onClick}
      >
        <span className={`font-semibold text-lg transition-colors duration-300 ${isOpen ? 'text-[hsl(var(--accent-cta))]' : 'text-gray-200 group-hover:text-white'}`}>
          {faq.question}
        </span>
        <motion.div
          animate={{ rotate: isOpen ? 180 : 0 }}
          transition={{ duration: 0.3, ease: "easeInOut" }}
          className={`flex-shrink-0 ml-4 p-1 rounded-full ${isOpen ? 'bg-[hsl(var(--accent-cta))]/20 text-[hsl(var(--accent-cta))]' : 'bg-gray-800 text-gray-400 group-hover:bg-gray-700'}`}
        >
          <ChevronDown className="w-5 h-5" />
        </motion.div>
      </button>
      <AnimatePresence initial={false}>
        {isOpen && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.3, ease: "easeInOut" }}
          >
            <div className="px-6 pb-6 pt-2 text-gray-400 leading-relaxed border-t border-gray-800/50 mx-6">
              {faq.answer}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

const FAQSection = () => {
  const [openIndex, setOpenIndex] = useState(0);

  const faqSchema = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    "mainEntity": faqs.map((faq) => ({
      "@type": "Question",
      "name": faq.question,
      "acceptedAnswer": { "@type": "Answer", "text": faq.answer }
    }))
  };

  const handleToggle = (index) => {
    setOpenIndex(openIndex === index ? -1 : index);
  };

  return (
    <section className="py-20 md:py-32 bg-[#0a0a0a] relative" id="faq">
      <Helmet>
        <script type="application/ld+json">{JSON.stringify(faqSchema)}</script>
      </Helmet>
      <div className="absolute top-0 left-0 w-full h-px bg-gradient-to-r from-transparent via-gray-800 to-transparent"></div>
      
      <div className="container mx-auto px-4 md:px-6">
        <div className="max-w-4xl mx-auto">
          <ScrollAnimationWrapper>
            <div className="text-center mb-16">
              <span className="text-[hsl(var(--accent-cta))] text-sm font-bold uppercase tracking-wider mb-3 block">
                Preguntas Frecuentes
              </span>
              <h2 className="text-3xl md:text-5xl font-black text-white mb-6 tracking-tight">
                Resolvemos tus <span className="text-transparent bg-clip-text bg-gradient-to-r from-[hsl(var(--accent-cta))] to-[#d4af37]">dudas</span>
              </h2>
              <p className="text-gray-400 text-lg">
                Lo que más nos preguntan antes de empezar una reforma.
              </p>
            </div>
          </ScrollAnimationWrapper>

          <ScrollAnimationWrapper delay={0.2}>
            <div className="space-y-2">
              {faqs.map((faq, index) => (
                <FAQItem
                  key={faq.id}
                  faq={faq}
                  isOpen={openIndex === index}
                  onClick={() => handleToggle(index)}
                />
              ))}
            </div>
          </ScrollAnimationWrapper>

          <ScrollAnimationWrapper delay={0.4}>
            <div className="mt-16 text-center bg-[#141414] p-8 md:p-12 rounded-2xl border border-gray-800/60 shadow-xl">
              <MessageCircle className="w-12 h-12 text-[hsl(var(--accent-cta))] mx-auto mb-4" />
              <h3 className="text-2xl font-bold text-white mb-2">¿Te quedó alguna duda?</h3>
              <p className="text-gray-400 mb-8 max-w-lg mx-auto">
                Escribinos por WhatsApp con fotos de tu espacio y lo vemos juntos.
              </p>
              <a
                {...whatsappLinkProps('Hola INMEJORA, tengo una consulta sobre mi reforma.', { origin: 'home', point: 'FAQ' })}
                className="inline-flex items-center justify-center gap-2 rounded-full bg-[hsl(var(--accent-cta))] px-10 py-4 text-lg font-bold text-white transition-all duration-300 hover:bg-[hsl(24_100%_45%)]"
              >
                Escribinos por WhatsApp
              </a>
            </div>
          </ScrollAnimationWrapper>
        </div>
      </div>
    </section>
  );
};

export default FAQSection;
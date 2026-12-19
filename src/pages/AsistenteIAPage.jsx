import React from 'react';
import { Link } from 'react-router-dom';
import { Camera, MessageSquareText, ClipboardList, ArrowRight } from 'lucide-react';
import SEOHead from '@/components/SEOHead';
import Header from '@/components/Header';
import Footer from '@/components/Footer';

const uses = [
  {
    icon: MessageSquareText,
    title: 'Ordenar tu idea',
    desc: 'Te ayuda a poner en palabras qué querés cambiar, en qué ambiente y con qué prioridad.',
  },
  {
    icon: Camera,
    title: 'Preparar las fotos',
    desc: 'Te indica qué fotos y medidas conviene tener a mano para que podamos evaluar tu espacio.',
  },
  {
    icon: ClipboardList,
    title: 'Dejar todo listo para el equipo',
    desc: 'Arma un resumen de tu pedido para que una persona de INMEJORA lo revise y te responda.',
  },
];

export default function AsistenteIAPage() {
  return (
    <div className="min-h-screen bg-[#0a0a0a] flex flex-col">
      <SEOHead
        title="Asistente de INMEJORA (en prueba) | Ordená tu reforma"
        description="El asistente de INMEJORA te ayuda a ordenar tu idea de reforma y a preparar fotos y medidas. Está en prueba: todavía no está abierto al público."
        ogUrl="https://inmejora.com/asistente-ia"
      />
      <Header />

      <main className="flex-grow pt-32 pb-20 px-4">
        <div className="max-w-4xl mx-auto">
          <div className="text-center mb-12">
            <span data-assistant-status className="inline-block bg-[#d4af37]/15 text-[#d4af37] border border-[#d4af37]/30 px-4 py-1.5 rounded-full text-xs font-bold uppercase tracking-wider mb-6">
              En prueba
            </span>
            <h1 className="text-3xl md:text-5xl font-black text-white mb-5 leading-tight">
              Asistente de <span className="text-[#d4af37]">INMEJORA</span>
            </h1>
            <p className="text-gray-300 text-lg md:text-xl max-w-2xl mx-auto leading-relaxed">
              Una ayuda para ordenar tu reforma antes de hablar con nosotros.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-12">
            {uses.map((u) => (
              <div key={u.title} className="bg-[#141414] border border-white/10 rounded-2xl p-6">
                <div className="w-11 h-11 rounded-lg bg-[#d4af37]/10 flex items-center justify-center mb-4">
                  <u.icon className="w-5 h-5 text-[#d4af37]" />
                </div>
                <h2 className="text-white font-semibold text-lg mb-2">{u.title}</h2>
                <p className="text-gray-400 text-sm leading-relaxed">{u.desc}</p>
              </div>
            ))}
          </div>

          <div className="bg-[#141414] border border-[#d4af37]/20 rounded-2xl p-6 md:p-8 mb-10">
            <h2 className="text-white font-bold text-xl mb-3">Todavía no está abierto al público</h2>
            <p className="text-gray-400 leading-relaxed">
              Lo estamos probando puertas adentro. No reemplaza al equipo: los presupuestos los
              arma y los confirma una persona después de revisar tu espacio. Mientras tanto podés
              dejarnos tu consulta y te respondemos nosotros.
            </p>
            <Link
              to="/contacto"
              className="inline-flex items-center gap-2 mt-6 bg-[#d4af37] text-black font-bold px-6 py-3 rounded-xl hover:bg-[#c8a227] transition-colors"
            >
              Dejar mi consulta
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          <p className="text-center text-gray-400">
            ¿Buscabas el cotizador?{' '}
            <Link to="/cotizador" data-link-cotizador className="text-[#d4af37] font-semibold underline underline-offset-4 hover:text-[#fbbf24]">
              Ir al cotizador
            </Link>
          </p>
        </div>
      </main>

      <Footer />
    </div>
  );
}

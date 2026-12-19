import React from 'react';
import { Helmet } from 'react-helmet';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import PricingPlans from '@/components/pricing/PricingPlans';
import ComparisonTable from '@/components/pricing/ComparisonTable';
import TrustSection from '@/components/pricing/TrustSection';
import { PLANS_PUBLISHED } from '@/config/publicStatus';

const TITLE = PLANS_PUBLISHED ? 'Planes | INMEJORA' : 'Planes en actualización | INMEJORA';
const DESCRIPTION = PLANS_PUBLISHED
  ? 'Planes de INMEJORA para visualizar y cotizar tu reforma.'
  : 'Estamos actualizando los planes de INMEJORA. Mientras tanto podés pedir tu presupuesto de reforma o dejarnos tu consulta.';

const PlansUpdating = () => (
  <section data-plans-updating className="container mx-auto px-4 max-w-3xl text-center relative z-10 py-10 md:py-16">
    <span className="inline-block bg-[#d4af37]/15 text-[#d4af37] border border-[#d4af37]/30 px-4 py-1.5 rounded-full text-xs font-bold uppercase tracking-wider mb-6">
      En actualización
    </span>
    <h1 className="text-3xl md:text-5xl font-black text-white mb-5 leading-tight">
      Planes en <span className="text-[#d4af37]">actualización</span>
    </h1>
    <p className="text-gray-300 text-lg leading-relaxed mb-4">
      Estamos redefiniendo los planes y sus condiciones. Los vamos a publicar acá cuando estén confirmados.
    </p>
    <p className="text-gray-400 leading-relaxed mb-10">
      Mientras tanto, lo que necesitás para tu reforma sigue disponible: contanos qué querés hacer y armamos el presupuesto a tu medida.
    </p>
    <div className="flex flex-col sm:flex-row gap-4 justify-center">
      <Link to="/presupuesto" className="inline-flex items-center justify-center gap-2 bg-[#d4af37] text-black font-bold px-7 py-3.5 rounded-xl hover:bg-[#c8a227] transition-colors">
        Pedir presupuesto
        <ArrowRight className="w-4 h-4" />
      </Link>
      <Link to="/contacto" className="inline-flex items-center justify-center border-2 border-white/20 text-white font-semibold px-7 py-3.5 rounded-xl hover:bg-white/10 transition-colors">
        Dejar una consulta
      </Link>
    </div>
  </section>
);

const PricingPage = () => {
  return (
    <div className="min-h-screen bg-[#0a0a0a] flex flex-col">
      <Helmet>
        <title>{TITLE}</title>
        <meta name="description" content={DESCRIPTION} />
        <meta property="og:title" content={TITLE} />
        <meta property="og:description" content={DESCRIPTION} />
        <meta property="og:url" content="https://inmejora.com/precios" />
        <link rel="canonical" href="https://inmejora.com/precios" />
      </Helmet>

      <Header />

      <main className="flex-grow pt-24 pb-12 relative overflow-hidden">
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[800px] h-[500px] bg-[#d4af37]/10 rounded-full blur-[120px] pointer-events-none opacity-50" />

        {PLANS_PUBLISHED ? (
          <>
            <PricingPlans />
            <ComparisonTable />
            <TrustSection />
            <div className="container mx-auto px-4 text-center mt-8">
              <p className="text-sm text-gray-500 max-w-2xl mx-auto">
                Pagos procesados de forma segura por Mercado Pago. Podés pagar con tarjeta de crédito, débito, transferencia o saldo en cuenta.
              </p>
            </div>
          </>
        ) : (
          <PlansUpdating />
        )}
      </main>

      <Footer />
    </div>
  );
};

export default PricingPage;

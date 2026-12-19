import React, { Suspense, lazy } from 'react';
import { Helmet } from 'react-helmet';
import { ArrowRight } from 'lucide-react';
import Header from '@/components/Header.jsx';
import Footer from '@/components/Footer.jsx';
import Spinner from '@/components/Spinner.jsx';
import RegistrationSection from '@/components/RegistrationSection.jsx';
import CTAButton from '@/components/CTAButton.jsx';
import ScrollAnimationWrapper from '@/components/ScrollAnimationWrapper.jsx';

// Lazy loaded components
const Hero = lazy(() => import('@/components/Hero.jsx'));
// HeroTextSection (bloque B2B de proveedores) sale de la home: la comunicación a proveedores queda solo en ProveedoresCTA, al pie.
const Soluciones = lazy(() => import('@/components/Soluciones.jsx'));
const ProyectosDestacados = lazy(() => import('@/components/ProyectosDestacados.jsx'));
const TransformacionesReales = lazy(() => import('@/components/TransformacionesReales.jsx'));
const Visualizacion = lazy(() => import('@/components/Visualizacion.jsx'));
const AsistenteIA = lazy(() => import('@/components/AsistenteIA.jsx'));
// const UrgencyCTA = lazy(() => import('@/components/UrgencyCTA.jsx')); // oculto temporalmente de la home
// const Aliados = lazy(() => import('@/components/Aliados.jsx')); // oculto: autorización de marcas pendiente
const ProveedoresCTA = lazy(() => import('@/components/ProveedoresCTA.jsx'));
const WhyInmejora = lazy(() => import('@/components/WhyInmejora.jsx'));
const ProcesoIntegral = lazy(() => import('@/components/ProcesoIntegral.jsx'));
// const TestimonialsSection = lazy(() => import('@/components/TestimonialsSection.jsx')); // oculto: testimonios sin verificación
const FAQSection = lazy(() => import('@/components/FAQSection.jsx'));

const LandingPage = () => {
  return (
    <div className="bg-background text-foreground relative overflow-x-hidden">
      <Helmet>
        <title>INMEJORA | Renders con IA y Reformas del Hogar en Zona Sur Buenos Aires</title>
        <meta name="description" content="Imaginá tu reforma antes de hacerla. Mandanos fotos de tu espacio y te respondemos en 24 a 72 h desde que tenemos los datos completos. Reformas de cocinas, baños y livings en Zona Sur GBA." />
        <meta property="og:title" content="INMEJORA | Renders con IA y Reformas del Hogar en Zona Sur Buenos Aires" />
        <meta property="og:description" content="Imaginá tu reforma antes de hacerla. Mandanos fotos de tu espacio y te respondemos en 24 a 72 h desde que tenemos los datos completos. Reformas de cocinas, baños y livings en Zona Sur GBA." />
        <meta property="og:url" content="https://inmejora.com" />
        <link rel="canonical" href="https://inmejora.com" />
      </Helmet>

      <Header />
      <main className="pt-0 overflow-x-hidden w-full max-w-full">
        <Suspense fallback={<div className="w-full h-screen flex items-center justify-center"><Spinner /></div>}>
            {/* Fullscreen Hero with Video */}
            <Hero />
            
            {/* Un solo botón flotante de WhatsApp: el global de App.jsx (WhatsAppButton). */}

            <div id="hero-text" />

            <div id="proyectos">
                <ProyectosDestacados />
                <TransformacionesReales />
            </div>

            {/* Soluciones Section (Servicios Grid) - Placed after Transformaciones Reales */}
            <div id="soluciones">
                <Soluciones />
                <div className="flex justify-center pb-20 bg-[#0a0a0a]">
                  <ScrollAnimationWrapper>
                     <CTAButton 
                        text="Solicitar Presupuesto" 
                        href="/presupuesto" 
                        icon={ArrowRight}
                        size="lg"
                     />
                  </ScrollAnimationWrapper>
                </div>
            </div>
            
            {/* TestimonialsSection oculta temporalmente (testimonios no verificables) */}
            {/* <TestimonialsSection /> */}
            <ProcesoIntegral />
            
            <Visualizacion />
            
            <div id="asistente-ia">
                <AsistenteIA />
            </div>
            
            {/* UrgencyCTA (proveedores) oculto temporalmente: comunicación B2B consolidada en ProveedoresCTA */}
            {/* <UrgencyCTA /> */}
            
            <RegistrationSection />
            {/* <Aliados /> */}{/* oculto: autorización de marcas pendiente */}
            <ProveedoresCTA />
            <WhyInmejora />
            
            {/* New FAQSection replaces old FAQ */}
            <FAQSection />
        </Suspense>
      </main>
      <Footer />

    </div>
  );
};

export default LandingPage;

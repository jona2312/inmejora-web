import React, { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import SalesSEO from '@/components/sales/SalesSEO';
import { SalesHeader, SalesFooter } from '@/components/sales/SalesLayout';
import { SalesHero, ServicesSection, HowItWorks, WorksSection, ZonesSection, FaqSection, FinalCTA } from '@/components/sales/sections';

import { localCoreEnabled } from '@/lib/projectCoreClient';

const Diagnostico = React.lazy(() => import('@/components/diagnostico/Diagnostico'));

const LandingPage = () => {
  const { hash } = useLocation();
  useEffect(() => {
    if (!hash) return;
    document.getElementById(hash.slice(1))?.scrollIntoView({ block: 'start' });
  }, [hash]);

  return (
    <div className="relative overflow-x-hidden bg-background text-foreground">
      <SalesSEO
        path="/"
        schema
        title="Reformas y terminaciones en Hudson, Berazategui y Quilmes | INMEJORA"
        description="Remodelaciones, pintura, impermeabilización, pisos y ampliaciones en zona sur del GBA. Contanos tu proyecto y solicitá una revisión inicial humana en un plazo objetivo de 24 a 72 horas corridas desde que el responsable humano confirme que tenemos la información necesaria."
      />
      <SalesHeader />
      <main id="main-content">
        {localCoreEnabled() ? (
          <React.Suspense fallback={<p className="pt-28">Cargando diagnóstico…</p>}>
            <Diagnostico />
          </React.Suspense>
        ) : <SalesHero />}
        <ServicesSection />
        <HowItWorks />
        <WorksSection />
        <ZonesSection />
        <FaqSection />
        <FinalCTA />
      </main>
      <SalesFooter />
    </div>
  );
};

export default LandingPage;

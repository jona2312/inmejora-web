import { buildWhatsappUrl } from '@/config/contact';

export const handleMiProyecto = () => {
  const url = buildWhatsappUrl('Hola! Me interesa el plan Mi Proyecto de INMEJORA.');
  window.open(url, '_blank');
};

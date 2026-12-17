import { whatsappUrl, trackWhatsappClick } from '@/config/contact';

export const handleMiProyecto = () => {
  const meta = { origin: 'planes', point: 'Plan Mi Proyecto' };
  trackWhatsappClick(meta);
  const url = whatsappUrl('Hola! Me interesa el plan Mi Proyecto de INMEJORA.', meta);
  window.open(url, '_blank');
};

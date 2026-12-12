import { whatsappUrl } from '@/lib/whatsapp';

export const handleMiProyecto = () => {
  window.open(whatsappUrl('Hola! Me interesa el plan Mi Proyecto de INMEJORA.', 'Plan Mi Proyecto'), '_blank');
};

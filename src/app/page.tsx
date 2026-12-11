'use client';

import { ColocarFlota } from '@/components/ColocarFlota';
import { Combate } from '@/components/Combate';
import { Menu } from '@/components/Menu';
import { Online } from '@/components/online/Online';
import { usePartida } from '@/lib/estado/usePartida';

/**
 * El flujo (menú → despliegue → combate) vive en el estado, no en la ruta: la
 * partida está en memoria, así que una URL propia por fase solo serviría para
 * perderla al recargar.
 */
export default function Pagina() {
  const pantalla = usePartida((estado) => estado.pantalla);

  if (pantalla === 'despliegue') return <ColocarFlota />;
  if (pantalla === 'combate') return <Combate />;
  if (pantalla === 'online') return <Online />;
  return <Menu />;
}

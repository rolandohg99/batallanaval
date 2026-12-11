/**
 * Cliente HTTP de la API.
 *
 * El front y la API viven en orígenes distintos, así que la dirección base es
 * configurable. `NEXT_PUBLIC_` es obligatorio para que Next la inyecte en el
 * bundle del navegador.
 */
export const URL_API = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000';

export class ErrorApi extends Error {
  constructor(
    readonly estado: number,
    mensaje: string,
  ) {
    super(mensaje);
    this.name = 'ErrorApi';
  }
}

interface Opciones {
  metodo?: 'GET' | 'POST';
  cuerpo?: unknown;
  token?: string | null;
}

export async function llamarApi<T>(ruta: string, opciones: Opciones = {}): Promise<T> {
  const respuesta = await fetch(`${URL_API}/api${ruta}`, {
    method: opciones.metodo ?? 'GET',
    headers: {
      ...(opciones.cuerpo ? { 'Content-Type': 'application/json' } : {}),
      ...(opciones.token ? { Authorization: `Bearer ${opciones.token}` } : {}),
    },
    body: opciones.cuerpo ? JSON.stringify(opciones.cuerpo) : undefined,
  });

  if (!respuesta.ok) {
    // Nest devuelve { message } o { message: [] } según valide el DTO o el servicio.
    const detalle = await respuesta.json().catch(() => null);
    const mensaje = Array.isArray(detalle?.message)
      ? detalle.message.join('. ')
      : (detalle?.message ?? 'No se pudo completar la operación');
    throw new ErrorApi(respuesta.status, mensaje);
  }

  return respuesta.status === 204 ? (null as T) : ((await respuesta.json()) as T);
}

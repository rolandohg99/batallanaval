/**
 * Efectos de sonido sintetizados con Web Audio.
 *
 * No se descarga ni un solo archivo: todo se genera en el momento con
 * osciladores y ruido. El contexto se crea de forma perezosa en el primer
 * sonido, porque los navegadores exigen un gesto del usuario para arrancarlo.
 */
export type Efecto =
  | 'clic'
  | 'colocar'
  | 'agua'
  | 'tocado'
  | 'hundido'
  | 'victoria'
  | 'derrota';

let contexto: AudioContext | null = null;
let activo = true;

function ctx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!contexto) {
    const Constructor =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!Constructor) return null;
    contexto = new Constructor();
  }
  if (contexto.state === 'suspended') void contexto.resume();
  return contexto;
}

export function activarSonido(valor: boolean): void {
  activo = valor;
}

export function sonidoActivo(): boolean {
  return activo;
}

/** Ráfaga de ruido blanco con envolvente y filtro: la base de salpicaduras y explosiones. */
function ruido(
  audio: AudioContext,
  duracion: number,
  volumen: number,
  filtro: { tipo: BiquadFilterType; desde: number; hasta: number },
): void {
  const muestras = Math.floor(audio.sampleRate * duracion);
  const buffer = audio.createBuffer(1, muestras, audio.sampleRate);
  const datos = buffer.getChannelData(0);
  for (let i = 0; i < muestras; i++) {
    datos[i] = Math.random() * 2 - 1;
  }

  const fuente = audio.createBufferSource();
  fuente.buffer = buffer;

  const paso = audio.createBiquadFilter();
  paso.type = filtro.tipo;
  paso.frequency.setValueAtTime(filtro.desde, audio.currentTime);
  paso.frequency.exponentialRampToValueAtTime(filtro.hasta, audio.currentTime + duracion);

  const ganancia = audio.createGain();
  ganancia.gain.setValueAtTime(volumen, audio.currentTime);
  ganancia.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + duracion);

  fuente.connect(paso).connect(ganancia).connect(audio.destination);
  fuente.start();
  fuente.stop(audio.currentTime + duracion);
}

/** Tono con envolvente suave. `hasta` permite barridos ascendentes o descendentes. */
function tono(
  audio: AudioContext,
  opciones: {
    desde: number;
    hasta?: number;
    duracion: number;
    volumen: number;
    forma?: OscillatorType;
    retraso?: number;
  },
): void {
  const inicio = audio.currentTime + (opciones.retraso ?? 0);
  const oscilador = audio.createOscillator();
  oscilador.type = opciones.forma ?? 'sine';
  oscilador.frequency.setValueAtTime(opciones.desde, inicio);
  if (opciones.hasta) {
    oscilador.frequency.exponentialRampToValueAtTime(
      opciones.hasta,
      inicio + opciones.duracion,
    );
  }

  const ganancia = audio.createGain();
  ganancia.gain.setValueAtTime(0.0001, inicio);
  ganancia.gain.exponentialRampToValueAtTime(opciones.volumen, inicio + 0.015);
  ganancia.gain.exponentialRampToValueAtTime(0.0001, inicio + opciones.duracion);

  oscilador.connect(ganancia).connect(audio.destination);
  oscilador.start(inicio);
  oscilador.stop(inicio + opciones.duracion + 0.02);
}

export function reproducir(efecto: Efecto): void {
  if (!activo) return;
  const audio = ctx();
  if (!audio) return;

  switch (efecto) {
    case 'clic':
      tono(audio, { desde: 620, duracion: 0.06, volumen: 0.06, forma: 'triangle' });
      break;

    case 'colocar':
      tono(audio, { desde: 220, hasta: 340, duracion: 0.1, volumen: 0.08, forma: 'square' });
      break;

    case 'agua':
      // Salpicadura: ruido que se apaga hacia los agudos.
      ruido(audio, 0.32, 0.16, { tipo: 'bandpass', desde: 1400, hasta: 300 });
      tono(audio, { desde: 300, hasta: 140, duracion: 0.22, volumen: 0.05 });
      break;

    case 'tocado':
      // Impacto: golpe grave más metralla.
      ruido(audio, 0.3, 0.3, { tipo: 'lowpass', desde: 2400, hasta: 260 });
      tono(audio, { desde: 180, hasta: 55, duracion: 0.28, volumen: 0.22, forma: 'sawtooth' });
      break;

    case 'hundido':
      ruido(audio, 0.7, 0.34, { tipo: 'lowpass', desde: 1800, hasta: 90 });
      tono(audio, { desde: 150, hasta: 38, duracion: 0.65, volumen: 0.24, forma: 'sawtooth' });
      tono(audio, { desde: 90, hasta: 30, duracion: 0.8, volumen: 0.16, retraso: 0.12 });
      break;

    case 'victoria':
      // Corneta: acorde mayor ascendente.
      [523.25, 659.25, 783.99, 1046.5].forEach((nota, i) => {
        tono(audio, {
          desde: nota,
          duracion: 0.28,
          volumen: 0.14,
          forma: 'triangle',
          retraso: i * 0.12,
        });
      });
      break;

    case 'derrota':
      [392, 349.23, 293.66, 220].forEach((nota, i) => {
        tono(audio, {
          desde: nota,
          duracion: 0.4,
          volumen: 0.13,
          forma: 'triangle',
          retraso: i * 0.16,
        });
      });
      break;
  }
}

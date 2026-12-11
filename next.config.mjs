import path from 'node:path';

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Empaqueta el servidor y solo las dependencias que usa: la imagen de Docker
  // pasa de arrastrar node_modules entero a unas decenas de megas.
  output: 'standalone',
  // `naval-core` vive fuera de esta carpeta y entra por enlace simbólico. Sin
  // fijar la raíz, Next la deduce y la salida standalone cambia de sitio según
  // dónde se compile. Fijarla la hace idéntica en local y en Docker.
  outputFileTracingRoot: path.join(import.meta.dirname, '..'),
};

export default nextConfig;

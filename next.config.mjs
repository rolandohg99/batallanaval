/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Empaqueta el servidor y solo las dependencias que usa: la imagen de Docker
  // pasa de arrastrar node_modules entero a unas decenas de megas.
  output: 'standalone',
};

export default nextConfig;

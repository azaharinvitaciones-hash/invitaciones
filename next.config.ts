import type { NextConfig } from "next";

// Fotos subidas al bucket público `wedding-media` de Supabase Storage (ver src/invitation/media.ts).
// Sin este patrón, next/image rechaza las URLs remotas y las imágenes no cargan.
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const remotePatterns: URL[] = [];
try {
  if (supabaseUrl) remotePatterns.push(new URL("/storage/v1/object/public/**", supabaseUrl));
} catch {
  // URL inválida: se trabaja con la base local y /api/media-local.
}

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  images: { remotePatterns },
  // PGlite (base local de desarrollo) carga WebAssembly desde node_modules: no se empaqueta.
  serverExternalPackages: ["@electric-sql/pglite", "@react-pdf/renderer"],
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;

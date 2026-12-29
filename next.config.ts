/** @type {import('next').NextConfig} */
const nextConfig = {
  // output: 'export', // Commenté pour permettre les pages dynamiques
  // distDir: 'out',
  trailingSlash: true,
  images: { unoptimized: true },
  typescript: { ignoreBuildErrors: true },
  async redirects() {
    return [
      {
        source: '/candidatures',
        destination: '/candidature',
        permanent: true,
      },
      {
        source: '/candidatures/:path*',
        destination: '/candidature/:path*',
        permanent: true,
      },
      {
        source: '/candidature/ecran',
        destination: '/ecran-candidatures.html',
        permanent: false,
      },
      {
        source: '/candidature/ecran/',
        destination: '/ecran-candidatures.html',
        permanent: false,
      },
      {
        source: '/inscription-ateliers/ecran',
        destination: '/ecran-inscription-ateliers.html',
        permanent: false,
      },
      {
        source: '/inscription-ateliers/ecran/',
        destination: '/ecran-inscription-ateliers.html',
        permanent: false,
      },
      {
        source: '/assistance-stagiaires/demande/ecran',
        destination: '/ecran-assistance-stagiaires.html',
        permanent: false,
      },
      {
        source: '/registre-visiteurs/public/ecran',
        destination: '/ecran-registre-visiteurs.html',
        permanent: false,
      },
      {
        source: '/enquete-insertion/public/ecran',
        destination: '/ecran-enquete-insertion.html',
        permanent: false,
      },
      {
        source: '/portes/ecran',
        destination: '/ecran-portes.html',
        permanent: false,
      },
      {
        source: '/got-talent',
        destination: '/',
        permanent: false,
      },
      {
        source: '/got-talent/:path*',
        destination: '/',
        permanent: false,
      },
      {
        source: '/enquete-satisfaction',
        destination: '/',
        permanent: false,
      },
      {
        source: '/enquete-satisfaction/:path*',
        destination: '/',
        permanent: false,
      },
    ]
  },
  // Forcer l'export de toutes les pages
  generateBuildId: () => 'build',
  // Configuration pour Netlify - optimiser la taille du build
  experimental: {
    useDeploymentId: true,
  },
  // Optimiser la taille du build
  swcMinify: true,
  compiler: {
    removeConsole: process.env.NODE_ENV === 'production',
  },
  webpack: (config: any, { isServer }: { isServer: boolean }) => {
    if (!isServer) {
      config.resolve.fallback = {
        ...(config.resolve.fallback || {}),
        fs: false,
        path: false,
        crypto: false,
        stream: false,
      }
    }
    return config
  },
}

export default nextConfig
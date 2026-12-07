import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  devIndicators: false,
  typescript: {
    ignoreBuildErrors: process.env.NEXT_PUBLIC_IGNORE_BUILD_ERROR === "true",
  },
};

// Diagnóstico: con NEXT_PUBLIC_DIAG solo cuentan como rutas los ficheros *.diag.tsx
// (layout.diag.tsx y page.diag.tsx), así que ninguna página de la aplicación entra en el build.
// Con NEXT_PUBLIC_DIAG=wagmi o noauto, solo *.diagw.tsx (wagmi + viem, sin RainbowKit;
// noauto además sin reconexión automática al cargar).
if (process.env.NEXT_PUBLIC_DIAG) {
  nextConfig.pageExtensions = [["wagmi", "noauto"].includes(process.env.NEXT_PUBLIC_DIAG) ? "diagw.tsx" : "diag.tsx"];
}

const isIpfs = process.env.NEXT_PUBLIC_IPFS_BUILD === "true";

if (isIpfs) {
  nextConfig.output = "export";
  nextConfig.trailingSlash = true;
  nextConfig.images = {
    unoptimized: true,
  };
}

module.exports = nextConfig;

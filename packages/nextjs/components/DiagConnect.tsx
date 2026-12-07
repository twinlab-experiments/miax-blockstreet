"use client";

import { ConnectButton, RainbowKitProvider, darkTheme } from "@rainbow-me/rainbowkit";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { http } from "viem";
import { mainnet, sepolia } from "viem/chains";
import { WagmiProvider, createConfig } from "wagmi";
import scaffoldConfig from "~~/scaffold.config";
import { wagmiConnectors } from "~~/services/web3/wagmiConnectors";

const queryClient = new QueryClient();
const key = scaffoldConfig.alchemyApiKey;

// Misma configuración que la dApp (Sepolia + mainnet, conectores, RPC de Alchemy) sin importar
// las utilidades de Scaffold-ETH, que arrastran las ABIs de los contratos.
const wagmiConfig = createConfig({
  chains: [sepolia, mainnet],
  connectors: wagmiConnectors(),
  ssr: true,
  transports: {
    [sepolia.id]: http(key ? `https://eth-sepolia.g.alchemy.com/v2/${key}` : undefined),
    [mainnet.id]: http(key ? `https://eth-mainnet.g.alchemy.com/v2/${key}` : undefined),
  },
});

/**
 * Solo para diagnóstico (NEXT_PUBLIC_DIAG=connect): la misma pila de wallets que la dApp
 * (wagmi, RainbowKit, conectores) sin ninguna página ni contrato de la aplicación.
 */
export const DiagConnect = () => (
  <WagmiProvider config={wagmiConfig}>
    <QueryClientProvider client={queryClient}>
      <RainbowKitProvider theme={darkTheme()}>
        <main style={{ minHeight: "100vh", display: "grid", placeItems: "center", background: "#0b0e14" }}>
          <div style={{ textAlign: "center", color: "#e6e9f0", fontFamily: "system-ui, sans-serif" }}>
            <h1>Prueba de conexión</h1>
            <p style={{ color: "#9aa3b5" }}>Pila de wallets de la dApp, sin páginas ni contratos.</p>
            <ConnectButton />
          </div>
        </main>
      </RainbowKitProvider>
    </QueryClientProvider>
  </WagmiProvider>
);

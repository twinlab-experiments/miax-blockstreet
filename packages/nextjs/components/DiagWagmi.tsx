"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { http } from "viem";
import { sepolia } from "viem/chains";
import { WagmiProvider, createConfig, useAccount, useConnect } from "wagmi";
import { injected } from "wagmi/connectors";
import scaffoldConfig from "~~/scaffold.config";

const queryClient = new QueryClient();
// noauto: sin reconexión al cargar, la página no consulta la wallet hasta pulsar el botón.
const NO_AUTO = process.env.NEXT_PUBLIC_DIAG === "noauto";
const key = scaffoldConfig.alchemyApiKey;

const config = createConfig({
  chains: [sepolia],
  connectors: [injected()],
  ssr: true,
  transports: { [sepolia.id]: http(key ? `https://eth-sepolia.g.alchemy.com/v2/${key}` : undefined) },
});

const Button = () => {
  const { address } = useAccount();
  const { connect, connectors } = useConnect();
  if (address) return <p style={{ fontFamily: "monospace" }}>Conectada: {address}</p>;
  return (
    <button
      type="button"
      onClick={() => connect({ connector: connectors[0] })}
      style={{
        font: "inherit",
        fontWeight: 600,
        padding: "12px 20px",
        border: 0,
        borderRadius: 6,
        background: "#f5b13d",
      }}
    >
      Conectar wallet
    </button>
  );
};

/** Solo para diagnóstico (NEXT_PUBLIC_DIAG=wagmi): wagmi + viem con el conector del navegador, sin RainbowKit. */
export const DiagWagmi = () => (
  <WagmiProvider config={config} reconnectOnMount={!NO_AUTO}>
    <QueryClientProvider client={queryClient}>
      <main style={{ minHeight: "100vh", display: "grid", placeItems: "center", background: "#0b0e14" }}>
        <div style={{ textAlign: "center", color: "#e6e9f0", fontFamily: "system-ui, sans-serif" }}>
          <h1>Prueba de conexión</h1>
          <p style={{ color: "#9aa3b5" }}>
            wagmi y viem, sin RainbowKit, sin páginas ni contratos{NO_AUTO ? ", sin reconexión al cargar" : ""}.
          </p>
          <Button />
        </div>
      </main>
    </QueryClientProvider>
  </WagmiProvider>
);

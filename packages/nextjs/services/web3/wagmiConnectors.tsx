import { connectorsForWallets } from "@rainbow-me/rainbowkit";
import { injectedWallet, metaMaskWallet, walletConnectWallet } from "@rainbow-me/rainbowkit/wallets";
import scaffoldConfig from "~~/scaffold.config";

// Solo las wallets que usa el taller: MetaMask y extensiones del navegador.
// Sin cartera temporal (burner wallet), cuyo código genera y guarda claves privadas en el navegador:
// junto con las claves públicas compartidas de Scaffold-ETH, hacía que MetaMask (Blockaid) marcara la dApp.
// WalletConnect (MetaMask móvil y otras wallets por QR) requiere un projectId propio en
// NEXT_PUBLIC_WALLET_CONNECT_PROJECT_ID.
// Sin projectId propio, solo el conector genérico del navegador (la extensión de MetaMask funciona igual).
const wallets = scaffoldConfig.walletConnectProjectId
  ? [metaMaskWallet, injectedWallet, walletConnectWallet]
  : [injectedWallet];

/**
 * wagmi connectors for the wagmi context
 */
export const wagmiConnectors = () => {
  return connectorsForWallets(
    [
      {
        groupName: "Wallets",
        wallets,
      },
    ],

    {
      appName: "MIAX Digital Asset Street (testnet)",
      projectId: scaffoldConfig.walletConnectProjectId,
    },
  );
};

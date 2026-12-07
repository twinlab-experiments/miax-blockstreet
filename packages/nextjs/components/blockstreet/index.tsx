"use client";

import Link from "next/link";
import { useAccount } from "wagmi";
import { CheckCircleIcon, ExclamationTriangleIcon } from "@heroicons/react/24/outline";
import { RainbowKitCustomConnectButton } from "~~/components/scaffold-eth";
import { useMarketState } from "~~/hooks/blockstreet";
import { useTargetNetwork } from "~~/hooks/scaffold-eth";
import { PHASES, PHASE_HINT, fmt, shortAddr } from "~~/utils/blockstreet";

/** Cabecera de página con título y subtítulo. */
export const PageTitle = ({ title, subtitle }: { title: string; subtitle?: string }) => (
  <div className="mb-6">
    <h1 className="text-3xl font-bold m-0">{title}</h1>
    {subtitle && <p className="opacity-70 mt-1 mb-0">{subtitle}</p>}
  </div>
);

/** Contenedor común de las páginas. */
export const Page = ({ children }: { children: React.ReactNode }) => (
  <div className="w-full max-w-5xl mx-auto px-4 py-8">{children}</div>
);

/**
 * Bloquea la escritura hasta tener wallet conectada en la red del taller.
 * La lectura sigue disponible (modo observador) si se pasa `readOnly`.
 */
export const WalletGate = ({ children, action = "operar" }: { children: React.ReactNode; action?: string }) => {
  const { address, chainId } = useAccount();
  const { targetNetwork } = useTargetNetwork();
  if (!address) {
    return (
      <div className="alert">
        <span>Conecta tu wallet para {action}.</span>
        <RainbowKitCustomConnectButton />
      </div>
    );
  }
  if (chainId !== targetNetwork.id) {
    return (
      <div className="alert alert-warning">
        <ExclamationTriangleIcon className="h-6 w-6" />
        <span>
          Red incorrecta. Cambia a <b>{targetNetwork.name}</b> desde el botón de la wallet para {action}.
        </span>
      </div>
    );
  }
  return <>{children}</>;
};

/** Franja con la fase de la sesión. */
export const MarketStatus = () => {
  const { phase, paused, cutoffBlock } = useMarketState();
  if (phase === undefined) return null;
  const color = paused ? "badge-warning" : phase === 1 ? "badge-success" : phase === 2 ? "badge-neutral" : "badge-info";
  return (
    <div className="flex flex-wrap items-center gap-2 text-sm mb-6">
      <span className={`badge ${color}`}>{paused ? "En pausa" : PHASES[phase]}</span>
      <span className="opacity-70">
        {paused ? "Nuevas operaciones detenidas. Las consultas siguen disponibles." : PHASE_HINT[phase]}
      </span>
      {phase === 2 && cutoffBlock ? (
        <span className="opacity-70">Bloque de corte: #{cutoffBlock.toString()}</span>
      ) : null}
    </div>
  );
};

/** Enlace a la transacción en el explorador (o al explorador local en Hardhat). */
export const TxLink = ({ hash }: { hash: string }) => {
  const { targetNetwork } = useTargetNetwork();
  const url = targetNetwork.blockExplorers?.default?.url;
  const href = url ? `${url}/tx/${hash}` : `/blockexplorer/transaction/${hash}`;
  return (
    <Link href={href} target={url ? "_blank" : undefined} className="link font-mono">
      {shortAddr(hash)}
    </Link>
  );
};

/** Enlace a una dirección en el explorador. */
export const AddressLink = ({ address }: { address: string }) => {
  const { targetNetwork } = useTargetNetwork();
  const url = targetNetwork.blockExplorers?.default?.url;
  const href = url ? `${url}/address/${address}` : `/blockexplorer/address/${address}`;
  return (
    <Link href={href} target={url ? "_blank" : undefined} className="link font-mono" title={address}>
      {shortAddr(address)}
    </Link>
  );
};

/** Paso de autorización: muestra qué contrato se autoriza, por cuánto, y su estado. */
export const ApproveStep = ({
  index,
  symbol,
  amount,
  spender,
  done,
  pending,
  disabled,
  onApprove,
}: {
  index: number;
  symbol: string;
  amount: bigint;
  spender?: string;
  done: boolean;
  pending: boolean;
  disabled?: boolean;
  onApprove: () => void;
}) => (
  <div className="flex flex-wrap items-center justify-between gap-3 p-3 bg-base-200">
    <div>
      <div className="font-semibold">
        {index}. Autorizar {fmt(amount)} {symbol}
      </div>
      <div className="text-xs opacity-70">
        Destinatario: BlockStreetMarket {spender && <AddressLink address={spender} />}
      </div>
    </div>
    {done ? (
      <span className="flex items-center gap-1 text-success font-semibold">
        <CheckCircleIcon className="h-5 w-5" /> Autorizado
      </span>
    ) : (
      <button className="btn btn-sm btn-primary" onClick={onApprove} disabled={pending || disabled}>
        {pending ? <span className="loading loading-spinner loading-xs" /> : "Autorizar importe"}
      </button>
    )}
  </div>
);

/** Fila de dato: etiqueta y valor. */
export const Stat = ({ label, value, hint }: { label: string; value: React.ReactNode; hint?: string }) => (
  <div className="flex justify-between gap-4 py-1 border-b border-base-300 last:border-0" title={hint}>
    <span className="opacity-70">{label}</span>
    <span className="font-semibold text-right">{value}</span>
  </div>
);

"use client";

import { useState } from "react";
import Link from "next/link";
import { useAccount } from "wagmi";
import { CheckCircleIcon } from "@heroicons/react/24/outline";
import { AddressLink, CopyButton, Panel, Stat } from "~~/components/digitalassetstreet";
import {
  useDeployedContractInfo,
  useScaffoldReadContract,
  useScaffoldWriteContract,
  useTargetNetwork,
} from "~~/hooks/scaffold-eth";

/** Blockscout descifra los metadatos en cadena y muestra la imagen del pase (OpenSea ya no admite testnets). */
export const BLOCKSCOUT: Record<number, string> = {
  11155111: "https://eth-sepolia.blockscout.com",
};

export type PassMetadata = { name: string; image: string; attributes: { trait_type: string; value: string }[] };

/** Decodifica el tokenURI en cadena (data:application/json;base64,…), con acentos en UTF-8. */
export const decodeTokenURI = (uri?: string): PassMetadata | undefined => {
  const b64 = uri?.split("base64,")[1];
  if (!b64) return undefined;
  try {
    const bytes = Uint8Array.from(atob(b64), c => c.charCodeAt(0));
    return JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    return undefined;
  }
};

/**
 * Pase NFT en el Passport: requisitos, «Reclamar NFT» (en cualquier momento, con los tres hitos o una
 * excepción), «Solicitar excepción» y, una vez emitido, «Ver pase».
 */
export const PassPanel = () => {
  const { address } = useAccount();
  const { data: info, isLoading } = useDeployedContractInfo({ contractName: "DigitalAssetStreetPass" });
  const { data: status } = useScaffoldReadContract({
    contractName: "DigitalAssetStreetPass",
    functionName: "status",
    args: [address],
    query: { enabled: !!info && !!address },
  });
  const { writeContractAsync, isMining } = useScaffoldWriteContract({ contractName: "DigitalAssetStreetPass" });

  // Sin pase desplegado en esta red (p. ej. antes de añadirlo a la edición) no se muestra nada.
  if (isLoading || !info) return null;

  const [poolCreated, bought, sold, hasException, requested, tokenId, canClaim] = status ?? [];
  const missing = [
    !poolCreated && "mercado del equipo abierto",
    !bought && "compra en un mercado ajeno",
    !sold && "venta en un mercado ajeno",
  ].filter(Boolean) as string[];

  return (
    <Panel title="Pase NFT · DigitalAssetStreet Genesis">
      {tokenId ? (
        <PassView tokenId={tokenId} contract={info.address} />
      ) : (
        <div className="flex flex-col gap-3">
          <p className="text-sm m-0">
            Conmemora tu participación en el laboratorio. Es intransferible: queda vinculado a tu wallet.
          </p>
          <ul className="text-sm m-0 pl-0 list-none flex flex-col gap-1">
            <Requirement
              ok={!!hasException || missing.length === 0}
              label={
                hasException
                  ? "Excepción docente concedida"
                  : missing.length === 0
                    ? "Tienes los tres hitos del Passport"
                    : requested
                      ? `Excepción solicitada: pendiente del profesor. Te falta: ${missing.join(", ")}`
                      : `Te falta: ${missing.join(", ")}`
              }
            />
          </ul>
          {status && !hasException && missing.length > 0 && (
            <div className="flex flex-wrap items-center gap-3">
              <p className="text-xs text-base-content/60 m-0 grow basis-60">
                Cuentan también tus operaciones del taller. Si no llegas a los tres hitos (p. ej. fuiste analista y el
                mercado lo creó tu compañero), solicita una excepción: el profesor la revisa en Control Room.
              </p>
              <button
                className="btn btn-sm btn-outline"
                disabled={!!requested || isMining}
                onClick={() =>
                  writeContractAsync(
                    { functionName: "requestException" },
                    { successMessage: "Solicitud enviada. Cuando el profesor la conceda podrás reclamar el NFT." },
                  )
                }
              >
                {requested ? "Excepción solicitada" : "Solicitar excepción"}
              </button>
            </div>
          )}
          <button
            className="btn btn-primary btn-lg font-display tracking-wide"
            disabled={!canClaim || isMining}
            onClick={() =>
              writeContractAsync(
                { functionName: "claim" },
                { successMessage: "Pase NFT emitido. Pulsa «Ver pase» para verlo." },
              )
            }
          >
            {isMining ? <span className="loading loading-spinner loading-sm" /> : "RECLAMAR NFT"}
          </button>
        </div>
      )}
    </Panel>
  );
};

const Requirement = ({ ok, label }: { ok: boolean; label: string }) => (
  <li className="flex items-center gap-2">
    {ok ? (
      <CheckCircleIcon className="h-5 w-5 text-success shrink-0" aria-label="Cumplido" />
    ) : (
      <span className="h-5 w-5 shrink-0 rounded-full border border-base-300" aria-label="Pendiente" />
    )}
    <span className={ok ? "" : "text-base-content/60"}>{label}</span>
  </li>
);

const PassView = ({ tokenId, contract }: { tokenId: bigint; contract: string }) => {
  const [open, setOpen] = useState(false);
  const { targetNetwork } = useTargetNetwork();
  const { data: uri } = useScaffoldReadContract({
    contractName: "DigitalAssetStreetPass",
    functionName: "tokenURI",
    args: [tokenId],
    query: { enabled: open },
  });
  const meta = decodeTokenURI(uri);
  const explorer = targetNetwork.blockExplorers?.default?.url;
  const blockscout = BLOCKSCOUT[targetNetwork.id];

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-3">
        <span className="flex items-center gap-2 text-success font-medium">
          <CheckCircleIcon className="h-5 w-5" /> Pase #{tokenId.toString()} en tu wallet
        </span>
        <button className="btn btn-sm btn-primary" onClick={() => setOpen(o => !o)}>
          {open ? "Ocultar pase" : "Ver pase"}
        </button>
      </div>
      {open && (
        <div className="grid gap-4 sm:grid-cols-[200px_1fr] items-start">
          {meta?.image ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={meta.image} alt={meta.name} className="w-full rounded-box border border-base-300" />
          ) : (
            <div className="skeleton w-full aspect-square rounded-box" />
          )}
          <div>
            <div className="font-display font-bold">{meta?.name ?? "…"}</div>
            <Stat label="Identificador (ID)" value={<span className="num">{tokenId.toString()}</span>} />
            <Stat
              label="Contrato del pase"
              value={
                <span className="inline-flex items-center gap-2">
                  <AddressLink address={contract} />
                  <CopyButton text={contract} label="Copiar" />
                </span>
              }
            />
            {meta?.attributes
              .filter(a => a.trait_type !== "Identificador")
              .map(a => (
                <Stat key={a.trait_type} label={a.trait_type} value={a.value} />
              ))}
            <div className="flex flex-wrap gap-2 mt-2">
              <Link className="btn btn-sm btn-primary" href={`/pases?id=${tokenId}`}>
                Ver en la galería
              </Link>
              {blockscout && (
                <a
                  className="btn btn-sm btn-outline"
                  href={`${blockscout}/token/${contract}/instance/${tokenId}`}
                  target="_blank"
                  rel="noreferrer"
                >
                  Ver en Blockscout
                </a>
              )}
              {explorer && (
                <a
                  className="btn btn-sm btn-outline"
                  href={`${explorer}/nft/${contract}/${tokenId}`}
                  target="_blank"
                  rel="noreferrer"
                >
                  Ver en Etherscan
                </a>
              )}
            </div>
            <p className="text-xs text-base-content/60 mt-3 mb-0">
              La galería reúne todos los pases de la colección y da un enlace para compartir el tuyo. Blockscout y
              Etherscan permiten comprobarlo en la cadena. Para verlo en MetaMask: pestaña NFTs → Importar NFT, con la
              dirección del contrato y el ID.
            </p>
          </div>
        </div>
      )}
    </div>
  );
};

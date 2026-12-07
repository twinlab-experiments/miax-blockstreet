import Link from "next/link";
import { hardhat } from "viem/chains";
import { MagnifyingGlassIcon } from "@heroicons/react/24/outline";
import { Faucet } from "~~/components/scaffold-eth";
import { useTargetNetwork } from "~~/hooks/scaffold-eth/useTargetNetwork";

/** Pie: identificación del taller y, en red local, utilidades de desarrollo. */
export const Footer = () => {
  const { targetNetwork } = useTargetNetwork();
  const isLocalNetwork = targetNetwork.id === hardhat.id;

  return (
    <footer className="border-t border-base-300 mt-10">
      <div className="max-w-6xl mx-auto px-4 sm:px-8 py-6 flex flex-wrap items-center justify-between gap-4 text-xs text-base-content/60">
        <p className="m-0">
          <span className="font-display font-bold text-base-content">MIAX Digital Asset Street</span> · Where Blockchain
          Meets Wall Street · Una experiencia de TwinLab
        </p>
        <p className="m-0 num">{targetNetwork.name} · saldos ficticios, sin valor económico</p>
        {isLocalNetwork && (
          <div className="flex gap-2 w-full">
            <Faucet />
            <Link href="/blockexplorer" className="btn btn-sm btn-ghost gap-1">
              <MagnifyingGlassIcon className="h-4 w-4" />
              Explorador local
            </Link>
          </div>
        )}
      </div>
    </footer>
  );
};

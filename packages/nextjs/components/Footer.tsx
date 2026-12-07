import { useTargetNetwork } from "~~/hooks/scaffold-eth/useTargetNetwork";

/** Pie: identificación del taller y aviso de saldos ficticios. */
export const Footer = () => {
  const { targetNetwork } = useTargetNetwork();

  return (
    <footer className="border-t border-base-300 mt-10">
      <div className="max-w-6xl mx-auto px-4 sm:px-8 py-6 flex flex-wrap items-center justify-between gap-4 text-xs text-base-content/60">
        <p className="m-0">
          <span className="font-display font-bold text-base-content">MIAX Digital Asset Street</span> · Where Blockchain
          Meets Wall Street · Una experiencia de TwinLab
        </p>
        <p className="m-0 num">{targetNetwork.name} · saldos ficticios, sin valor económico</p>
      </div>
    </footer>
  );
};

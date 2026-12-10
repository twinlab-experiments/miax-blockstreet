"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import type { NextPage } from "next";
import { parseEther } from "viem";
import { useAccount } from "wagmi";
import { MagnifyingGlassIcon } from "@heroicons/react/24/outline";
import { AddressLink, Change, MarketStatus, Page, PageTitle, changePct } from "~~/components/digitalassetstreet";
import { type Pool, usePools } from "~~/hooks/digitalassetstreet";
import { fmt, getAmountOut } from "~~/utils/digitalassetstreet";

const HUNDRED = parseEther("100");

const Markets: NextPage = () => {
  const { address } = useAccount();
  const { pools, isLoading } = usePools();
  const [query, setQuery] = useState("");
  const [sortByDepth, setSortByDepth] = useState(false);

  const rows = useMemo(() => {
    const q = query.toLowerCase();
    const filtered = pools.filter(
      p =>
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.symbol.toLowerCase().includes(q) ||
        p.token.toLowerCase().includes(q) ||
        p.creator.toLowerCase().includes(q),
    );
    return sortByDepth ? [...filtered].sort((a, b) => (b.reserveMEUR > a.reserveMEUR ? 1 : -1)) : filtered;
  }, [pools, query, sortByDepth]);

  const tag = (p: Pool) =>
    address && p.creator.toLowerCase() === address.toLowerCase() && !p.demo ? (
      <span className="badge badge-sm badge-primary badge-outline">Mi equipo</span>
    ) : p.withdrawn ? (
      <span className="badge badge-sm badge-neutral">Reservas retiradas</span>
    ) : p.demo ? (
      <span className="badge badge-sm badge-info badge-outline">Demostración</span>
    ) : (
      <span className="badge badge-sm badge-success badge-outline">Disponible</span>
    );

  return (
    <Page>
      <PageTitle
        kicker="Markets"
        title="Directorio de mercados"
        subtitle="Todos los pools de la sesión. Precios en mEUR por unidad; la cotización de 100 mEUR ya incluye el impacto."
      />
      <MarketStatus />
      <div className="flex flex-wrap items-center gap-4 mb-4">
        <label className="input grow min-w-64">
          <MagnifyingGlassIcon className="h-4 w-4 opacity-60" aria-hidden="true" />
          <input
            type="search"
            placeholder="Buscar por proyecto, símbolo o dirección del equipo"
            aria-label="Buscar mercados"
            value={query}
            onChange={e => setQuery(e.target.value)}
          />
        </label>
        <label className="flex items-center gap-2 cursor-pointer text-sm text-base-content/60">
          <input
            type="checkbox"
            className="toggle toggle-sm toggle-primary"
            checked={sortByDepth}
            onChange={e => setSortByDepth(e.target.checked)}
          />
          Ordenar por profundidad
        </label>
      </div>

      {isLoading ? (
        <span className="loading loading-spinner" />
      ) : rows.length === 0 ? (
        <p className="text-base-content/60">Todavía no hay mercados.</p>
      ) : (
        <div className="bs-panel p-0 overflow-x-auto">
          <table className="table">
            <thead>
              <tr className="bs-label border-base-300">
                <th>Mercado</th>
                <th className="text-right">Precio</th>
                <th className="text-right">Var.</th>
                <th className="text-right">Reservas</th>
                <th className="text-right">Actividad</th>
                <th className="text-right">100 mEUR →</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {rows.map(p => (
                <tr key={p.id} className="border-base-300 hover:bg-base-200">
                  <td>
                    <div className="flex items-center gap-2">
                      <span className="font-display font-bold">{p.symbol}</span>
                      <span className="num text-xs text-base-content/60">#{p.id}</span>
                      {tag(p)}
                    </div>
                    <div className="text-xs text-base-content/60 mt-1">
                      {p.name} · token <AddressLink address={p.token} /> · equipo <AddressLink address={p.creator} />
                    </div>
                  </td>
                  <td className="text-right num text-primary text-base">{p.withdrawn ? "—" : fmt(p.spot)}</td>
                  <td className="text-right text-xs">
                    {p.withdrawn ? (
                      <Link href="/cierre" className="link link-primary" title="Precio al corte en la ficha de cierre">
                        Ver al corte
                      </Link>
                    ) : (
                      <Change pct={changePct(p)} />
                    )}
                  </td>
                  <td className="text-right num text-xs">
                    {fmt(p.reserveToken, 2)} {p.symbol}
                    <br />
                    <span className="text-base-content/60">{fmt(p.reserveMEUR, 2)} mEUR</span>
                  </td>
                  <td className="text-right num text-xs">
                    {fmt(p.volumeMEUR, 2)} mEUR
                    <br />
                    <span className="text-base-content/60">
                      {p.swapCount.toString()} ops · {p.uniqueBuyers.toString()} compradores
                    </span>
                  </td>
                  <td className="text-right num">
                    {fmt(getAmountOut(HUNDRED, p.reserveMEUR, p.reserveToken))}
                    <span className="text-xs text-base-content/60"> {p.symbol}</span>
                  </td>
                  <td className="text-right">
                    <Link className="btn btn-sm btn-primary" href={`/swap?pool=${p.id}`}>
                      Operar
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Page>
  );
};

export default Markets;

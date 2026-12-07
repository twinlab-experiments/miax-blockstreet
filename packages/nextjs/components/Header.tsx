"use client";

import React, { useRef } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { hardhat } from "viem/chains";
import { Bars3Icon, BugAntIcon } from "@heroicons/react/24/outline";
import { SwitchTheme } from "~~/components/SwitchTheme";
import { PhasePill, TickerTape } from "~~/components/digitalassetstreet";
import { FaucetButton, RainbowKitCustomConnectButton } from "~~/components/scaffold-eth";
import { useMarketState } from "~~/hooks/digitalassetstreet";
import { useOutsideClick, useTargetNetwork } from "~~/hooks/scaffold-eth";

type HeaderMenuLink = {
  label: string;
  href: string;
  icon?: React.ReactNode;
};

export const menuLinks: HeaderMenuLink[] = [
  { label: "Inicio", href: "/" },
  { label: "Factory", href: "/factory" },
  { label: "Markets", href: "/markets" },
  { label: "Portfolio", href: "/portfolio" },
];

const teacherLinks: HeaderMenuLink[] = [
  { label: "Control Room", href: "/control" },
  { label: "Debug", href: "/debug", icon: <BugAntIcon className="h-4 w-4" /> },
];

export const HeaderMenuLinks = () => {
  const pathname = usePathname();
  const { isTeacher } = useMarketState();
  const links = isTeacher ? [...menuLinks, ...teacherLinks] : menuLinks;

  return (
    <>
      {links.map(({ label, href, icon }) => {
        const isActive = href === "/" ? pathname === "/" : pathname.startsWith(href);
        return (
          <li key={href} className="h-full">
            <Link
              href={href}
              aria-current={isActive ? "page" : undefined}
              className={`h-full px-3 text-sm gap-2 flex items-center whitespace-nowrap border-b-2 transition-colors ${
                isActive
                  ? "border-primary text-primary"
                  : "border-transparent text-base-content/60 hover:text-base-content"
              }`}
            >
              {icon}
              <span>{label}</span>
            </Link>
          </li>
        );
      })}
    </>
  );
};

/** Cabecera: marca, navegación, fase de la sesión, wallet y cinta de cotizaciones. */
export const Header = () => {
  const { targetNetwork } = useTargetNetwork();
  const isLocalNetwork = targetNetwork.id === hardhat.id;

  const burgerMenuRef = useRef<HTMLDetailsElement>(null);
  useOutsideClick(burgerMenuRef, () => {
    burgerMenuRef.current?.removeAttribute("open");
  });

  return (
    <header className="sticky lg:static top-0 z-20 bg-base-200 border-b border-base-300">
      <div className="flex items-stretch min-h-16 px-2 sm:px-6 gap-2">
        <details className="dropdown self-center lg:hidden" ref={burgerMenuRef}>
          <summary className="btn btn-ghost btn-sm" aria-label="Abrir menú">
            <Bars3Icon className="h-5 w-5" />
          </summary>
          <ul
            className="menu dropdown-content mt-3 p-2 bg-base-100 border border-base-300 rounded-box w-52 z-30"
            onClick={() => burgerMenuRef.current?.removeAttribute("open")}
          >
            <HeaderMenuLinks />
          </ul>
        </details>

        <Link href="/" className="flex items-baseline gap-2 self-center mr-4 shrink-0">
          <span className="font-display font-bold text-lg sm:text-xl tracking-wide">DIGITAL ASSET STREET</span>
          <span className="num text-[11px] text-base-content/60 hidden sm:inline">MIAX14 · GENESIS</span>
        </Link>

        <ul className="hidden lg:flex h-16 m-0 p-0 list-none gap-1">
          <HeaderMenuLinks />
        </ul>

        <div className="ml-auto flex items-center gap-3">
          <PhasePill />
          <SwitchTheme />
          <RainbowKitCustomConnectButton />
          {isLocalNetwork && <FaucetButton />}
        </div>
      </div>
      <TickerTape />
    </header>
  );
};

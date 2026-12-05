"use client";

/* eslint-disable @next/next/no-img-element */
import { useState } from "react";

type AgendaTeamLogoProps = {
  logo: string;
  name: string;
  initials: string;
  size?: "sm" | "md";
};

export function AgendaTeamLogo({
  logo,
  name,
  initials,
  size = "md",
}: AgendaTeamLogoProps) {
  const [failed, setFailed] = useState(false);
  const dimension =
    size === "sm" ? "h-6 w-6 text-[8px]" : "h-11 w-11 text-[10px]";

  if (!logo || failed) {
    return (
      <span
        aria-hidden="true"
        className={`flex shrink-0 items-center justify-center rounded-full border border-rule bg-sand font-bold tracking-wide text-navy ${dimension}`}
      >
        {initials || "?"}
      </span>
    );
  }

  return (
    <img
      src={logo}
      alt=""
      title={name}
      loading="lazy"
      decoding="async"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`shrink-0 object-contain ${dimension}`}
    />
  );
}

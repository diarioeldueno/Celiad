"use client";

/* eslint-disable @next/next/no-img-element */
import { useState } from "react";

type AgendaTeamLogoProps = {
  logo: string;
  name: string;
  initials: string;
};

export function AgendaTeamLogo({
  logo,
  name,
  initials,
}: AgendaTeamLogoProps) {
  const [failed, setFailed] = useState(false);

  if (!logo || failed) {
    return (
      <span
        aria-hidden="true"
        className="flex h-11 w-11 items-center justify-center rounded-full border border-rule bg-sand text-[10px] font-bold tracking-wide text-navy"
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
      className="h-11 w-11 object-contain"
    />
  );
}

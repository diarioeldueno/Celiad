type InstitutionalHeaderProps = {
  kicker: string;
  title: string;
  intro: string;
};

export function InstitutionalHeader({
  kicker,
  title,
  intro,
}: InstitutionalHeaderProps) {
  return (
    <header className="border-b-2 border-ink pb-7">
      <p className="text-[9px] font-bold uppercase tracking-[0.22em] text-brand">
        {kicker}
      </p>
      <h1 className="mt-2 font-serif text-4xl font-bold leading-[1.05] tracking-[-0.02em] text-ink sm:text-5xl">
        {title}
      </h1>
      <p className="mt-4 max-w-3xl text-lg leading-relaxed text-zinc-600">
        {intro}
      </p>
    </header>
  );
}

export function PageTitle({ title, description, children }: { title: string; description?: string; children?: React.ReactNode }) {
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="font-display text-5xl leading-none font-black uppercase sm:text-6xl">{title}</h1>
        {description && <p className="mt-3 max-w-2xl text-ink-muted">{description}</p>}
      </div>
      {children}
    </div>
  );
}

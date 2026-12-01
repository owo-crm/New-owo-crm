import { cn } from "@/lib/utils";

/** Заголовок страницы кабинета: serif, подпись под ним, справа — действия (поиск и т.п.). */
export function CabHead({
  title,
  subtitle,
  eyebrow,
  aside,
  className,
}: {
  title: string;
  subtitle?: string;
  eyebrow?: string;
  aside?: React.ReactNode;
  className?: string;
}) {
  return (
    <header
      className={cn("mb-5 flex flex-wrap items-end justify-between gap-x-6 gap-y-3", className)}
    >
      <div className="min-w-0">
        {eyebrow ? <p className="text-ink-faint text-[13px]">{eyebrow}</p> : null}
        <h1 className="font-serif text-[34px] leading-[1.1] font-medium tracking-[-0.02em] break-words">
          {title}
        </h1>
        {subtitle ? <p className="text-ink-soft mt-1.5 text-[14px]">{subtitle}</p> : null}
      </div>
      {aside}
    </header>
  );
}

export const cabPanel = "bg-surface border-line rounded-[18px] border";

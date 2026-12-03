import { ExternalLink, Mail } from "lucide-react";
import { CLUB_BRAND } from "@/lib/club-brand";
import { cn } from "@/lib/utils";

type ClubLogoSize = "sm" | "md" | "lg";

const LOGO_SIZE_MAP: Record<ClubLogoSize, { className: string; px: number }> = {
  sm: { className: "h-6 w-6 rounded-[5px]", px: 24 },
  md: { className: "h-7 w-7 rounded-md", px: 28 },
  lg: { className: "h-8 w-8 rounded-md", px: 32 },
};

interface ClubLogoProps {
  size?: ClubLogoSize;
  className?: string;
}

export function ClubLogo({ size = "md", className }: ClubLogoProps) {
  const { className: sizeClass, px } = LOGO_SIZE_MAP[size];

  return (
    /* eslint-disable-next-line @next/next/no-img-element */
    <img
      src={CLUB_BRAND.logoPath}
      alt={CLUB_BRAND.logoAlt}
      width={px}
      height={px}
      decoding="async"
      className={cn(
        "shrink-0 border border-border/80 bg-white object-cover shadow-sm",
        sizeClass,
        className
      )}
    />
  );
}

export function FacebookIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      className={cn("h-4 w-4", className)}
    >
      <path d="M13.5 21v-8.2h2.75l.42-3.2H13.5V7.55c0-.93.26-1.56 1.59-1.56h1.7V3.13c-.3-.04-1.3-.13-2.48-.13-2.46 0-4.14 1.5-4.14 4.25V9.6H7.4v3.2h2.77V21h3.33Z" />
    </svg>
  );
}

interface ClubContactLinksProps {
  variant: "header" | "footer" | "drawer";
  className?: string;
}

export function ClubContactLinks({
  variant,
  className,
}: ClubContactLinksProps) {
  if (variant === "header") {
    return (
      <div
        className={cn("hidden items-center gap-0.5 md:inline-flex", className)}
      >
        <a
          href={CLUB_BRAND.facebookUrl}
          target="_blank"
          rel="noopener noreferrer"
          title={`${CLUB_BRAND.facebookLabel} (Mở Facebook)`}
          aria-label={CLUB_BRAND.facebookLabel}
          className="inline-flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-[#1877F2] dark:hover:text-[#5B9BFF]"
        >
          <FacebookIcon className="h-4 w-4" />
        </a>
        <a
          href={CLUB_BRAND.mailtoHref}
          title={`Liên hệ Gmail: ${CLUB_BRAND.email}`}
          aria-label={`Gửi email tới ${CLUB_BRAND.email}`}
          className="inline-flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        >
          <Mail className="h-4 w-4" />
        </a>
      </div>
    );
  }

  if (variant === "drawer") {
    return (
      <div className={cn("flex flex-col gap-1 px-1", className)}>
        <p className="section-label mb-0.5 text-[10.5px] text-muted-foreground/85">
          Kết nối câu lạc bộ
        </p>
        <a
          href={CLUB_BRAND.facebookUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center justify-between gap-2 rounded-md px-2 py-1.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted/70 hover:text-foreground"
        >
          <span className="inline-flex min-w-0 items-center gap-2">
            <FacebookIcon className="h-3.5 w-3.5 shrink-0 text-[#1877F2] dark:text-[#5B9BFF]" />
            <span className="truncate">{CLUB_BRAND.facebookLabel}</span>
          </span>
          <ExternalLink className="h-3 w-3 shrink-0 opacity-60" />
        </a>
        <a
          href={CLUB_BRAND.mailtoHref}
          className="flex items-center gap-2 rounded-md px-2 py-1.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted/70 hover:text-foreground"
        >
          <Mail className="h-3.5 w-3.5 shrink-0 text-primary" />
          <span className="truncate">{CLUB_BRAND.email}</span>
        </a>
      </div>
    );
  }

  return (
    <div
      className={cn("flex flex-wrap items-center gap-x-3 gap-y-1.5", className)}
    >
      <a
        href={CLUB_BRAND.facebookUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex items-center gap-1.5 rounded-md border border-border/80 bg-card/70 px-2.5 py-1 text-xs font-medium text-foreground/85 transition-colors hover:border-border hover:bg-muted hover:text-foreground"
      >
        <FacebookIcon className="h-3.5 w-3.5 shrink-0 text-[#1877F2] dark:text-[#5B9BFF]" />
        <span>Facebook Fanpage</span>
        <ExternalLink className="h-3 w-3 shrink-0 text-muted-foreground" />
      </a>
      <a
        href={CLUB_BRAND.mailtoHref}
        className="inline-flex items-center gap-1.5 rounded-md border border-border/80 bg-card/70 px-2.5 py-1 text-xs font-medium text-foreground/85 transition-colors hover:border-border hover:bg-muted hover:text-foreground"
      >
        <Mail className="h-3.5 w-3.5 shrink-0 text-primary" />
        <span>{CLUB_BRAND.email}</span>
      </a>
    </div>
  );
}

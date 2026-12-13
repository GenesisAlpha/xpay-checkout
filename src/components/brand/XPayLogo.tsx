import { cn } from "@/lib/utils";

interface XPayLogoProps {
  variant?: "full" | "compact" | "emblem";
  size?: "xs" | "sm" | "md" | "lg";
  animated?: boolean;
  className?: string;
}

const sizes = {
  xs: "size-6",
  sm: "size-8",
  md: "size-10",
  lg: "size-16",
};
const typeSizes = { xs: "text-xs", sm: "text-sm", md: "text-base", lg: "text-2xl" };

export function XPayLogo({
  variant = "full",
  size = "sm",
  animated = false,
  className,
}: XPayLogoProps) {
  return (
    <span className={cn("inline-flex shrink-0 items-center gap-2", className)}>
      <span
        className={cn(
          "grid shrink-0 place-items-center rounded-[24%] border border-[#534618] bg-[var(--xpay-obsidian)] p-1",
          sizes[size],
          animated && "motion-safe:transition-transform motion-safe:duration-300 motion-safe:hover:-rotate-3",
        )}
      >
        <img src="/brand/xpay-symbol.svg" alt={variant === "emblem" ? "XPay.Expert" : ""} className="h-auto w-full" />
      </span>
      {variant !== "emblem" && (
        <span className="grid leading-none">
          <span className={cn("whitespace-nowrap font-semibold tracking-[-.045em]", typeSizes[size])}>XPay<span className="text-[var(--checkout-emphasis)]">.</span>Expert</span>
          {variant === "full" && (
            <span className="checkout-muted mt-1.5 text-[8px] font-medium uppercase tracking-[.17em]">Global payment infrastructure</span>
          )}
        </span>
      )}
    </span>
  );
}

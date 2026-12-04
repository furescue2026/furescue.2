import Image from "next/image";

export function LogoMark({ className = "h-7 w-7" }: { className?: string }) {
  return (
    <Image
      src="/brand/icon.png"
      alt="FuRescue logo"
      width={512}
      height={512}
      priority
      className={`rounded-[22%] object-contain ${className}`}
    />
  );
}

export function PawMark({ className = "h-7 w-7" }: { className?: string }) {
  return (
    <span
      role="img"
      aria-label="FuRescue logo"
      className={`inline-block bg-current ${className}`}
      style={{
        maskImage: "url(/brand/logo-mono.png)",
        WebkitMaskImage: "url(/brand/logo-mono.png)",
        maskRepeat: "no-repeat",
        WebkitMaskRepeat: "no-repeat",
        maskPosition: "center",
        WebkitMaskPosition: "center",
        maskSize: "contain",
        WebkitMaskSize: "contain",
      }}
    />
  );
}

export function Wordmark({
  className = "",
  inverted = false,
}: {
  className?: string;
  inverted?: boolean;
}) {
  return (
    <span
      className={`inline-flex items-baseline gap-[2px] leading-none ${className}`}
    >
      <span className="font-sans text-[1.28rem] font-semibold tracking-[-0.055em]">
        Fu
      </span>
      <span
        className={`font-display-italic text-[1.55rem] leading-none tracking-[-0.02em] ${
          inverted ? "text-paper" : "text-ink"
        }`}
      >
        Rescue
      </span>
    </span>
  );
}

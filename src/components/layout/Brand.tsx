import Link from "next/link";
import Image from "next/image";

export function Brand({ compact = false, prominent = false }: { compact?: boolean; prominent?: boolean }) {
  return (
    <Link href="/" className="inline-flex items-center gap-2 text-[var(--ink)]">
      <span className={`relative grid shrink-0 place-items-center overflow-hidden rounded-full border border-[var(--border)] bg-white ${prominent ? "size-11 sm:size-12" : "size-11"}`}>
        <Image
          src="/images/nutricare-logo-oficial.png"
          alt=""
          width={44}
          height={44}
          className="h-[82%] w-[82%] object-contain"
          priority
        />
      </span>
      {!compact ? <span className={`${prominent ? "text-xl sm:text-2xl" : "text-xl"} font-extrabold tracking-[-0.03em]`}>NutriCare</span> : null}
    </Link>
  );
}

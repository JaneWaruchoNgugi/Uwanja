import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";

export function CreatorBanner() {
  return (
    <section className="relative overflow-hidden rounded-2xl border border-volt/40" aria-label="Create your own games">
      <Image src="/images/brand/creator-banner-mobile.webp" alt="Create your own games! Build, share, earn." width={1706} height={320} className="h-auto w-full md:hidden" />
      <Image src="/images/brand/creator-banner.webp" alt="Create your own games! Build, share, earn." width={2500} height={270} className="hidden h-auto w-full md:block" />
      <Link
        href="/creator"
        className="absolute top-1/2 right-[3%] flex -translate-y-1/2 items-center gap-1.5 rounded-xl bg-gold px-3 py-2 font-display text-sm font-bold text-[#231500] shadow-[0_0_24px_rgb(255_201_40/0.45)] hover:brightness-110 sm:px-5 sm:py-3 sm:text-xl md:right-[2.5%]"
      >
        Go to Creator Hub <ArrowRight className="size-4 sm:size-5" />
      </Link>
    </section>
  );
}

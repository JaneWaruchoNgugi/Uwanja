import Image from "next/image";
import { Logo } from "@/components/navigation/Logo";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-[1.1fr_1fr]">
      <div className="relative hidden overflow-hidden lg:block">
        <Image src="/images/games/nganya-rush-hero.webp" alt="" fill priority sizes="55vw" className="object-cover" />
        <div className="absolute inset-0 bg-gradient-to-r from-night/10 via-night/30 to-night" />
        <div className="absolute bottom-10 left-10 max-w-md">
          <p className="font-display text-5xl leading-[0.95] font-black uppercase">Your seat is waiting. The nganya leaves now.</p>
        </div>
      </div>
      <div className="flex flex-col px-6 py-8 sm:px-12">
        <Logo />
        <div className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center py-10">{children}</div>
      </div>
    </div>
  );
}

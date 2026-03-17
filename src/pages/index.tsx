import { Geist, Geist_Mono } from "next/font/google";
import TeamSquadCollapse from "@/components/collapse/TeamSquadCollapse";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export default function Home() {

  return (
    <div
      className={`${geistSans.className} ${geistMono.className} min-h-dvh w-full bg-slate-950`}
    >
      <div className="flex min-h-dvh w-full flex-col">
        <header className="border-b border-slate-800 px-4 py-5 sm:px-6 lg:px-10">
          <h1 className="text-xl font-semibold text-slate-100 sm:text-2xl">
            Responsive Dark Layout
          </h1>
          <p className="mt-1 text-sm text-slate-400 sm:text-base">
            Scales for mobile and desktop while filling screen width and height.
          </p>
        </header>

        <main className="flex-1 px-4 py-4 sm:px-6 sm:py-6 lg:px-10 lg:py-8">
          <section className="mx-auto w-full max-w-7xl space-y-4">
            <h2 className="text-sm font-medium uppercase tracking-wide text-slate-400">
              Team squad
            </h2>
            <TeamSquadCollapse />
          </section>
        </main>

        <footer className="border-t border-slate-800 bg-slate-900 px-4 py-3 sm:px-6 lg:px-10">
          <nav className="mx-auto flex w-full max-w-7xl items-center justify-between text-sm font-medium text-slate-200">
            <button className="rounded-md px-2 py-1 hover:bg-slate-800">Home</button>
            <button className="rounded-md px-2 py-1 hover:bg-slate-800">Search</button>
            <button className="rounded-md px-2 py-1 hover:bg-slate-800">Profile</button>
          </nav>
        </footer>
      </div>
    </div>
  );
}

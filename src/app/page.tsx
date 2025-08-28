import { LandingPage } from "@/components/landing-page";

export default function Home() {
  return (
    <div className="relative flex min-h-screen w-full flex-col animated-gradient">
      <main className="flex-1">
        <LandingPage />
      </main>
    </div>
  );
}

import { AboutMe } from "@/components/home/about-me";
import { AIChat } from "@/components/home/ai-chat";
import { Analytics } from "@vercel/analytics/next";

export default function HomePage() {
  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-4 pt-10 pb-8 sm:px-6 sm:pt-8">
      <AIChat />
      <AboutMe />
      <Analytics />
    </div>
  );
}

import { createFileRoute } from "@tanstack/react-router";
import { LandingPage } from "@/components/landing/LandingPage";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "SchoolBloom Suite — Modern Cloud-Native School Management" },
      {
        name: "description",
        content:
          "The complete operating system for modern African schools: real-time attendance, 100-mark continuous assessment, automated report cards, and parent portals on Supabase Cloud.",
      },
      { property: "og:title", content: "SchoolBloom Suite — Modern African School ERP" },
      {
        property: "og:description",
        content:
          "Unified school management portal for students, attendance, continuous assessment, scores, report cards, and multi-campus administration.",
      },
    ],
  }),
  component: LandingPage,
});

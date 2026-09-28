import { createFileRoute } from "@tanstack/react-router";
import { LandingPage } from "@/components/landing/LandingPage";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "SchoolBloom Suite — School Management, Beautifully Organised" },
      {
        name: "description",
        content:
          "A complete school management suite for attendance, continuous assessment, report cards, and connected parent portals.",
      },
      { property: "og:title", content: "SchoolBloom Suite — School Management, Beautifully Organised" },
      {
        property: "og:description",
        content:
          "Unified school management portal for students, attendance, continuous assessment, scores, report cards, and multi-campus administration.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: LandingPage,
});

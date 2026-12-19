import { ArrowRight, CheckCircle2, PlayCircle, ShieldCheck, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";

interface LandingHeroProps {
  onSignIn: () => void;
}

export function LandingHero({ onSignIn }: LandingHeroProps) {
  return (
    <section className="relative isolate overflow-hidden bg-[#07162f] text-white">
      <img
        src="/dashboard-campus.jpg"
        alt=""
        className="absolute inset-y-0 right-0 h-full w-full object-cover object-center opacity-45 sm:w-[68%]"
      />
      <div className="absolute inset-0 bg-[linear-gradient(90deg,#07162f_0%,#07162f_55%,rgba(7,22,47,.78)_72%,rgba(7,22,47,.18)_100%)]" />
      <div
        className="absolute inset-x-0 bottom-0 h-16 bg-[linear-gradient(165deg,transparent_48%,#d8a52d_49%,#d8a52d_51%,transparent_52%)] opacity-90"
        aria-hidden
      />

      <div className="relative mx-auto grid min-h-[620px] max-w-7xl items-center gap-10 px-5 py-16 sm:px-8 lg:grid-cols-[0.92fr_1.08fr] lg:px-10">
        <div className="max-w-xl">
          <div className="inline-flex items-center gap-2 rounded-full border border-amber-300/30 bg-white/10 px-3.5 py-1.5 text-xs font-medium text-amber-100 backdrop-blur">
            <Sparkles className="size-3.5 text-amber-300" />
            Trusted by modern schools · Secure & multi-tenant
          </div>
          <h1 className="mt-6 text-balance text-4xl font-semibold leading-[1.05] tracking-tight sm:text-5xl lg:text-[58px]">
            Manage Your School with Ease, Efficiency &{" "}
            <span className="text-amber-300">Excellence</span>
          </h1>
          <p className="mt-5 max-w-xl text-base leading-7 text-blue-100/85 sm:text-lg">
            The unified next-generation school management system empowering administrators,
            teachers, students, and parents in one intelligent ecosystem.
          </p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <Button
              size="lg"
              onClick={onSignIn}
              className="h-12 rounded-full bg-amber-300 px-6 font-semibold text-[#17233a] hover:bg-amber-200"
            >
              Book a Free Demo <ArrowRight className="ml-1 size-4" />
            </Button>
            <Button
              size="lg"
              variant="outline"
              onClick={() =>
                document.getElementById("showcase")?.scrollIntoView({ behavior: "smooth" })
              }
              className="h-12 rounded-full border-white/30 bg-white/10 px-6 text-white hover:bg-white/20 hover:text-white"
            >
              <PlayCircle className="mr-2 size-4" />
              Explore Interactive Tour
            </Button>
          </div>
          <div className="mt-6 flex flex-wrap gap-x-5 gap-y-2 text-xs text-blue-100/75">
            <span className="flex items-center gap-1.5">
              <CheckCircle2 className="size-3.5 text-emerald-300" /> No setup fees
            </span>
            <span className="flex items-center gap-1.5">
              <ShieldCheck className="size-3.5 text-emerald-300" /> 99.9% uptime
            </span>
            <span>Role-based dashboards</span>
          </div>
        </div>

        <div className="relative hidden lg:block">
          <div className="absolute -inset-8 rounded-full bg-amber-300/10 blur-3xl" />
          <div className="relative ml-auto w-[94%] rotate-[-2deg] rounded-2xl border border-white/15 bg-[#eaf1fb] p-2 shadow-[0_30px_100px_rgba(0,0,0,.45)]">
            <div className="overflow-hidden rounded-xl border border-slate-300 bg-white">
              <div className="flex h-8 items-center gap-1.5 bg-slate-100 px-3">
                <span className="size-2 rounded-full bg-rose-400" />
                <span className="size-2 rounded-full bg-amber-400" />
                <span className="size-2 rounded-full bg-emerald-400" />
              </div>
              <img
                src="/schoolbloom-premium-dashboard.png"
                alt="SchoolBloom school dashboard"
                className="h-auto w-full"
                onError={(event) => {
                  event.currentTarget.style.display = "none";
                }}
              />
              <div className="grid grid-cols-4 gap-2 p-4 text-slate-800">
                {[
                  ["1,248", "Students"],
                  ["72", "Teachers"],
                  ["48", "Staff"],
                  ["94.2%", "Attendance"],
                ].map(([value, label]) => (
                  <div key={label} className="rounded-lg border bg-white p-3">
                    <p className="text-xl font-semibold">{value}</p>
                    <p className="mt-1 text-[10px] text-slate-500">{label}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

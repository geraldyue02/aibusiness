import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/")({
  component: Home,
});

function Home() {
  return (
    <main className="flex min-h-dvh flex-col items-center px-6 py-16 text-center">
      {/* Logo */}
      <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-indigo-500/30 bg-indigo-950/30 px-4 py-1.5 text-sm font-semibold text-indigo-400">
        <span className="text-lg">↺</span> LoopThink
      </div>

      {/* Hero */}
      <h1 className="max-w-3xl text-4xl font-extrabold tracking-tight sm:text-6xl">
        <span className="bg-gradient-to-r from-indigo-400 to-purple-400 bg-clip-text text-transparent">
          Make your AI think in loops
        </span>
        <br />
        cheaper, faster, better.
      </h1>

      <p className="mt-4 max-w-xl text-lg text-gray-400">
        A universal proxy that compresses verbose prompts into compact code-like
        representations and iteratively refines outputs until your goal is met.
        Slash token costs 60–80%.
      </p>

      {/* Stats */}
      <div className="mt-8 flex justify-center gap-8">
        {[
          { value: "60-80%", label: "Token Reduction" },
          { value: "↺", label: "Auto-Quality Loop" },
          { value: "🔌", label: "Drop-in Proxy" },
        ].map((s) => (
          <div key={s.label} className="text-center">
            <div className="text-2xl font-bold text-indigo-400">{s.value}</div>
            <div className="text-sm text-gray-500">{s.label}</div>
          </div>
        ))}
      </div>

      {/* Features */}
      <div className="mt-12 grid max-w-2xl gap-4 sm:grid-cols-2">
        {[
          {
            icon: "🗜️",
            title: "Smart Compression",
            desc: "Rewrites verbose instructions into compact code constructs. 'For each > 10' becomes filter(>10).",
          },
          {
            icon: "🔄",
            title: "Quality Loop",
            desc: "Checks output against your goal, identifies flaws, and iterates automatically until it's right.",
          },
          {
            icon: "🔌",
            title: "OpenAI Compatible",
            desc: "Just change the baseURL. Same format, same SDKs — instant switch.",
          },
          {
            icon: "💰",
            title: "Pay Less",
            desc: "60–80% fewer tokens means dramatically lower costs. Pays for itself day one.",
          },
        ].map((f) => (
          <div
            key={f.title}
            className="rounded-xl border border-gray-800 bg-gray-900/50 p-5 text-left"
          >
            <div className="mb-2 text-xl">{f.icon}</div>
            <h3 className="mb-1 font-semibold text-gray-200">{f.title}</h3>
            <p className="text-sm text-gray-400">{f.desc}</p>
          </div>
        ))}
      </div>

      {/* Try it */}
      <div className="mt-12 w-full max-w-2xl text-left">
        <h2 className="mb-3 text-xl font-bold text-gray-200">Try It</h2>
        <div className="overflow-x-auto rounded-xl border border-gray-800 bg-gray-950 p-4 font-mono text-sm">
          <span className="text-gray-500"># Verbose → compressed</span>
          <br />
          curl https://your-looptthink-server/v1/chat/completions \<br />
          &nbsp;&nbsp;-H "Content-Type: application/json" \<br />
          &nbsp;&nbsp;-d '{'{'}
          <br />
          &nbsp;&nbsp;&nbsp;&nbsp;"model": "gpt-4o-mini",
          <br />
          &nbsp;&nbsp;&nbsp;&nbsp;"messages": [{"{ "}
            "role": "user", "content": "For each product, check if price {'>'} 50 and sort by name"
          {"}"}]
          <br />
          &nbsp;&nbsp;{'}'}
        </div>
      </div>

      {/* Email */}
      <div className="mt-12 w-full max-w-md">
        <h2 className="mb-2 text-lg font-semibold text-gray-200">Stay Updated</h2>
        <div className="flex gap-2">
          <input
            type="email"
            placeholder="your@email.com"
            className="flex-1 rounded-lg border border-gray-700 bg-gray-900 px-4 py-2 text-sm text-gray-200 outline-none focus:border-indigo-500"
          />
          <button className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-500">
            Notify Me
          </button>
        </div>
      </div>

      <footer className="mt-16 text-sm text-gray-600">
        <a href="/api/status" className="hover:text-gray-400">API Status</a>
      </footer>
    </main>
  );
}

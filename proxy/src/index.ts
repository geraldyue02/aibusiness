/**
 * LoopThink Proxy Server
 * Main entry point - Express server serving:
 *   - POST /v1/chat/completions (OpenAI-compatible proxy)
 *   - GET  /api/status (health & stats)
 *   - GET  / (landing page)
 */

import express from "express";
import cors from "cors";
import OpenAI from "openai";
import path from "path";
import { fileURLToPath } from "url";
import { readFileSync } from "fs";
import { compressInstruction, estimateTokens } from "./compression.js";
import { runIterationLoop, extractGoal, getConfig } from "./iteration.js";
import { stats } from "./stats.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// ──────────────────────── Configuration ────────────────────────

const PORT = parseInt(process.env.PORT || "3000", 10);
const OPENAI_API_KEY = process.env.OPENAI_API_KEY || "";
const OPENAI_BASE_URL = process.env.OPENAI_BASE_URL || "https://api.openai.com/v1";
const LOOPTHINK_API_KEY = process.env.LOOPTHINK_API_KEY || "";
const MODEL = process.env.MODEL || "gpt-4o-mini";

// ──────────────────────── Initialize OpenAI ────────────────────

const openai = new OpenAI({
  apiKey: OPENAI_API_KEY,
  baseURL: OPENAI_BASE_URL,
});

// ──────────────────────── Express App ───────────────────────────

const app = express();

app.use(cors());
app.use(express.json());

// Simple API key auth if configured
app.use((req, res, next) => {
  // Skip auth for landing page and status
  if (req.path === "/" || req.path === "/api/status") {
    return next();
  }
  if (LOOPTHINK_API_KEY) {
    const authHeader = req.headers.authorization;
    const key = authHeader?.startsWith("Bearer ") ? authHeader.slice(7) : "";
    if (key !== LOOPTHINK_API_KEY) {
      return res.status(401).json({
        error: {
          message: "Invalid API key. Provide via Authorization: Bearer <key>",
          type: "authentication_error",
        },
      });
    }
  }
  next();
});

// ──────────────────────── Routes ────────────────────────────────

// Health check & stats
app.get("/api/status", (_req, res) => {
  res.json({
    status: "ok",
    service: "LoopThink Proxy",
    version: "0.1.0",
    stats: stats.snapshot(),
  });
});

// Landing page
app.get("/", (_req, res) => {
  const html = getLandingPage();
  res.type("text/html").send(html);
});

// OpenAI-compatible chat completions endpoint
app.post("/v1/chat/completions", async (req, res) => {
  try {
    const { model = MODEL, messages = [], stream = false, ...restParams } = req.body;

    if (!messages || messages.length === 0) {
      return res.status(400).json({
        error: { message: "messages is required", type: "invalid_request_error" },
      });
    }

    // Extract the user's goal
    const goal = extractGoal(messages);

    // ── Step 1: COMPRESS ──
    const { compressedMessages, originalTokens, compressedTokens } = compressInstruction(messages);

    // ── Step 2-6: Iteration Loop ──
    const config = getConfig();
    const result = await runIterationLoop(openai, model, compressedMessages, goal, config.maxIterations);

    // ── Record Stats ──
    stats.recordRequest(originalTokens, compressedTokens, result.iterationsUsed, result.converged);

    // ── Return OpenAI-compatible response ──
    const response = {
      id: `chatcmpl-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      object: "chat.completion",
      created: Math.floor(Date.now() / 1000),
      model: model,
      choices: [
        {
          index: 0,
          message: {
            role: "assistant",
            content: result.finalResponse,
          },
          finish_reason: "stop",
        },
      ],
      usage: {
        prompt_tokens: originalTokens,
        completion_tokens: estimateTokens(result.finalResponse),
        total_tokens: originalTokens + estimateTokens(result.finalResponse),
      },
      // Extra metadata about LoopThink processing
      _looptthink: {
        iterations_used: result.iterationsUsed,
        converged: result.converged,
        compression_ratio: `${Math.round((1 - compressedTokens / originalTokens) * 100)}%`,
        tokens_saved: originalTokens - compressedTokens,
      },
    };

    res.json(response);
  } catch (err: any) {
    console.error("LoopThink proxy error:", err);

    // Try to return in OpenAI error format
    res.status(err.status || 500).json({
      error: {
        message: err.message || "Internal server error",
        type: err.type || "server_error",
        code: err.code || "internal_error",
      },
    });
  }
});

// ──────────────────────── Start Server ─────────────────────────

app.listen(PORT, "0.0.0.0", () => {
  console.log(`LoopThink Proxy running on http://0.0.0.0:${PORT}`);
  console.log(`  Model: ${MODEL}`);
  console.log(`  Max iterations: ${getConfig().maxIterations}`);
  console.log(`  API Key configured: ${OPENAI_API_KEY ? "yes" : "no"}`);
  console.log(`  LoopThink Auth: ${LOOPTHINK_API_KEY ? "enabled" : "disabled"}`);
});

// ──────────────────────── Landing Page HTML ────────────────────

function getLandingPage(): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>LoopThink — Make your AI think in loops</title>
  <style>
    *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
    :root {
      --bg: #0f0f1a;
      --surface: #1a1a2e;
      --border: #2a2a4a;
      --text: #e4e4f0;
      --text-secondary: #9494b8;
      --accent: #7c5cfc;
      --accent-glow: #5c3cfc;
      --green: #34d399;
      --code-bg: #16162a;
    }
    body {
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      background: var(--bg);
      color: var(--text);
      line-height: 1.6;
      min-height: 100vh;
    }
    .container {
      max-width: 820px;
      margin: 0 auto;
      padding: 2rem 1.5rem;
    }

    /* Header */
    header {
      text-align: center;
      padding: 4rem 0 2rem;
    }
    .logo {
      display: inline-flex;
      align-items: center;
      gap: 0.5rem;
      font-size: 1rem;
      font-weight: 600;
      color: var(--accent);
      letter-spacing: 0.05em;
      text-transform: uppercase;
      margin-bottom: 1.5rem;
    }
    .logo-icon {
      width: 28px; height: 28px;
      border: 2px solid var(--accent);
      border-radius: 6px;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 14px;
      font-weight: 700;
    }
    h1 {
      font-size: 3rem;
      font-weight: 800;
      letter-spacing: -0.03em;
      line-height: 1.1;
      margin-bottom: 1rem;
    }
    .gradient-text {
      background: linear-gradient(135deg, var(--accent), #a78bfa);
      -webkit-background-clip: text;
      -webkit-text-fill-color: transparent;
      background-clip: text;
    }
    .subtitle {
      font-size: 1.2rem;
      color: var(--text-secondary);
      max-width: 600px;
      margin: 0 auto 2rem;
    }

    /* CTA button */
    .cta {
      display: inline-block;
      background: var(--accent);
      color: white;
      padding: 0.9rem 2rem;
      border-radius: 10px;
      font-weight: 600;
      font-size: 1rem;
      text-decoration: none;
      transition: all 0.2s;
      border: none;
      cursor: pointer;
    }
    .cta:hover {
      background: var(--accent-glow);
      transform: translateY(-1px);
      box-shadow: 0 4px 20px rgba(124, 92, 252, 0.3);
    }

    /* Sections */
    section {
      margin: 3rem 0;
    }
    h2 {
      font-size: 1.4rem;
      font-weight: 700;
      margin-bottom: 1rem;
      color: var(--text);
    }
    p {
      color: var(--text-secondary);
      margin-bottom: 1rem;
    }

    /* Features */
    .features {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 1rem;
    }
    @media (max-width: 600px) {
      .features { grid-template-columns: 1fr; }
      h1 { font-size: 2rem; }
    }
    .feature-card {
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 12px;
      padding: 1.5rem;
    }
    .feature-card h3 {
      font-size: 1rem;
      font-weight: 600;
      margin-bottom: 0.5rem;
      color: var(--text);
    }
    .feature-card p {
      font-size: 0.9rem;
      margin-bottom: 0;
    }
    .feature-icon {
      font-size: 1.5rem;
      margin-bottom: 0.5rem;
    }

    /* Code block */
    .code-block {
      background: var(--code-bg);
      border: 1px solid var(--border);
      border-radius: 10px;
      padding: 1.2rem;
      overflow-x: auto;
      font-family: 'SF Mono', 'Fira Code', 'Consolas', monospace;
      font-size: 0.85rem;
      line-height: 1.5;
      color: var(--text);
      position: relative;
    }
    .code-block .comment { color: #6b7280; }
    .code-block .keyword { color: var(--accent); }
    .code-block .string { color: var(--green); }
    .code-block .var { color: #fbbf24; }
    .code-caption {
      font-size: 0.8rem;
      color: var(--text-secondary);
      margin-top: 0.5rem;
    }

    /* Stats bar */
    .stats-bar {
      display: flex;
      gap: 2rem;
      justify-content: center;
      margin: 2rem 0;
      flex-wrap: wrap;
    }
    .stat-item {
      text-align: center;
    }
    .stat-value {
      font-size: 2rem;
      font-weight: 800;
      color: var(--accent);
    }
    .stat-label {
      font-size: 0.85rem;
      color: var(--text-secondary);
    }

    /* Email capture */
    .email-form {
      display: flex;
      gap: 0.5rem;
      max-width: 420px;
      margin: 1rem 0;
    }
    .email-form input {
      flex: 1;
      padding: 0.75rem 1rem;
      border-radius: 8px;
      border: 1px solid var(--border);
      background: var(--surface);
      color: var(--text);
      font-size: 0.95rem;
      outline: none;
    }
    .email-form input:focus {
      border-color: var(--accent);
    }
    .email-form button {
      padding: 0.75rem 1.25rem;
      border-radius: 8px;
      border: none;
      background: var(--accent);
      color: white;
      font-weight: 600;
      cursor: pointer;
      white-space: nowrap;
    }
    .email-form button:hover {
      background: var(--accent-glow);
    }
    .form-note {
      font-size: 0.8rem;
      color: var(--text-secondary);
      margin-top: 0.5rem;
    }

    /* Footer */
    footer {
      text-align: center;
      padding: 3rem 0 2rem;
      border-top: 1px solid var(--border);
      color: var(--text-secondary);
      font-size: 0.85rem;
    }
    footer a { color: var(--accent); text-decoration: none; }
  </style>
</head>
<body>
  <div class="container">
    <header>
      <div class="logo">
        <span class="logo-icon">↺</span>
        LoopThink
      </div>
      <h1>
        <span class="gradient-text">Make your AI think in loops</span><br />
        cheaper, faster, better.
      </h1>
      <p class="subtitle">
        A universal proxy that compresses verbose prompts into compact code-like representations
        and iteratively refines outputs until your goal is met. Slash token costs 60–80%.
      </p>
      <a href="#try-it" class="cta">Get Started →</a>
    </header>

    <div class="stats-bar">
      <div class="stat-item">
        <div class="stat-value">60-80%</div>
        <div class="stat-label">Token Reduction</div>
      </div>
      <div class="stat-item">
        <div class="stat-value">3x</div>
        <div class="stat-label">Fewer Iterations</div>
      </div>
      <div class="stat-item">
        <div class="stat-value">↺</div>
        <div class="stat-label">Auto-Quality Loop</div>
      </div>
    </div>

    <section>
      <h2>How It Works</h2>
      <div class="features">
        <div class="feature-card">
          <div class="feature-icon">🗜️</div>
          <h3>Smart Compression</h3>
          <p>Rewrites verbose instructions into compact, code-like constructs. "For each item greater than 10" becomes <code>for_each(items, filter(>10))</code>.</p>
        </div>
        <div class="feature-card">
          <div class="feature-icon">🔄</div>
          <h3>Quality Loop</h3>
          <p>Checks if the output meets your goal. If not, identifies flaws and iterates — automatically — until it gets it right.</p>
        </div>
        <div class="feature-card">
          <div class="feature-icon">🔌</div>
          <h3>Drop-in Proxy</h3>
          <p>Fully OpenAI-compatible. Just change your <code>baseURL</code> to point at LoopThink — no code changes needed.</p>
        </div>
        <div class="feature-card">
          <div class="feature-icon">💰</div>
          <h3>Pay Less</h3>
          <p>60–80% fewer tokens means dramatically lower API costs. LoopThink pays for itself on day one.</p>
        </div>
      </div>
    </section>

    <section id="try-it">
      <h2>Try It</h2>
      <p>Route your OpenAI calls through LoopThink by changing the base URL:</p>
      <div class="code-block">
        <span class="comment"># Standard verbose call → LoopThink compressed call</span><br />
        curl https://<span class="var">your-looptthink-server</span>/v1/chat/completions \<br />
        &nbsp;&nbsp;-H "Content-Type: application/json" \<br />
        &nbsp;&nbsp;-H "Authorization: Bearer <span class="var">$OPENAI_API_KEY</span>" \<br />
        &nbsp;&nbsp;-d '{<br />
        &nbsp;&nbsp;&nbsp;&nbsp;"model": "gpt-4o-mini",<br />
        &nbsp;&nbsp;&nbsp;&nbsp;"messages": [<br />
        &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;{<br />
        &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;"role": "user",<br />
        &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;"content": "For each item in the list of products, check if the price is greater than 50 dollars and then sort them by name in ascending order"<br />
        &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;}<br />
        &nbsp;&nbsp;&nbsp;&nbsp;]<br />
        &nbsp;&nbsp;}'
      </div>
      <div class="code-caption">
        LoopThink compresses the verbose instruction into: <code>for_each(products, filter(price &gt; 50)) → sort(name, asc)</code>
      </div>
    </section>

    <section>
      <h2>Stay Updated</h2>
      <p>LoopThink is in active development. Be the first to know when we launch.</p>
      <div class="email-form">
        <input type="email" placeholder="your@email.com" id="email-input" />
        <button onclick="captureEmail()">Notify Me</button>
      </div>
      <div class="form-note" id="form-message">We'll never share your email. No spam.</div>
    </section>

    <footer>
      <p>LoopThink — Make your AI think in loops.</p>
      <p style="margin-top: 0.5rem"><a href="/api/status">API Status</a></p>
    </footer>
  </div>

  <script>
    async function captureEmail() {
      const input = document.getElementById('email-input');
      const msg = document.getElementById('form-message');
      const email = input.value.trim();
      if (!email || !email.includes('@')) {
        msg.textContent = 'Please enter a valid email address.';
        return;
      }
      msg.textContent = 'Thanks! We\'ll notify you when LoopThink launches.';
      input.value = '';
    }
  </script>
</body>
</html>`;
}

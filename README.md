# LoopThink Proxy

**A universal AI agent middleware that compresses verbose instructions into compact, loop-based representations — reducing token consumption by 60–80% while preserving meaning.**

## How It Works

1. **Intercept** — Send any OpenAI-compatible request to the LoopThink proxy instead of the OpenAI API directly.
2. **Compress** — Verbose human instructions are rewritten into compact, structured prompts (fewer tokens, same intent).
3. **Execute** — The compressed prompt is sent to the actual LLM (e.g., GPT-4o-mini).
4. **Check** — The output is verified against the original goal.
5. **Iterate** — If the output doesn't meet the goal, flaws are identified, the prompt is refined, and the loop repeats (up to a configurable max).
6. **Return** — The final polished result is returned in standard OpenAI format — your agent gets back exactly what it expects, just faster and cheaper.

## Quickstart

Point your AI agent or application to the LoopThink proxy instead of the OpenAI API:

```bash
# Instead of: https://api.openai.com/v1
# Use:        http://localhost:3000/v1
```

### cURL Example

```bash
curl -X POST http://localhost:3000/v1/chat/completions \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $OPENAI_API_KEY" \
  -d '{
    "model": "gpt-4o-mini",
    "messages": [
      {"role": "user", "content": "Write a Python script that reads a CSV file and generates a summary report with charts"}
    ]
  }'
```

### OpenAI SDK Integration (JavaScript)

```javascript
import OpenAI from 'openai';

const client = new OpenAI({
  baseURL: 'http://localhost:3000/v1',
  apiKey: process.env.OPENAI_API_KEY,
});

const response = await client.chat.completions.create({
  model: 'gpt-4o-mini',
  messages: [{ role: 'user', content: 'Explain quantum computing in simple terms' }],
});
console.log(response.choices[0].message.content);
```

### OpenAI SDK Integration (Python)

```python
from openai import OpenAI

client = OpenAI(
    base_url="http://localhost:3000/v1",
    api_key=os.environ["OPENAI_API_KEY"],
)

response = client.chat.completions.create(
    model="gpt-4o-mini",
    messages=[{"role": "user", "content": "Explain quantum computing in simple terms"}]
)
print(response.choices[0].message.content)
```

## Environment Variables

| Variable | Required | Default | Description |
|---|---|---|---|
| `OPENAI_API_KEY` | Yes | — | Your OpenAI API key |
| `PORT` | No | `3000` | Server port |
| `OPENAI_MODEL` | No | `gpt-4o-mini` | Model to use for LLM calls |
| `MAX_ITERATIONS` | No | `3` | Maximum refinement iterations per request |
| `LOOPTHINK_AUTH_TOKEN` | No | — | Optional auth token for the proxy itself |

## Business Model

| Tier | Price | Compressions/Month | Features |
|---|---|---|---|
| **Free** | $0 | 1,000 | Basic compression, single model |
| **Starter** | $29/mo | 50,000 | Priority queue, multi-model support |
| **Professional** | $99/mo | 250,000 | Advanced compression, custom models, analytics dashboard |
| **Enterprise** | Custom | Unlimited | Self-hosted/on-prem, SLA, dedicated support, SSO |

## Architecture

```
┌─────────────┐     ┌───────────────┐     ┌─────────────┐
│   Agent     │────▶│  LoopThink    │────▶│   OpenAI    │
│  (Client)   │     │   Proxy       │     │   (LLM)     │
└─────────────┘     │  Port 3000    │     └─────────────┘
                    │               │
                    │ 1. Compress   │
                    │ 2. Execute    │
                    │ 3. Check      │
                    │ 4. Iterate    │
                    │ 5. Return     │
                    └───────────────┘
```

## Deployment

```bash
cd proxy
npm install
OPENAI_API_KEY=sk-... npm run serve
```

## License

MIT
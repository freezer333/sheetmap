// OpenRouter adapter. Any OpenRouter model ID works: the experiment file names it.
// Every adapter returns the shared shape below, so Jev can be added later.
//
//   { model, text, usage: { inputTokens, outputTokens, cachedTokens, reasoningTokens },
//     costUsd, latencyMs, finishReason, provider, responseId, error }

const URL = 'https://openrouter.ai/api/v1/chat/completions';
const RETRY_STATUS = new Set([408, 429, 500, 502, 503, 504]);

export function createOpenRouterAdapter({ apiKey = process.env.OPENROUTER_API_KEY, fetchImpl = fetch } = {}) {
  if (!apiKey) throw new Error('OPENROUTER_API_KEY is not set');

  async function call({ model, system, user, params = {} }) {
    const { jsonMode = true, maxTokens, temperature, timeoutMs = 600_000, transportRetries = 3, extra = {} } = params;
    const body = {
      model,
      messages: [
        { role: 'system', content: system },
        { role: 'user', content: user },
      ],
      usage: { include: true },
      ...extra,
    };
    if (jsonMode) body.response_format = { type: 'json_object' };
    if (maxTokens) body.max_tokens = maxTokens;
    if (temperature !== undefined) body.temperature = temperature;

    const started = Date.now();
    let lastError;
    // Retries cover transport failures only (rate limits, 5xx, timeouts).
    // A model answer is never retried.
    for (let attempt = 0; attempt <= transportRetries; attempt++) {
      if (attempt) await new Promise((r) => setTimeout(r, 2000 * 2 ** attempt));
      try {
        const res = await fetchImpl(URL, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${apiKey}`,
            'Content-Type': 'application/json',
            'X-Title': 'sheetmap',
          },
          body: JSON.stringify(body),
          signal: AbortSignal.timeout(timeoutMs),
        });
        const json = await res.json().catch(() => null);
        if (!res.ok || !json || json.error) {
          lastError = `HTTP ${res.status}: ${JSON.stringify(json?.error ?? json)}`;
          if (RETRY_STATUS.has(res.status)) continue;
          break;
        }
        const choice = json.choices?.[0] ?? {};
        const u = json.usage ?? {};
        return {
          model: json.model ?? model,
          text: choice.message?.content ?? '',
          usage: {
            inputTokens: u.prompt_tokens ?? null,
            outputTokens: u.completion_tokens ?? null,
            cachedTokens: u.prompt_tokens_details?.cached_tokens ?? null,
            reasoningTokens: u.completion_tokens_details?.reasoning_tokens ?? null,
          },
          costUsd: u.cost ?? null,
          latencyMs: Date.now() - started,
          finishReason: choice.finish_reason ?? null,
          provider: json.provider ?? null,
          responseId: json.id ?? null,
          attempts: attempt + 1,
          error: null,
        };
      } catch (err) {
        lastError = String(err?.message ?? err);
      }
    }
    return {
      model, text: null,
      usage: { inputTokens: null, outputTokens: null, cachedTokens: null, reasoningTokens: null },
      costUsd: null, latencyMs: Date.now() - started, finishReason: null, provider: null,
      responseId: null, attempts: transportRetries + 1, error: lastError,
    };
  }

  return { name: 'openrouter', call };
}

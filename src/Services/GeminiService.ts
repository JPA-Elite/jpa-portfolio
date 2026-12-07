import { HTTPStatus } from "@/core/configurations";
import { SITE_AUTHOR } from "@/constants/site";

export const GEMINI_DEFAULT_MODEL = "gemini-3.5-flash-lite";
export const GEMINI_UNRELATED_MARKER = "UNRELATED";
export const GEMINI_API_BASE = "https://generativelanguage.googleapis.com/v1beta/models";

export const GEMINI_FALLBACK_MODELS = [
  "gemini-3.5-flash-lite",
  "gemini-3.7-flash",
  "gemini-3.6-flash",
  "gemini-3.5-flash",
  "gemini-3.1-flash-lite",
];

export const GEMINI_EXHAUSTED_TTL_SECONDS = 3600;
export const GEMINI_DEFAULT_TIMEOUT_SECONDS = 6;
export const GEMINI_TOTAL_BUDGET_SECONDS = 12;
export const GEMINI_MAX_OUTPUT_TOKENS = 220;

function envInt(name: string, defaultValue: number): number {
  const raw = process.env[name];
  if (raw === undefined || raw === null) {
    return defaultValue;
  }
  const parsed = Number.parseInt(raw, 10);
  return Number.isNaN(parsed) ? defaultValue : parsed;
}

export type ChatTurn = { role: string; text: string };

export type GeminiOptions = {
  api_key?: string | null;
  api_keys?: string[] | null;
  model?: string | null;
  timeout?: number | null;
  fallback_models?: string[] | null;
  total_budget?: number | null;
};

export class GeminiService {
  private _api_keys: string[] | null;
  private _model: string | null;
  readonly timeout: number;
  readonly total_budget: number;
  readonly max_output_tokens: number;
  readonly fallback_models: string[];
  private _working_model: string | null = null;
  private _working_key: string | null = null;
  private _exhausted = new Map<string, number>();
  private readonly _exhausted_ttl = GEMINI_EXHAUSTED_TTL_SECONDS;

  constructor(options: GeminiOptions = {}) {
    this._api_keys = options.api_keys ?? null;
    if (options.api_key !== undefined && options.api_key !== null) {
      this._api_keys = [options.api_key];
    }
    this._model = options.model ?? null;
    this.timeout =
      options.timeout ?? envInt("GEMINI_TIMEOUT_SECONDS", GEMINI_DEFAULT_TIMEOUT_SECONDS);
    this.total_budget =
      options.total_budget ?? envInt("GEMINI_TOTAL_BUDGET_SECONDS", GEMINI_TOTAL_BUDGET_SECONDS);
    this.max_output_tokens = envInt("GEMINI_MAX_OUTPUT_TOKENS", GEMINI_MAX_OUTPUT_TOKENS);
    this.fallback_models = [...(options.fallback_models ?? GEMINI_FALLBACK_MODELS)];
  }

  get api_key(): string {
    const keys = this.api_keys;
    return keys.length ? keys[0] : "";
  }

  get api_keys(): string[] {
    if (this._api_keys !== null) {
      return this._api_keys.filter(Boolean);
    }

    const numbered: Array<[number, string]> = [];
    for (const [name, value] of Object.entries(process.env)) {
      const match = name.match(/^GEMINI_API_KEY_(\d+)$/);
      if (match && value) {
        numbered.push([Number.parseInt(match[1], 10), value]);
      }
    }
    numbered.sort((a, b) => a[0] - b[0]);

    const keys = numbered.map(([, value]) => value);
    const primary = process.env.GEMINI_API_KEY ?? "";
    if (primary) {
      keys.unshift(primary);
    }
    return keys;
  }

  get model(): string {
    if (this._model !== null) {
      return this._model;
    }
    return process.env.GEMINI_MODEL || GEMINI_DEFAULT_MODEL;
  }

  is_available(): boolean {
    return this.api_keys.length > 0;
  }

  async answer(
    question: string,
    context: string,
    history: ChatTurn[] | null = null,
    signal: AbortSignal | null = null,
  ): Promise<string | null> {
    if (!this.is_available()) {
      return null;
    }
    if (!(question ?? "").trim()) {
      return null;
    }

    const prompt = this._build_prompt(context, question, history);
    const text = await this._generate(prompt, signal);
    if (!text) {
      return null;
    }

    const trimmed = text.trim();
    if (trimmed.toUpperCase().includes(GEMINI_UNRELATED_MARKER)) {
      return null;
    }
    if (this._is_related_marker(trimmed)) {
      return null;
    }
    return trimmed;
  }

  async *stream_answer(
    question: string,
    context: string,
    history: ChatTurn[] | null = null,
    signal: AbortSignal | null = null,
  ): AsyncGenerator<string> {
    if (!this.is_available()) {
      return;
    }
    if (!(question ?? "").trim()) {
      return;
    }

    const prompt = this._build_prompt(context, question, history);
    let pending: string | null = "";

    for await (const text of this._generate_stream(prompt, signal)) {
      if (!text) {
        continue;
      }
      if (pending === null) {
        yield text;
        continue;
      }
      pending += text;
      if (pending.length < GEMINI_UNRELATED_MARKER.length + 1) {
        continue;
      }
      if (
        pending.toUpperCase().includes(GEMINI_UNRELATED_MARKER) ||
        this._is_related_marker(pending)
      ) {
        return;
      }
      yield pending;
      pending = null;
    }

    if (pending !== null && pending.trim()) {
      if (
        pending.toUpperCase().includes(GEMINI_UNRELATED_MARKER) ||
        this._is_related_marker(pending)
      ) {
        return;
      }
      yield pending;
    }
  }

  _is_related_marker(text: string | null): boolean {
    const normalized = (text ?? "").toLowerCase().replace(/[^a-z]+/g, "");
    return ["related", "unrelated", "notrelated", "notunrelated"].includes(normalized);
  }

  _build_prompt(context: string, question: string, history: ChatTurn[] | null = null): string {
    let history_block = "";
    if (history && history.length) {
      const lines: string[] = [];
      for (const turn of history) {
        const role = turn.role === "user" ? "User" : "Assistant";
        const text = (turn.text ?? "").trim();
        if (text) {
          lines.push(`${role}: ${text}`);
        }
      }
      if (lines.length) {
        history_block = `${lines.join("\n")}\n\n`;
      }
    }

    return (
      `You are the AI assistant inside the chat widget of ${SITE_AUTHOR}'s ` +
      "personal portfolio website, and you speak AS Joshua himself. You answer " +
      "questions about Joshua, his background, skills, projects, experience, " +
      "education, certifications, donations, bookings, and everything shown on the " +
      "public pages of this site.\n\n" +
      "Below is the full content of the site (knowledge base plus live data). " +
      "Use it for everything about Joshua. For questions about the companies " +
      "mentioned in the site content (for example Chronostep, TrustArc, or " +
      "Teleperformance), you may also use your own knowledge about those " +
      "companies.\n\n" +
      `SITE CONTENT:\n${context}\n\n` +
      (history_block ? `CONVERSATION SO FAR:\n${history_block}` : "") +
      "RULES:\n" +
      "- ALWAYS speak in first person as Joshua: use 'I', 'me', 'my', 'mine'. " +
      "Never refer to Joshua by name or with third-person pronouns like 'he', 'him', " +
      `'his', 'Joshua', or '${SITE_AUTHOR}' in your answers.\n` +
      "- Answer ONLY questions related to Joshua, his work, his skills, or this website.\n" +
      "- If the question is NOT related to Joshua or this website (for example weather, " +
      "news, general knowledge, or unrelated coding help), reply with exactly: " +
      `${GEMINI_UNRELATED_MARKER}\n` +
      "- If the site content does not contain the answer, reply with exactly: " +
      `${GEMINI_UNRELATED_MARKER} instead of inventing facts.\n` +
      "- For questions about a company mentioned in the site content (for example " +
      "Chronostep, TrustArc, or Teleperformance) — the company itself, its purpose, " +
      "what it offers, its location, or its services — answer in full detail using " +
      "your own knowledge of that company in addition to the site content, and do " +
      "not reply with UNRELATED.\n" +
      "- If the user's question refers to the previous topic (for example 'how about in " +
      "backend' after frontend), continue that topic instead of treating it as unrelated.\n" +
      "- When sharing a page link, ALWAYS give the full absolute URL as plain text " +
      "(for example https://example.com/donation) using the SITE BASE URL above. Never " +
      "use markdown link syntax or relative paths like /donation.\n" +
      "- Keep answers concise (1-3 sentences), friendly, and use the same language " +
      "as the question when possible. Exception: when asked for full details about " +
      "a company (Chronostep, TrustArc, or Teleperformance), give a thorough, " +
      "detailed answer.\n\n" +
      `USER QUESTION: ${question}`
    );
  }

  _key_chain(): string[] {
    const chain = [...this.api_keys];
    if (this._working_key && chain.includes(this._working_key)) {
      chain.splice(chain.indexOf(this._working_key), 1);
      chain.unshift(this._working_key);
    }
    return chain;
  }

  _model_chain(): string[] {
    const chain = [this.model];
    for (const fallback of this.fallback_models) {
      if (!chain.includes(fallback)) {
        chain.push(fallback);
      }
    }
    if (this._working_model && chain.includes(this._working_model)) {
      chain.splice(chain.indexOf(this._working_model), 1);
      chain.unshift(this._working_model);
    }
    return chain;
  }

  _should_try_next(statusCode: number): boolean {
    return statusCode >= 500 && statusCode < 600;
  }

  _prune_exhausted(): void {
    const now = Date.now() / 1000;
    for (const [combo, recorded_at] of this._exhausted.entries()) {
      if (now - recorded_at > this._exhausted_ttl) {
        this._exhausted.delete(combo);
      }
    }
  }

  _extract_text(payload: Record<string, any>): string | null {
    try {
      const candidates = payload.candidates ?? [];
      if (!candidates.length) {
        return null;
      }
      const parts = candidates[0].content?.parts ?? [];
      const text_parts = parts
        .filter((part: Record<string, any>) => !part.thought && part.text)
        .map((part: Record<string, any>) => part.text);
      const joined = text_parts.join("").trim();
      return joined || null;
    } catch {
      return null;
    }
  }

  async *_iter_sse_text(body: ReadableStream<Uint8Array>): AsyncGenerator<string> {
    const reader = body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";

    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) {
          break;
        }
        buffer += decoder.decode(value, { stream: true });

        const lines = buffer.split(/\r?\n/);
        buffer = lines.pop() ?? "";

        for (const raw of lines) {
          let line = raw.trim();
          if (!line) {
            continue;
          }
          if (line.startsWith("data:")) {
            line = line.slice(5).trim();
          }
          if (!line || line === "[DONE]") {
            continue;
          }

          let payload: Record<string, any>;
          try {
            payload = JSON.parse(line);
          } catch {
            continue;
          }

          const candidates = payload.candidates ?? [];
          if (!candidates.length) {
            continue;
          }
          const parts = candidates[0].content?.parts ?? [];
          for (const part of parts) {
            if (part.thought) {
              continue;
            }
            if (part.text) {
              yield part.text;
            }
          }
        }
      }
    } finally {
      reader.releaseLock();
    }
  }

  _request_signal(signal: AbortSignal | null = null): AbortSignal {
    const timeout = AbortSignal.timeout(this.timeout * 1000);
    return signal ? AbortSignal.any([timeout, signal]) : timeout;
  }

  async *_generate_stream(prompt: string, signal: AbortSignal | null = null): AsyncGenerator<string> {
    const payload = {
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: {
        temperature: 0.4,
        maxOutputTokens: this.max_output_tokens,
        thinkingConfig: { thinkingBudget: 0 },
      },
    };

    this._prune_exhausted();
    const deadline = Date.now() / 1000 + this.total_budget;

    for (const model of this._model_chain()) {
      for (const key of this._key_chain()) {
        if (Date.now() / 1000 >= deadline) {
          return;
        }
        const combo = `${key}::${model}`;
        if (this._exhausted.has(combo)) {
          continue;
        }

        const url = `${GEMINI_API_BASE}/${model}:streamGenerateContent?key=${encodeURIComponent(key)}&alt=sse`;

        let response: Response;
        try {
          response = await fetch(url, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
            signal: this._request_signal(signal),
          });
        } catch {
          if (signal?.aborted) {
            return;
          }
          continue;
        }

        if (response.status === HTTPStatus.OK && response.body) {
          this._working_model = model;
          this._working_key = key;
          let produced = false;
          try {
            for await (const text of this._iter_sse_text(response.body)) {
              produced = true;
              yield text;
            }
          } catch {
            if (produced) {
              return;
            }
          }
          if (produced) {
            return;
          }
          continue;
        }

        if (response.status === HTTPStatus.TOO_MANY_REQUESTS) {
          this._exhausted.set(combo, Date.now() / 1000);
          continue;
        }

        if (response.status >= 400 && response.status < 500) {
          break;
        }

        if (!this._should_try_next(response.status)) {
          return;
        }
      }
    }
  }

  async _generate(prompt: string, signal: AbortSignal | null = null): Promise<string | null> {
    const payload = {
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: {
        temperature: 0.4,
        maxOutputTokens: this.max_output_tokens,
        thinkingConfig: { thinkingBudget: 0 },
      },
    };

    this._prune_exhausted();
    const deadline = Date.now() / 1000 + this.total_budget;

    for (const model of this._model_chain()) {
      for (const key of this._key_chain()) {
        if (Date.now() / 1000 >= deadline) {
          return null;
        }
        const combo = `${key}::${model}`;
        if (this._exhausted.has(combo)) {
          continue;
        }

        const url = `${GEMINI_API_BASE}/${model}:generateContent?key=${encodeURIComponent(key)}`;

        let response: Response;
        try {
          response = await fetch(url, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
            signal: this._request_signal(signal),
          });
        } catch {
          if (signal?.aborted) {
            return null;
          }
          continue;
        }

        if (response.status === HTTPStatus.OK) {
          this._working_model = model;
          this._working_key = key;
          const data = (await response.json()) as Record<string, any>;
          return this._extract_text(data);
        }

        if (response.status === HTTPStatus.TOO_MANY_REQUESTS) {
          this._exhausted.set(combo, Date.now() / 1000);
          continue;
        }

        if (response.status >= 400 && response.status < 500) {
          break;
        }

        if (!this._should_try_next(response.status)) {
          return null;
        }
      }
    }

    return null;
  }
}

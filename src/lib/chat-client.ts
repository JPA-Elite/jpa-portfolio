export type ChatQaItem = {
  question: string;
  display_question?: string;
};

export type ChatResult = { answer?: string } | null;

type ChatStreamEvent = {
  type?: string;
  text?: string;
  result?: ChatResult;
};

export async function fetch_chat_qa(): Promise<ChatQaItem[]> {
  const response = await fetch("/api/profile-config");
  if (!response.ok) {
    throw new Error("Failed to load profile config");
  }
  const data = (await response.json()) as { qaData?: ChatQaItem[] };
  return Array.isArray(data.qaData) ? data.qaData : [];
}

export async function send_chat_message(
  message: string,
  session_id: string,
): Promise<ChatResult> {
  const response = await fetch("/api/chat", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ message, session_id }),
  });
  if (!response.ok) {
    return null;
  }
  return (await response.json()) as ChatResult;
}

export async function stream_chat_message(
  message: string,
  session_id: string,
  on_token: (text: string) => void,
  signal?: AbortSignal,
): Promise<ChatResult> {
  const response = await fetch("/api/chat/stream", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "text/event-stream",
    },
    body: JSON.stringify({ message, session_id }),
    signal,
  });

  if (!response.ok || !response.body || typeof response.body.getReader !== "function") {
    if (signal?.aborted) {
      return null;
    }
    return send_chat_message(message, session_id);
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let result: ChatResult = null;

  const consume = (block: string): void => {
    for (const line of block.split("\n")) {
      if (!line.startsWith("data:")) {
        continue;
      }
      const payload = line.slice(5).trim();
      if (!payload || payload === "[DONE]") {
        continue;
      }
      let event: ChatStreamEvent;
      try {
        event = JSON.parse(payload) as ChatStreamEvent;
      } catch {
        continue;
      }
      if (event.type === "token" && typeof event.text === "string") {
        if (event.text) {
          on_token(event.text);
        }
      } else if (event.type === "final") {
        result = event.result ?? null;
      }
    }
  };

  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) {
        break;
      }
      buffer += decoder.decode(value, { stream: true });
      let index = buffer.indexOf("\n\n");
      while (index !== -1) {
        consume(buffer.slice(0, index));
        buffer = buffer.slice(index + 2);
        index = buffer.indexOf("\n\n");
      }
    }
    buffer += decoder.decode();
    if (buffer.trim()) {
      consume(buffer);
    }
  } catch (error) {
    if (!signal?.aborted) {
      console.error("Chat stream error:", error);
    }
  } finally {
    try {
      reader.releaseLock();
    } catch {
      void 0;
    }
  }

  return result;
}

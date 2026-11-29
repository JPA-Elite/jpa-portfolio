export interface IChatRepository {
    fetchProfileConfig(): Promise<{ qaData?: Array<{ question: string; display_question?: string }> }>;
    sendMessage(message: string, sessionId: string): Promise<{ answer?: string } | null>;
    streamMessage(message: string, sessionId: string, onToken: (text: string) => void, signal?: AbortSignal): Promise<{ answer?: string } | null>;
}

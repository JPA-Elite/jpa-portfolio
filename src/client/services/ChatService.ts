import { ChatRepository } from "../repositories/ChatRepository.js";
import type { IChatRepository } from "../interfaces/IChatRepository.js";

export class ChatService {
    private repository: IChatRepository;

    constructor() {
        this.repository = new ChatRepository();
    }

    async fetchProfileConfig(): Promise<{ qaData?: Array<{ question: string; display_question?: string }> }> {
        try {
            return await this.repository.fetchProfileConfig();
        } catch (error) {
            console.error("ChatService Error:", error);
            throw error;
        }
    }

    async sendMessage(message: string, sessionId: string): Promise<{ answer?: string } | null> {
        try {
            return await this.repository.sendMessage(message, sessionId);
        } catch (error) {
            console.error("ChatService Error:", error);
            throw error;
        }
    }

    async streamMessage(
        message: string,
        sessionId: string,
        onToken: (text: string) => void,
        signal?: AbortSignal
    ): Promise<{ answer?: string } | null> {
        try {
            return await this.repository.streamMessage(message, sessionId, onToken, signal);
        } catch (error) {
            console.error("ChatService Error:", error);
            throw error;
        }
    }
}

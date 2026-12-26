import { Module } from "@nestjs/common";
import { ASSISTANT_CONFIG, readAssistantConfig } from "./application/assistant-config";
import { AssistantService } from "./application/assistant.service";
import { CHAT_MODEL } from "./domain/chat-model.port";
import { RETRIEVAL_REPOSITORY } from "./domain/retrieval-repository.port";
import { GroqChatModel } from "./infrastructure/groq-chat-model";
import { PrismaRetrievalRepository } from "./infrastructure/prisma-retrieval.repository";

@Module({
  providers: [
    AssistantService,
    { provide: ASSISTANT_CONFIG, useFactory: () => readAssistantConfig(process.env) },
    {
      provide: CHAT_MODEL,
      useFactory: (config) => new GroqChatModel(config),
      inject: [ASSISTANT_CONFIG]
    },
    { provide: RETRIEVAL_REPOSITORY, useClass: PrismaRetrievalRepository }
  ],
  exports: [AssistantService]
})
export class AssistantModule {}

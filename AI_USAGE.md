# AI use disclosure

AI tools were used as development assistance during the creation of MovieMate. They supported parts of the planning, implementation, debugging, testing and documentation process. They were not treated as a substitute for understanding or reviewing the application.

## How AI assistance was used

- **Planning and technical explanations:** to discuss the Angular application structure, the content-based recommendation approach, TMDB integration and deployment choices.
- **Implementation assistance:** to help draft or revise selected Angular components, TypeScript services, proxy configuration and tests.
- **Debugging:** to investigate errors, review implementation alternatives and help diagnose the TMDB proxy and Vercel routing behavior.
- **Testing and review:** to help identify edge cases and suggest unit tests for services and recommendation behavior.
- **Documentation:** to help organize the README, development log and explanations of the architecture.

ChatGPT and Codex were used as coding and reasoning assistants during the project. AI-generated suggestions and code were reviewed, adapted and tested against the actual project. The final implementation decisions, integration work and verification remain the responsibility of the project author.

## Important boundaries

AI assistance does not mean that every part of the application was generated automatically. The project was developed and adjusted in stages. The recommendation logic has explicit scoring rules and tests; the TMDB proxy was integrated into the Angular and Vercel setup; and the application behavior was checked through the project's test and build commands.

The repository's Git history should be used to review the committed development checkpoints. This disclosure does not claim that AI usage can be reconstructed completely from commit history.

// The models chosen in docs/decisions/0002-ai-providers.md. `npm run ai:eval` reads these too,
// so the test set always checks what the app ships. Re-run it after changing one.
export const PROOFREAD_MODEL = { id: "claude-haiku-5-5", effort: "low" } as const;
export const TAG_MODEL = { id: "claude-sonnet-5-5", effort: "low" } as const;

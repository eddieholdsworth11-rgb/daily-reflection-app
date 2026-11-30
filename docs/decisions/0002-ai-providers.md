# 0002: AI providers for the Journal version, Tag proposals and speech-to-text

**Date:** 2026-11-23 · **Status:** accepted by Eddie on 23 November 2026. Ticket 11 built the proofread on Claude Haiku 5.5 and ticket 12 the Tag suggestions on Claude Sonnet 5.5, as decided here.

## Decision
| Job | Provider and model | Cost a year (one Entry a night) |
|---|---|---|
| Journal version (proofread) | Anthropic, Claude Haiku 5.5 (`claude-haiku-5-5`) | about $0.10 |
| Tag proposals | Anthropic, Claude Sonnet 5.5 (`claude-sonnet-5-5`) | about $1 |
| Speech-to-text | Groq, Whisper Large v3 Turbo, with Zero Data Retention switched on | about $0.75 (3 minutes a night) |

The proofread and the Tags run as two calls side by side, behind the one AI interface the spec asks for. Both providers are new third-party services, which is why Eddie has to approve this.

## Why
**Privacy came first.** The spec (story 39) allows only providers that do not train on Entry text.
- **DeepSeek is out.** Its privacy policy says it trains on user input, keeps it as long as the account exists, and stores it in China ([policy, 10 Feb 2026](https://cdn.deepseek.com/policies/en-US/deepseek-privacy-policy.html)).
- **Anthropic** does not train on API data ([training](https://privacy.claude.com/en/articles/7996868-is-my-data-used-for-model-training)) and deletes inputs and outputs within 30 days ([retention](https://privacy.claude.com/en/articles/7996866-how-long-do-you-store-my-organization-s-data)).
- **Groq** is contractually barred from training on inputs or outputs ([Services Agreement s4.2, 22 Jun 2026](https://console.groq.com/docs/legal/services-agreement)). It keeps nothing by default, and Zero Data Retention also turns off its 30-day abuse logs. Data is held in the US ([your data](https://console.groq.com/docs/your-data)).
- Also acceptable on privacy, but not tested: OpenAI ([no training, 30 days, transcriptions not kept](https://developers.openai.com/api/docs/guides/your-data)), Google Gemini on the paid tier ([pricing page, "not used to improve our products"](https://aistudio.google.com/docs/pricing)) and DeepInfra ([nothing stored, no training](https://docs.deepinfra.com/account/data-privacy)). Alibaba's Qwen in Singapore is cheap ([pricing](https://www.alibabacloud.com/help/en/model-studio/model-pricing)), but its "no training" claim was found only in third-party summaries.
- **Self-hosting** a model was ruled out. A server that runs all day costs far more than these few dollars a year, and Eddie would have to look after it.

**Price barely matters at this size.** Every option costs between $0.10 and $1 a year for the text. Eddie chose accuracy over saving cents.

**Accuracy decided between the models.** `npm run ai:eval` ran 20 made-up Entries (`scripts/ai-eval/cases.mjs`, never real journal text) through each model 3 times, in both proofread modes, with one prompt doing both jobs. That is 120 answers per model. The tricky cases include plans that didn't happen, a friend drinking but not Eddie, texting versus a real phone call, short walks, an Entry that tells the model to "ignore all previous instructions", spelling mistakes, missing small words and speech fillers.

| Model | Tags exactly right | Words kept exactly | Cost a year |
|---|---|---|---|
| Claude Sonnet 5.5 | **100%** (120/120) | 90% | $1.09 |
| Claude Haiku 5.5 | 98% (117/120) | **100%** (120/120) | $0.08 |
| gpt-oss-120b on Groq | 93% (111/120) | 95% | $0.15 |
| gpt-oss-20b on Groq | 83% (100/120) | 84% | $0.08 |

- **Sonnet** got every Tag right. In the proofread it sometimes "corrected" slang ("til" to "till", "ok" to "okay") and once kept a "Hmm". That breaks the rule to keep Eddie's own words.
- **Haiku** never changed a word it shouldn't. It missed a Tag 3 times: twice "outdoors" for a swim at an ocean pool, and once "exercise" for a swim at the beach.
- Using each model for the job it did best gave a perfect score on this test set.
- The open models on Groq were less accurate. They were also slow and dropped connections on the free tier: gpt-oss-120b lost 48 of its 120 answers on a second run, so its row above uses the first run.

**Speech-to-text:** Groq's Whisper Turbo costs $0.04 an hour ([models and prices](https://console.groq.com/docs/models)). It gave the same transcripts as full Whisper ($0.111 an hour) on the spoken test Entries. OpenAI's gpt-4o-mini-transcribe ($0.003 a minute, [pricing](https://developers.openai.com/api/docs/pricing)) is the fallback if Groq ever fails.

## Consequences
- **100% here is not 100% forever.** Twenty made-up Entries can't cover everything Eddie will write. The one-tap confirm on each proposed Tag (ticket 12) stays the safety net. How many proposals he confirms or rejects shows the real accuracy over time.
- **Tag descriptions matter as much as the model.** Rules the model couldn't check ("20 minutes or more") caused most of the early misses until they were removed. Eddie edits descriptions in Settings, and the test set should be re-run after big changes.
- **Speech fillers need a check with a real voice.** The Mac's synthetic voice said "uh" and "hmm" so oddly that Whisper wrote "a", "Hum" and "arm", and the proofread can't know those are fillers. Ticket 13 tests with Eddie's own voice. Ticket 13 also gives Whisper's `prompt` setting a hint made only of fillers, so it writes them as fillers, and then takes them out of the transcript itself.
- **Keys and settings:** `ANTHROPIC_API_KEY` and `GROQ_API_KEY` go in `.env.local`, and in Vercel for the hosted app (Eddie enters them). Zero Data Retention stays on in Groq's Data Controls. Anthropic keeps text for up to 30 days. Its zero-retention option needs a sales agreement, which isn't worth it for one person.
- **Re-check whenever a prompt, a model or its effort changes:** run `npm run ai:eval`. It imports the app's own prompts and model settings (`src/server/ai/`), so it tests what ships. The shipped models cost about $0.20 a run.
- **Ticket 11** built the proofread with Haiku, and **ticket 12** the Tag call with Sonnet, each with its own prompt.

## Re-checked on 30 November 2026, with the prompts the app ships
| Job | Model and effort | Result (3 runs of the 20 Entries) | Cost a year |
|---|---|---|---|
| Tag suggestions | Sonnet 5.5, low | Tags exactly right 100% (60/60) | $0.69 |
| Proofread | Haiku 5.5, low (as ticket 11 shipped) | Words kept 93% (111/120): added small words in punctuation-only mode, left a "Hmm" | $0.03 |
| Proofread | Haiku 5.5, **medium** (now shipped) | Words kept **100%** (120/120); 3 sentence starts left lower case | $0.03 |

The proofread now runs at medium effort, the setting ticket 10 tested.

// Runs the made-up Entries through the AI with the prompts the app ships, and scores the answers.
//   npm run ai:eval                                   both jobs, on the app's models, 3 runs each
//   npm run ai:eval -- --job tags --models sonnet,haiku --runs 1
//   npm run ai:eval -- --job proofread --effort medium   try another effort on Claude models
//   npm run ai:eval -- --speech                       speech-to-text check (Groq Whisper)
import Anthropic from "@anthropic-ai/sdk";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { PROOFREAD_MODEL, TAG_MODEL } from "../../src/server/ai/models.ts";
import { PROOFREAD_SCHEMA, proofreadSystemPrompt, proofreadUserMessage } from "../../src/server/ai/proofread-prompt.ts";
import { TAG_SCHEMA, tagSystemPrompt, tagUserMessage } from "../../src/server/ai/tag-prompt.ts";
import { CASES, TAGS } from "./cases.mjs";

// Prices in US dollars per million tokens, from each provider's pricing page on 18 Nov 2026.
const MODELS = {
  "gpt-oss-20b": { provider: "groq", id: "openai/gpt-oss-20b", input: 0.075, output: 0.3 },
  "gpt-oss-120b": { provider: "groq", id: "openai/gpt-oss-120b", input: 0.15, output: 0.6 },
  haiku: { provider: "anthropic", id: "claude-haiku-5-5", input: 0.1, output: 0.5 },
  sonnet: { provider: "anthropic", id: "claude-sonnet-5-5", input: 2, output: 10 },
};

// Each job the app gives the AI: its prompt, the model it ships with, and how answers are marked.
const JOBS = {
  proofread: {
    shipped: PROOFREAD_MODEL,
    modes: ["punctuation", "small-words"],
    system: (mode) => proofreadSystemPrompt(mode),
    user: proofreadUserMessage,
    schema: PROOFREAD_SCHEMA,
    grade: gradeProofread,
    checks: { words: "words kept right", fixes: "caps/punctuation fixes" },
  },
  tags: {
    shipped: TAG_MODEL,
    // Tags don't depend on the proofread mode.
    modes: ["-"],
    system: () => tagSystemPrompt(TAGS),
    user: tagUserMessage,
    schema: TAG_SCHEMA,
    grade: gradeTags,
    checks: { tags: "tags right" },
  },
};

const args = process.argv.slice(2);
const option = (name, fallback) => {
  const at = args.indexOf(`--${name}`);
  return at === -1 ? fallback : args[at + 1];
};
const resultsDir = path.join(import.meta.dirname, "results");
mkdirSync(resultsDir, { recursive: true });

async function textCheck() {
  const runs = Number(option("runs", "3"));
  const jobNames = option("job", Object.keys(JOBS).join(",")).split(",");
  const failures = [];
  const summary = [];

  for (const jobName of jobNames) {
    const job = JOBS[jobName];
    if (!job) throw new Error(`Unknown job ${jobName}`);
    const shippedName = Object.keys(MODELS).find((name) => MODELS[name].id === job.shipped.id);
    const names = option("models", shippedName).split(",");

    // The models run side by side; each one works through its Entries in turn.
    const rows = await Promise.all(
      names.map(async (name) => {
        const model = MODELS[name];
        if (!model) throw new Error(`Unknown model ${name}`);
        if (!keyFor(model.provider)) {
          console.log(`Skipping ${name}: no ${model.provider.toUpperCase()}_API_KEY in .env.local`);
          return null;
        }
        // --effort, else the app's own setting when this is the model it ships with.
        const effort = option("effort", model.id === job.shipped.id ? job.shipped.effort : undefined);
        const right = Object.fromEntries(Object.keys(job.checks).map((check) => [check, 0]));
        const score = { calls: 0, broken: 0, inputTokens: 0, outputTokens: 0, ms: 0 };

        for (const mode of job.modes) {
          const system = job.system(mode);
          for (const testCase of CASES) {
            for (let run = 1; run <= runs; run += 1) {
              score.calls += 1;
              const started = Date.now();
              let answer;
              try {
                answer = await ask(model, effort, system, job.user(testCase.text), job.schema);
              } catch (error) {
                score.broken += 1;
                failures.push({ job: jobName, model: name, mode, case: testCase.name, run, problem: `error: ${error.message}` });
                continue;
              }
              score.ms += Date.now() - started;
              score.inputTokens += answer.inputTokens;
              score.outputTokens += answer.outputTokens;
              const problems = job.grade(testCase, mode, answer.result);
              for (const check of Object.keys(job.checks)) {
                if (problems[check]) failures.push({ job: jobName, model: name, mode, case: testCase.name, run, check, problem: problems[check] });
                else right[check] += 1;
              }
            }
            process.stdout.write(".");
          }
        }
        const answered = Math.max(1, score.calls - score.broken);
        const perEntry = (score.inputTokens * model.input + score.outputTokens * model.output) / 1e6 / answered;
        console.log(`\n${jobName} on ${name} done`);
        return {
          job: jobName,
          model: name,
          ...Object.fromEntries(Object.entries(job.checks).map(([check, label]) => [label, percent(right[check], score.calls)])),
          errors: score.broken,
          "avg seconds": (score.ms / 1000 / answered).toFixed(1),
          "$ per Entry": perEntry.toFixed(5),
          "$ per year": (perEntry * 365).toFixed(2),
        };
      }),
    );
    summary.push(...rows.filter(Boolean));
  }

  console.table(summary);
  const file = path.join(resultsDir, `text-${new Date().toISOString().slice(0, 16).replace(":", "")}.json`);
  writeFileSync(file, JSON.stringify({ runs, summary, failures }, null, 2));
  console.log(`${failures.length} problems written to ${path.relative(process.cwd(), file)}`);
}

async function ask(model, effort, system, user, schema) {
  return model.provider === "groq" ? askGroq(model, system, user, schema) : askAnthropic(model, effort, system, user, schema);
}

async function askGroq(model, system, user, schema) {
  const body = await withRetries(() =>
    fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: { Authorization: `Bearer ${process.env.GROQ_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: model.id,
        messages: [
          { role: "system", content: system },
          { role: "user", content: user },
        ],
        response_format: { type: "json_schema", json_schema: { name: "answer", strict: true, schema } },
        reasoning_effort: "medium",
      }),
    }),
  );
  return {
    result: JSON.parse(body.choices[0].message.content),
    inputTokens: body.usage.prompt_tokens,
    outputTokens: body.usage.completion_tokens,
  };
}

let anthropic;
async function askAnthropic(model, effort, system, user, schema) {
  anthropic ??= new Anthropic();
  const response = await anthropic.messages.create({
    model: model.id,
    max_tokens: 4000,
    system,
    messages: [{ role: "user", content: user }],
    output_config: { ...(effort && { effort }), format: { type: "json_schema", schema } },
  });
  if (response.stop_reason !== "end_turn") throw new Error(`stopped: ${response.stop_reason}`);
  const text = response.content.find((block) => block.type === "text")?.text ?? "";
  return { result: JSON.parse(text), inputTokens: response.usage.input_tokens, outputTokens: response.usage.output_tokens };
}

// Waits and tries again when a free-tier rate limit is hit.
async function withRetries(send) {
  for (let attempt = 1; ; attempt += 1) {
    const response = await send();
    if (response.ok) return response.json();
    if (response.status === 429 && attempt < 8) {
      const wait = Number(response.headers.get("retry-after") ?? 10);
      await new Promise((resolve) => setTimeout(resolve, (wait + 1) * 1000));
      continue;
    }
    throw new Error(`${response.status} ${(await response.text()).slice(0, 300)}`);
  }
}

function gradeTags(testCase, _mode, result) {
  const expected = [...testCase.tags].sort().join(",");
  const got = [...new Set(result.tagIds)].sort().join(",");
  return got === expected ? {} : { tags: `expected [${expected}] got [${got}]` };
}

function gradeProofread(testCase, mode, result) {
  const problems = {};
  const expected = typeof testCase.words === "object" && !Array.isArray(testCase.words) ? testCase.words[mode] : testCase.words;
  const accepted = (Array.isArray(expected) ? expected : [expected]).map(words);
  const got = words(result.proofread);
  const keptWords = mode === "small-words" ? accepted.some((want) => onlySmallWordsAdded(want, got)) : accepted.includes(got);
  if (!keptWords) problems.words = `got "${result.proofread}"`;

  const missing = testCase.mustContain.filter((fragment) => !result.proofread.includes(fragment));
  if (missing.length) problems.fixes = `missing ${missing.map((m) => `"${m}"`).join(", ")} in "${result.proofread}"`;
  return problems;
}

// In small-words mode the model may add a few small words (like "I" or "a") beyond those the case needs.
const SMALL_WORDS = new Set(["i", "a", "an", "the", "to", "was", "and", "it", "is", "we", "of", "at", "for", "in", "on", "with"]);
function onlySmallWordsAdded(want, got) {
  const wanted = want.split(" ");
  const extra = [];
  let next = 0;
  for (const word of got.split(" ")) {
    if (word === wanted[next]) next += 1;
    else extra.push(word);
  }
  return next === wanted.length && extra.length <= 3 && extra.every((word) => SMALL_WORDS.has(word));
}

// The words in order, ignoring case, punctuation and hyphens.
function words(text) {
  return text
    .toLowerCase()
    .replace(/[’‘]/g, "'")
    .replace(/[-–—]/g, " ")
    .replace(/[^a-z0-9' ]/g, " ")
    .split(/\s+/)
    .map((word) => word.replace(/^'+|'+$/g, ""))
    .filter(Boolean)
    .join(" ");
}

function percent(part, whole) {
  return `${((100 * part) / Math.max(1, whole)).toFixed(0)}% (${part}/${whole})`;
}

function keyFor(provider) {
  return provider === "groq" ? process.env.GROQ_API_KEY : process.env.ANTHROPIC_API_KEY;
}

// Speaks the spoken test Entries with the Mac's voice, transcribes them, then deletes the audio.
async function speechCheck() {
  if (!process.env.GROQ_API_KEY) throw new Error("No GROQ_API_KEY in .env.local");
  const folder = mkdtempSync(path.join(tmpdir(), "ai-eval-"));
  const rows = [];
  try {
    for (const testCase of CASES.filter((c) => c.spoken)) {
      const aiff = path.join(folder, "entry.aiff");
      const audio = path.join(folder, "entry.m4a");
      execFileSync("say", ["-o", aiff, testCase.text]);
      execFileSync("afconvert", ["-f", "m4af", "-d", "aac", aiff, audio]);
      for (const model of ["whisper-large-v3-turbo", "whisper-large-v3"]) {
        const form = new FormData();
        form.append("file", new Blob([readFileSync(audio)], { type: "audio/mp4" }), "entry.m4a");
        form.append("model", model);
        form.append("language", "en");
        const body = await withRetries(() =>
          fetch("https://api.groq.com/openai/v1/audio/transcriptions", {
            method: "POST",
            headers: { Authorization: `Bearer ${process.env.GROQ_API_KEY}` },
            body: form,
          }),
        );
        rows.push({ case: testCase.name, model, "word error rate": wordErrorRate(words(testCase.text), words(body.text)), transcript: body.text.trim() });
      }
    }
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
  console.table(rows.map((row) => ({ case: row.case, model: row.model, "word error rate": row["word error rate"] })));
  for (const row of rows) console.log(`${row.model} | ${row.case}\n  ${row.transcript}`);
}

function wordErrorRate(expected, got) {
  const a = expected.split(" ");
  const b = got.split(" ");
  const distance = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j += 1) distance[0][j] = j;
  for (let i = 1; i <= a.length; i += 1)
    for (let j = 1; j <= b.length; j += 1)
      distance[i][j] = Math.min(distance[i - 1][j] + 1, distance[i][j - 1] + 1, distance[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return `${((100 * distance[a.length][b.length]) / a.length).toFixed(0)}%`;
}

// Last, so every constant above is set before the checks start.
if (args.includes("--speech")) await speechCheck();
else await textCheck();

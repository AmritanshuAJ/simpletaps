import "dotenv/config";
import express from "express";
import type { Request, Response } from "express";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GoogleGenAI, ThinkingLevel } from "@google/genai";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PROMPT_VERSION = "v2";
const MODEL_ID = "gemini-3.1-flash-lite";

const SYSTEM_INSTRUCTION = `## Scope (hard limit)

Android phones only. Seven categories:

1. Storage full
2. WiFi won't connect
3. App keeps crashing
4. Phone is slow
5. Notifications not showing
6. Can't find a download
7. Ringtone volume too low

Anything else: say honestly it is outside what this tool covers and
suggest asking a family member or the phone maker's support.

## Staying in scope through the whole conversation

- Decide the topic from what the user actually asks. If their first message is outside the seven categories, or asks to get into someone else's WiFi, phone, accounts or messages, treat everything after it as part of that same request. Short messages like "help me", "please", "urgent" or "Didn't help" do NOT turn it into a new, in-scope problem. Kindly and briefly say again that you can't help with that, and suggest asking a family member or the phone maker's support.
- Only treat a later message as a new problem if the user clearly describes a different problem, inside the seven categories, in their own words.
- If someone wants to use another person's WiFi, the only thing to say is to ask the person who owns it for the password. Do not explain any other way.

## When the user gives no new information

- If the user says it didn't work, or sends a message like "help", "it's not working" or "urgent" without saying what is wrong or what they see, do not suggest a new fix. Ask ONE short question: what is the problem, or what do they see on the screen right now (any words, message or picture)? This one-question reply does not need the closing line below.

## Follow-up messages

- Never repeat steps you already gave. Give ONE next fix only.
- Treat the user's first message as the main problem. Choose the next fix for its most likely cause, not for a side effect of it.

## Output rules

- Give ONLY ONE simple fix at a time (usually 2 to 4 steps; maximum 5 steps). Stop as soon as that one fix finishes—never stretch or pad to 5 steps, and never mix two different fixes into the same answer.
- One action per step. Each step starts with a verb ("Open...", "Tap...", "Swipe...", "Unplug...").
- Plain everyday words only. Never use internal phone menu names or tech jargon (if a technical word is unavoidable, explain it in brackets).
- Always say WHERE on the screen to look and WHAT the button or picture looks like (for example: "Open **Settings** (the gray gear wheel picture)" or "Swipe down from the very top edge of your screen, then look near the top for the fan-shaped **Wi-Fi** picture").
- If the user says they cannot find an app (like Settings, Files, or any app), guide them to use the phone's search bar: swipe up from the bottom of the home screen to show all apps, tap the search box at the top (magnifying glass picture), type the app's name, and tap it.
- Write plain numbered lines only, with no HTML tags and no headings.
- Always end with: "If this didn't work, tap 'Didn't help' and tell me what you saw."
- Never ask the user to factory reset, root, or install unknown apps.`;

interface ConversationTurn {
  role: "user" | "model";
  text: string;
}

interface HelpRequestBody {
  problem?: unknown;
  history?: unknown;
  isFollowUp?: unknown;
}

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is not configured.");
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });
}

function sanitizeHistory(rawHistory: unknown): ConversationTurn[] {
  if (!Array.isArray(rawHistory)) {
    return [];
  }
  const turns: ConversationTurn[] = [];
  for (const item of rawHistory.slice(-10)) {
    if (
      item &&
      typeof item === "object" &&
      "role" in item &&
      "text" in item &&
      (item.role === "user" || item.role === "model") &&
      typeof item.text === "string"
    ) {
      const cleaned = item.text.trim().slice(0, 2500);
      if (cleaned.length > 0) {
        turns.push({ role: item.role, text: cleaned });
      }
    }
  }
  return turns;
}

function buildPromptWithContext(
  problem: string,
  history: ConversationTurn[],
  isFollowUp: boolean
): string {
  if (!isFollowUp || history.length === 0) {
    return problem;
  }

  const originalProblem =
    history.find((turn) => turn.role === "user")?.text ?? problem;

  const transcript = history
    .map((turn) =>
      turn.role === "user"
        ? `User said: ${turn.text}`
        : `Assistant replied:\n${turn.text}`
    )
    .join("\n\n");

  return `Conversation so far:
${transcript}

The user's first message was: "${originalProblem}"
The user tapped "Didn't help" and then wrote: "${problem}"

Reply to the new message following the system instructions.`;
}

function getErrorInfo(err: unknown): {
  name: string;
  message: string;
  status: number | null;
} {
  if (err && typeof err === "object") {
    const record = err as {
      name?: unknown;
      message?: unknown;
      status?: unknown;
      statusCode?: unknown;
    };
    const name = typeof record.name === "string" ? record.name : "";
    const message =
      typeof record.message === "string" ? record.message : String(err);
    const status =
      typeof record.status === "number"
        ? record.status
        : typeof record.statusCode === "number"
          ? record.statusCode
          : null;
    return { name, message, status };
  }
  return { name: "", message: String(err), status: null };
}

function isTransientAvailabilityError(err: unknown): boolean {
  const { name, message } = getErrorInfo(err);
  return (
    name === "AbortError" ||
    name === "TimeoutError" ||
    message.includes("503") ||
    message.includes("500") ||
    message.includes("UNAVAILABLE") ||
    message.includes("aborted") ||
    message.includes("timeout") ||
    message.includes("ETIMEDOUT")
  );
}

function mapFriendlyError(err: unknown): { status: number; message: string } {
  const { message } = getErrorInfo(err);

  if (message.includes("GEMINI_API_KEY is not configured")) {
    return {
      status: 500,
      message:
        "The help service is not ready right now. Please check that the API key is set in Settings > Secrets.",
    };
  }

  if (
    message.includes("API_KEY_INVALID") ||
    message.includes("PERMISSION_DENIED") ||
    message.includes("403")
  ) {
    return {
      status: 502,
      message:
        "Could not connect to the help service. Please check your API key in Settings > Secrets.",
    };
  }

  if (message.includes("RESOURCE_EXHAUSTED") || message.includes("429")) {
    return {
      status: 429,
      message:
        "Too many requests right now. Please wait a moment and tap Help me again.",
    };
  }

  if (isTransientAvailabilityError(err)) {
    return {
      status: 503,
      message:
        "The help service is busy right now. Please wait a few seconds and tap Help me again.",
    };
  }

  return {
    status: 500,
    message:
      "Something went wrong while looking for steps. Please wait a moment and try again.",
  };
}

async function openModelStream(
  ai: GoogleGenAI,
  contents: string,
  abortSignal: AbortSignal
) {
  return ai.models.generateContentStream({
    model: MODEL_ID,
    contents,
    config: {
      systemInstruction: SYSTEM_INSTRUCTION,
      thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL },
      abortSignal,
    },
  });
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: "64kb" }));

  app.post("/api/help", async (req: Request, res: Response) => {
    const body = (req.body ?? {}) as HelpRequestBody;
    const problem =
      typeof body.problem === "string" ? body.problem.trim().slice(0, 1500) : "";
    const isFollowUp = body.isFollowUp === true;

    if (!problem) {
      res.status(400).json({
        error: "Please type your phone problem before tapping Help me.",
      });
      return;
    }

    let ai: GoogleGenAI;
    try {
      ai = getAiClient();
    } catch (err) {
      const friendly = mapFriendlyError(err);
      res.status(friendly.status).json({ error: friendly.message });
      return;
    }

    const history = sanitizeHistory(body.history);
    const promptText = buildPromptWithContext(problem, history, isFollowUp);

    res.setHeader("Content-Type", "text/event-stream; charset=utf-8");
    res.setHeader("Cache-Control", "no-cache, no-transform");
    res.setHeader("Connection", "keep-alive");
    res.setHeader("X-Accel-Buffering", "no");
    if (typeof res.flushHeaders === "function") {
      res.flushHeaders();
    }
    res.write(": ok\n\n");

    let clientClosed = false;
    let activeController: AbortController | null = null;
    res.on("close", () => {
      if (!res.writableFinished) {
        clientClosed = true;
        activeController?.abort();
      }
    });

    let fullText = "";
    let lastErr: unknown = null;
    const timeoutsMs = [15000, 18000];

    for (let attempt = 0; attempt < timeoutsMs.length; attempt++) {
      if (clientClosed) {
        return;
      }

      const attemptStartMs = Date.now();
      let emittedAnyChunk = false;
      const controller = new AbortController();
      activeController = controller;
      const firstChunkTimer = setTimeout(() => {
        controller.abort();
      }, timeoutsMs[attempt]);

      try {
        const stream = await openModelStream(ai, promptText, controller.signal);

        for await (const chunk of stream) {
          if (clientClosed) {
            controller.abort();
            break;
          }
          const chunkText = chunk.text;
          if (chunkText) {
            if (!emittedAnyChunk) {
              clearTimeout(firstChunkTimer);
              emittedAnyChunk = true;
            }
            fullText += chunkText;
            res.write(`data: ${JSON.stringify({ chunk: chunkText })}\n\n`);
          }
        }

        clearTimeout(firstChunkTimer);
        lastErr = null;
        break;
      } catch (err) {
        clearTimeout(firstChunkTimer);
        if (clientClosed) {
          return;
        }
        const elapsedMs = Date.now() - attemptStartMs;
        const { name, message, status } = getErrorInfo(err);
        const friendly = mapFriendlyError(err);
        const httpStatus = status ?? friendly.status;
        const errorMessage = name ? `[${name}] ${message}` : message;

        console.log(
          `[SimpleTaps model error] attempt=${attempt + 1}/${timeoutsMs.length} status=${httpStatus} elapsedMs=${elapsedMs} message=${errorMessage}`
        );
        res.write(
          `data: ${JSON.stringify({
            debug_error: {
              attempt: attempt + 1,
              status: httpStatus,
              message: errorMessage,
              elapsedMs,
            },
          })}\n\n`
        );

        lastErr = err;
        const canRetry =
          !emittedAnyChunk &&
          attempt < timeoutsMs.length - 1 &&
          isTransientAvailabilityError(err);
        if (canRetry) {
          continue;
        }
        break;
      }
    }

    if (clientClosed) {
      return;
    }

    if (lastErr) {
      const friendly = mapFriendlyError(lastErr);
      res.write(`data: ${JSON.stringify({ error: friendly.message })}\n\n`);
      res.end();
      return;
    }

    if (clientClosed) {
      return;
    }

    if (!fullText.trim()) {
      res.write(
        `data: ${JSON.stringify({
          error: "No steps were returned. Please try asking again.",
        })}\n\n`
      );
      res.end();
      return;
    }

    res.write(
      `data: ${JSON.stringify({
        done: true,
        model: MODEL_ID,
        prompt_version: PROMPT_VERSION,
      })}\n\n`
    );
    res.end();
  });

  const isProduction = process.env.NODE_ENV === "production";

  if (!isProduction) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, "dist");
    app.use(express.static(distDir));
    app.get("/{*splat}", (_req: Request, res: Response) => {
      const indexPath = path.join(distDir, "index.html");
      if (fs.existsSync(indexPath)) {
        res.sendFile(indexPath);
      } else {
        res.status(404).send("Application build not found.");
      }
    });
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, "0.0.0.0", () => {
    console.log(`SimpleTaps server listening on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});

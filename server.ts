import "dotenv/config";
import express from "express";
import type { Request, Response } from "express";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GoogleGenAI, ThinkingLevel } from "@google/genai";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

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
        : `Steps already given:\n${turn.text}`
    )
    .join("\n\n");

  return `Here is the conversation so far:
${transcript}

Now the user tapped "Didn't help" and reported: "${problem}"

Original problem to keep in mind: "${originalProblem}"
Keep all parts of the original problem connected. If Wi-Fi still has an X or is not connected, videos or other apps cannot load because there is no internet—focus on fixing the internet/Wi-Fi connection (such as restarting the Wi-Fi box, toggling Airplane mode, or switching to mobile data) rather than blaming the video app. If the user says they cannot find an app on their screen, tell them to swipe up from the bottom of the home screen, tap the search box at the top (magnifying glass picture), and type the app's name to find and open it. Do not repeat steps already given. Reply with ONE next fix only (2 to 4 short plain-text steps; max 5), explaining where each button or picture is on the screen and what it looks like.`;
}

function getErrorInfo(err: unknown): { name: string; message: string } {
  if (err instanceof Error) {
    return { name: err.name, message: err.message };
  }
  return { name: "", message: String(err) };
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

function shouldRetryOrFallback(err: unknown): boolean {
  const { message } = getErrorInfo(err);
  return (
    isTransientAvailabilityError(err) ||
    message.includes("429") ||
    message.includes("RESOURCE_EXHAUSTED")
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
  model: "gemini-4-hydrogen" | "gemini-3.1-flash-lite",
  thinkingLevel: ThinkingLevel,
  abortSignal: AbortSignal
) {
  return ai.models.generateContentStream({
    model,
    contents,
    config: {
      systemInstruction: SYSTEM_INSTRUCTION,
      thinkingConfig: { thinkingLevel },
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
    res.on("close", () => {
      if (!res.writableFinished) {
        clientClosed = true;
      }
    });

    const attempts: Array<{
      model: "gemini-4-hydrogen" | "gemini-3.1-flash-lite";
      thinkingLevel: ThinkingLevel;
      firstChunkTimeoutMs: number;
      delayBeforeMs: number;
    }> = [
      {
        model: "gemini-4-hydrogen",
        thinkingLevel: ThinkingLevel.LOW,
        firstChunkTimeoutMs: 4000,
        delayBeforeMs: 0,
      },
      {
        model: "gemini-3.1-flash-lite",
        thinkingLevel: ThinkingLevel.MINIMAL,
        firstChunkTimeoutMs: 8000,
        delayBeforeMs: 0,
      },
      {
        model: "gemini-3.1-flash-lite",
        thinkingLevel: ThinkingLevel.MINIMAL,
        firstChunkTimeoutMs: 10000,
        delayBeforeMs: 600,
      },
    ];

    let fullText = "";
    let lastError: unknown = null;
    let usedModel = "";

    for (let i = 0; i < attempts.length; i++) {
      if (clientClosed) {
        break;
      }
      const attempt = attempts[i];
      if (attempt.delayBeforeMs > 0) {
        await new Promise((resolve) =>
          setTimeout(resolve, attempt.delayBeforeMs)
        );
      }
      if (clientClosed) {
        break;
      }

      let emittedAnyChunk = false;
      const controller = new AbortController();
      const firstChunkTimer = setTimeout(() => {
        controller.abort();
      }, attempt.firstChunkTimeoutMs);

      try {
        const stream = await openModelStream(
          ai,
          promptText,
          attempt.model,
          attempt.thinkingLevel,
          controller.signal
        );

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
        usedModel = attempt.model;
        lastError = null;
        break;
      } catch (err) {
        clearTimeout(firstChunkTimer);
        lastError = err;
        const { name, message } = getErrorInfo(err);
        console.warn(
          `Attempt ${i + 1} (${attempt.model}) failed [${name}]:`,
          message
        );

        if (
          emittedAnyChunk ||
          !shouldRetryOrFallback(err) ||
          i === attempts.length - 1
        ) {
          break;
        }
      }
    }

    if (clientClosed) {
      return;
    }

    if (lastError) {
      const friendly = mapFriendlyError(lastError);
      res.write(`data: ${JSON.stringify({ error: friendly.message })}\n\n`);
      res.end();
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

    res.write(`data: ${JSON.stringify({ done: true, model: usedModel })}\n\n`);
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

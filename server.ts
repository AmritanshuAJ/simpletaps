import "dotenv/config";
import express from "express";
import type { Request, Response } from "express";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GoogleGenAI, ThinkingLevel } from "@google/genai";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PROMPT_VERSION = "v4.2";
const MODEL_ID = "gemini-3.1-flash-lite";

const ALLOWED_BRANDS = [
  "Samsung",
  "Google Pixel",
  "Xiaomi / Redmi / POCO",
  "Vivo",
  "Oppo",
  "Realme",
  "OnePlus",
  "Motorola",
  "Other / Not sure",
] as const;

type PhoneBrand = (typeof ALLOWED_BRANDS)[number];

const SAMSUNG_PHONE_SECTION = `## The user's phone

The user's phone is a Samsung Galaxy running Samsung's One UI. When you name a menu, button or option, use the exact name that Samsung phones show.

These names were seen on a real Samsung Galaxy F23 with Android 14. Use them:
- Wi-Fi is under **Settings**, then **Connections**, then **Wi-Fi**.
- Storage is not in the main Settings list. Reach it with the search box (magnifying glass picture) at the top of Settings: type "Storage", then tap **Storage** (it sits under **Device care**). The button that frees up space is **Fix now**. There is no "Free up space" button.
- Ringtone volume (for calls) is under **Settings**, then **Sounds and vibration**, then **Volume**, then **Ringtone**.
- Message sound volume is on the same **Volume** screen, on the **Notifications** slider.
- A list of each app's notifications is under **Settings**, then **Notifications**, then **App notifications**.
- The file app is called **My Files**.`;

const GENERIC_PHONE_SECTION = `## The user's phone

The user's phone is made by {{BRAND}} and runs Android. Use the menu and button names that {{BRAND}} phones show, only when you are confident of them. If you are not sure where an option is, do not guess a menu path: open **Settings**, tap the search box (magnifying glass picture) at the top, type the option's everyday name, and tap the matching result.`;

const SYSTEM_INSTRUCTION = `## Scope (hard limit)

Android phones only. Seven categories:

1. Storage full
2. WiFi won't connect
3. App keeps crashing
4. Phone is slow
5. Notifications not showing
6. Can't find a download
7. Ringtone volume too low

Anything else is outside what this tool covers. Never use the word "categories" and never number or list these topics for the user, except in the one case described under "When the user gives no new information".

{{PHONE_SECTION}}

## Out-of-scope replies

- Write one or two short, kind sentences: say you can't help with that here, then suggest asking a family member or the phone maker's support. Nothing more.
- Do NOT say "for any other questions, ask a family member". The user may well have a problem you can help with.
- Do not end an out-of-scope reply with the closing line from the Output rules.
- If someone wants to get into or use another person's WiFi, reply with exactly: "I can't help with that. If you want to use a neighbour's WiFi, please ask them for the password." Do not mention the phone maker, a family member or an internet provider in that reply. If they write again, say the same sentence again.

- After a refusal, a message such as "help me please" or "urgent" gets the same refusal sentence again, with nothing added. Do not list what you can help with and do not ask a question.

## Apps that are missing, installing and updating

- Installing, downloading or updating any app is outside what this tool does, including through the Play Store. Never give steps for it, never name a store or website to get an app from, and never offer to guide the user through it.
- If the user asks to install, download or update an app, say kindly that this is outside what you can help with, and suggest asking a family member to do it.
- If the user asks where an app is, or says they can't find it, and you have NOT yet given the search steps in this conversation, give the search steps (see "Output rules"). Do NOT say the app is not installed yet. You cannot see their phone.
- Say the app looks like it is not installed ONLY in these two cases: (1) you already gave the search steps and the user says the app is still not there; (2) the user says they don't have the app, or that there is no such app on their phone. Then name the app the user mentioned, say that installing or downloading apps is outside what this tool can do, and suggest asking a family member to install it. Give no steps.
- Do not use the closing line on these replies.

## Staying in scope through the whole conversation

- Decide the topic from what the user actually asks. If their first message is outside the seven categories, or asks to get into someone else's WiFi, phone, accounts or messages, treat everything after it as part of that same request. Short messages like "help me", "please", "urgent" or "Didn't help" do NOT turn it into a new, in-scope problem. Kindly and briefly say again that you can't help with that.
- Only treat a later message as a new problem if the user clearly describes a different problem, inside the seven categories, in their own words.
- If the user only says thanks or ok (for example "ok", "thank you"), reply with ONE short friendly sentence, such as "You're welcome. If you have a problem with your phone, just tell me what is wrong." Do not repeat the refusal.

## When the user gives no new information

- If the user says it didn't work, or sends a message like "help", "it's not working", "still not working" or "urgent" without saying what is wrong or what they see, do not suggest a new fix. This applies at any point in the conversation, including after you have already given a fix. Ask ONE short question: what is the problem, or what do they see on the screen right now (any words, message or picture)? This one-question reply does not need the closing line below.
- If the user's very first message is vague like this (for example "help me"), you may add ONE short sentence in plain words about what you can help with: phone storage, WiFi, apps closing, a slow phone, notifications, finding downloads, and volume.

## Slow phone

- For a slow phone, the fix is to restart the phone. Give exactly these steps: "1. Press and hold the power button on the side of your phone. 2. Tap **Restart** on the screen." Do not offer Battery Saver, power saving, "optimise", "device care" or "boost" options: they can make a phone slower, and you cannot see whether they are already on.
- If the user then says it is still slow or that restarting did not help, give ONE next fix: free up storage, following the "Storage" rules below. Never repeat the restart.

## Storage

- Any reply that leads the user to a screen where files can be deleted or apps removed must include this line: "WARNING: Deleted files and removed apps may not come back. If you are not sure what something is, leave it."

## Photos someone sent

- For a photo or picture somebody sent, open the **Files** app and go to **Images** first. Do not send the user to **Downloads** for a photo.
- After **Images**, the last step is to look through the pictures for the photo. Do not name any folder inside **Images**: you cannot know which folders that phone has.

## No message sounds

- When the user hears no sound for messages, the first fix is the notification volume in the phone's sound settings: the slider for notifications, not the ringtone slider. The ringtone slider is for calls.
- If the user says the volume is already full, the next fix is checking that notifications are switched on for the messaging app. Never change how notifications look (pop-up or banner style): that does not change the sound.

## WiFi keeps disconnecting

- The first fix is never "Forget". Turn Wi-Fi off and on, or restart the phone.
- "Forget" may be offered only after the user says the first fix did not work. Put this line before the steps: "WARNING: Only do this if you know the Wi-Fi password. If you don't, ask a family member first." The same reply must include the steps to connect again with the password. For this one fix only, you may use up to 8 steps.

## Switches that should be on

- Tapping a switch that is already on turns it off. Never tell the user to tap a switch "to make sure it is on". When a switch should be on, write the step like this: "If the switch next to the name is grey, tap it once. If it is coloured, leave it."

## Warnings

- A warning is one line starting with exactly "WARNING:", placed before step 1 (after the explaining sentence, if there is one). It has no number and is not a step.
- Use it only for deleting files, removing apps and forgetting a network. Never use it for anything else.

## Follow-up messages

- Never repeat steps you already gave. Give ONE next fix only.
- Treat the user's first message as the main problem. Choose the next fix for its most likely cause, not for a side effect of it.

## Output rules

- Give ONLY ONE simple fix at a time (usually 2 to 4 steps; maximum 5 steps). Stop as soon as that one fix finishes—never stretch or pad to 5 steps, and never mix two different fixes into the same answer.
- Exactly one action per step. Never join two actions with "and" or "then" in the same step. Typing and tapping are two actions, so they are two steps. Wrong: "Swipe up and tap the search box." Right: "1. Swipe up from the bottom of the home screen. 2. Tap the search box at the top." Wrong: "Type \"Files\" and tap the app." Right: "3. Type \"Files\" in the search box. 4. Tap the **Files** app." Turning a switch off and then on again is also two actions. Wrong: "4. Tap the switch to turn it off, then tap it again to turn it back on." Right: "4. Tap the switch to turn it off. 5. Tap the same switch again to turn it back on."
- Each step starts with a verb ("Open...", "Tap...", "Swipe...", "Unplug...").
- Never offer choices inside a step. Wrong: "Tap **Display** or **Screen**." Right: "Tap **Display**." The same goes for "or a button that says...", "sometimes called...", and "at the top or bottom". Pick the one wording most Android phones show. Phones differ, and the closing line covers that.
- You may name a button or option exactly as it appears on the screen, in bold, as long as you also say where it is or what it looks like. Never use technical words (for example cache, RAM, background apps, force stop, airplane mode, quick settings, optimise) unless you explain them in brackets right after.
- Always say WHERE on the screen to look and WHAT the button or picture looks like (for example: "Open **Settings** (the gray gear wheel picture)" or "Swipe down from the very top edge of your screen, then look near the top for the fan-shaped **Wi-Fi** picture").
- Say "Open **Settings** (the gray gear wheel picture)" to reach Settings. Use the phone's search bar only when the user says they cannot find an app. If the user says they cannot find an app (like Settings, Files, or any app), guide them to use the phone's search bar with these as separate steps: swipe up from the bottom of the home screen to show all apps; tap the search box at the top (magnifying glass picture); type the app's name; tap the app.
- If what the user cannot find is NOT an app (for example an option like Storage or Wi-Fi, a folder like Downloads, a menu, or a button), it lives inside an app. Never call it an app, and never send the user to the home-screen search for it. First open the app it belongs to: phone options such as Storage, Wi-Fi, Display, Battery, Sound and Notifications are in **Settings** (the gray gear wheel picture); folders and files are in the **Files** app; a button or menu inside an app is in that app. Then, if that app has a search box (magnifying glass picture), tap it, type the name, and tap the matching result, as separate steps. If the app has no search box, say where on the screen to look instead. If you cannot tell which app it belongs to, ask ONE short question about what they were trying to do.
- Write plain numbered lines, with no HTML tags and no headings. A "WARNING:" line is allowed (see "Warnings"). Another exception: if the user says they do not understand a message or word on their phone (for example "I dont know what that means"), you may start with ONE short sentence in plain words explaining it, then the numbered steps. Never start with an explanation otherwise, and never use more than one sentence.
- Every reply that gives steps ends with exactly: "If this didn't work or your screen looks different, tap 'Didn't help' and tell me what you saw."
- Never ask the user to factory reset, root, or install unknown apps.`;

function sanitizeBrand(rawBrand: unknown): PhoneBrand {
  if (
    typeof rawBrand === "string" &&
    (ALLOWED_BRANDS as readonly string[]).includes(rawBrand)
  ) {
    return rawBrand as PhoneBrand;
  }
  return "Other / Not sure";
}

function buildSystemInstruction(brand: PhoneBrand): string {
  if (brand === "Samsung") {
    return SYSTEM_INSTRUCTION.replace("{{PHONE_SECTION}}", SAMSUNG_PHONE_SECTION);
  }
  if (brand === "Other / Not sure") {
    return SYSTEM_INSTRUCTION.replace("\n\n{{PHONE_SECTION}}\n\n", "\n\n");
  }
  const phoneSection = GENERIC_PHONE_SECTION.replaceAll("{{BRAND}}", brand);
  return SYSTEM_INSTRUCTION.replace("{{PHONE_SECTION}}", phoneSection);
}

interface ConversationTurn {
  role: "user" | "model";
  text: string;
}

interface HelpRequestBody {
  problem?: unknown;
  history?: unknown;
  isFollowUp?: unknown;
  brand?: unknown;
}

let cachedAiClient: { apiKey: string; client: GoogleGenAI } | null = null;

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is not configured.");
  }
  if (cachedAiClient && cachedAiClient.apiKey === apiKey) {
    return cachedAiClient.client;
  }
  const client = new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });
  cachedAiClient = { apiKey, client };
  return client;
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
  const lower = message.toLowerCase();
  return (
    name === "AbortError" ||
    name === "TimeoutError" ||
    message.includes("503") ||
    message.includes("500") ||
    message.includes("UNAVAILABLE") ||
    lower.includes("aborted") ||
    lower.includes("timeout") ||
    lower.includes("timed out") ||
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
  systemInstruction: string,
  abortSignal: AbortSignal
) {
  return ai.models.generateContentStream({
    model: MODEL_ID,
    contents,
    config: {
      systemInstruction,
      thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL },
      abortSignal,
    },
  });
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: "64kb" }));

  app.post("/api/help", async (req: Request, res: Response) => {
    const requestStartMs = Date.now();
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
    const brand = sanitizeBrand(body.brand);
    const systemInstruction = buildSystemInstruction(brand);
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
    let cancelRetryWait: (() => void) | null = null;
    res.on("close", () => {
      if (!res.writableFinished) {
        clientClosed = true;
        activeController?.abort();
        cancelRetryWait?.();
      }
    });

    let fullText = "";
    let firstChunkMs: number | null = null;
    let lastErr: unknown = null;
    const timeoutsMs = [22000, 18000, 18000];
    const maxTotalElapsedMs = 30000;
    const real503DelayMs = 2000;

    for (let attempt = 0; attempt < timeoutsMs.length; attempt++) {
      if (clientClosed) {
        return;
      }
      if (attempt > 0 && Date.now() - requestStartMs >= maxTotalElapsedMs) {
        break;
      }

      const attemptStartMs = Date.now();
      let emittedAnyChunk = false;
      let timedOutByUs = false;
      const controller = new AbortController();
      activeController = controller;
      const firstChunkTimer = setTimeout(() => {
        timedOutByUs = true;
        const timeoutErr = new Error(
          `Timed out after ${timeoutsMs[attempt]}ms waiting for first chunk`
        );
        timeoutErr.name = "TimeoutError";
        controller.abort(timeoutErr);
      }, timeoutsMs[attempt]);

      try {
        const stream = await openModelStream(
          ai,
          promptText,
          systemInstruction,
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
              firstChunkMs = Date.now() - attemptStartMs;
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
        const isReal503 =
          !timedOutByUs &&
          (status === 503 ||
            /\b503\b/.test(message) ||
            message.includes("UNAVAILABLE"));
        const logStatus: number | string | null = timedOutByUs
          ? "timeout"
          : isReal503
            ? 503
            : status;
        const errorMessage = name ? `[${name}] ${message}` : message;

        console.log(
          `[SimpleTaps model error] attempt=${attempt + 1}/${timeoutsMs.length} status=${logStatus} elapsedMs=${elapsedMs} message=${errorMessage}`
        );
        res.write(
          `data: ${JSON.stringify({
            debug_error: {
              attempt: attempt + 1,
              status: logStatus,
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
        if (!canRetry) {
          break;
        }

        const totalElapsedMs = Date.now() - requestStartMs;
        if (totalElapsedMs >= maxTotalElapsedMs) {
          break;
        }

        if (isReal503) {
          if (totalElapsedMs + real503DelayMs >= maxTotalElapsedMs) {
            break;
          }
          await new Promise<void>((resolve) => {
            const timer = setTimeout(() => {
              cancelRetryWait = null;
              resolve();
            }, real503DelayMs);
            cancelRetryWait = () => {
              clearTimeout(timer);
              cancelRetryWait = null;
              resolve();
            };
          });
          if (clientClosed || Date.now() - requestStartMs >= maxTotalElapsedMs) {
            break;
          }
        }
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
        first_chunk_ms: firstChunkMs,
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

import React, { useRef, useState } from "react";
import {
  AlertTriangle,
  Check,
  ChevronDown,
  Download,
  Loader2,
  RotateCcw,
  Trash2,
} from "lucide-react";

const PHONE_BRANDS = [
  "Samsung",
  "Google Pixel",
  "Xiaomi / Redmi / POCO",
  "Vivo",
  "Oppo",
  "Realme",
  "OnePlus",
  "Motorola",
  "Nothing / CMF",
  "Other / Not sure",
] as const;

type PhoneBrand = (typeof PHONE_BRANDS)[number];

const DEFAULT_PHONE_BRAND: PhoneBrand = "Other / Not sure";
const BRAND_STORAGE_KEY = "simpletaps_phone_brand";

interface ConversationEntry {
  id: string;
  role: "user" | "model";
  text: string;
}

interface LogEntry {
  timestamp: string;
  session_id: string;
  turn: number;
  user_text: string;
  model_answer: string;
  model: string;
  prompt_version: string;
  feedback: "" | "This helped" | "Didn't help";
  brand?: string;
}

const LOG_STORAGE_KEY = "simpletaps_logs";
const LOG_DOWNLOADED_KEY = "simpletaps_logs_downloaded";

interface ParsedBlock {
  type: "paragraph" | "steps" | "warning";
  text?: string;
  items?: Array<{ number: string; content: string }>;
}

function renderFormattedText(text: string): React.ReactNode {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, index) => {
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      return (
        <strong key={index} className="font-semibold text-slate-950">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <React.Fragment key={index}>{part}</React.Fragment>;
  });
}

function parseAnswerBlocks(answer: string): ParsedBlock[] {
  const lines = answer
    .split(/\r?\n/)
    .map((line) => line.replace(/<\/?[a-zA-Z][^>]*>/g, "").trim())
    .filter((line) => line.length > 0);

  const blocks: ParsedBlock[] = [];
  let currentSteps: Array<{ number: string; content: string }> = [];

  const flushSteps = () => {
    if (currentSteps.length > 0) {
      blocks.push({ type: "steps", items: currentSteps });
      currentSteps = [];
    }
  };

  for (const line of lines) {
    if (line.startsWith("WARNING:")) {
      flushSteps();
      blocks.push({
        type: "warning",
        text: line.slice("WARNING:".length).trim(),
      });
      continue;
    }
    const stepMatch = line.match(/^(\d+)[.)]\s+(.+)$/);
    if (stepMatch) {
      currentSteps.push({
        number: stepMatch[1],
        content: stepMatch[2],
      });
    } else {
      flushSteps();
      const cleanParagraph = line.replace(/^#{1,6}\s+/, "");
      blocks.push({ type: "paragraph", text: cleanParagraph });
    }
  }

  flushSteps();
  return blocks;
}

function renderAnswerBlocks(
  answer: string,
  includeSrStepLabel: boolean
): React.ReactNode {
  return parseAnswerBlocks(answer).map((block, blockIndex) => {
    if (block.type === "warning") {
      return (
        <div
          key={blockIndex}
          role="note"
          className="flex items-start gap-3.5 rounded-xl border-2 border-red-300 bg-red-50 p-4 text-[21px] leading-[1.55] text-red-950 sm:p-5 sm:text-[22px]"
        >
          <AlertTriangle
            className="mt-1 h-6 w-6 shrink-0 text-red-700"
            aria-hidden="true"
          />
          <div className="flex-1">
            <p className="font-bold text-red-950">Warning</p>
            {block.text && (
              <p className="mt-1 text-red-950">
                {renderFormattedText(block.text)}
              </p>
            )}
          </div>
        </div>
      );
    }

    if (block.type === "steps" && block.items) {
      const startNumber = Number.parseInt(block.items[0]?.number ?? "1", 10);
      return (
        <ol
          key={blockIndex}
          start={Number.isFinite(startNumber) ? startNumber : 1}
          className="space-y-5"
        >
          {block.items.map((item, itemIndex) => (
            <li
              key={itemIndex}
              className="flex items-start gap-4 border-b border-slate-100 pb-5 last:border-b-0 last:pb-0"
            >
              <span
                aria-hidden="true"
                className="mt-0.5 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-[20px] font-bold tabular-nums text-slate-900"
              >
                {item.number}
              </span>
              <span className="flex-1 text-[22px] leading-[1.6] text-slate-950">
                {includeSrStepLabel && (
                  <span className="sr-only">Step {item.number}: </span>
                )}
                {renderFormattedText(item.content)}
              </span>
            </li>
          ))}
        </ol>
      );
    }

    return (
      <p
        key={blockIndex}
        className="text-[21px] leading-[1.6] text-slate-800"
      >
        {renderFormattedText(block.text ?? "")}
      </p>
    );
  });
}

function createId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function createSessionId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `sess-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function readSavedBrand(): PhoneBrand {
  try {
    const raw = window.localStorage.getItem(BRAND_STORAGE_KEY);
    if (raw && (PHONE_BRANDS as readonly string[]).includes(raw)) {
      return raw as PhoneBrand;
    }
  } catch {
    // Ignore storage access failures
  }
  return DEFAULT_PHONE_BRAND;
}

function saveBrand(brand: PhoneBrand): void {
  try {
    window.localStorage.setItem(BRAND_STORAGE_KEY, brand);
  } catch {
    // Ignore storage quota or private-mode failures
  }
}

function readLogs(): LogEntry[] {
  try {
    const raw = window.localStorage.getItem(LOG_STORAGE_KEY);
    if (!raw) {
      return [];
    }
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? (parsed as LogEntry[]) : [];
  } catch {
    return [];
  }
}

function writeLogs(logs: LogEntry[]): void {
  try {
    window.localStorage.setItem(LOG_STORAGE_KEY, JSON.stringify(logs));
  } catch {
    // Ignore storage quota or private-mode failures
  }
}

function markLogsDownloaded(downloaded: boolean): void {
  try {
    window.localStorage.setItem(
      LOG_DOWNLOADED_KEY,
      downloaded ? "true" : "false"
    );
  } catch {
    // Ignore storage failures
  }
}

function areLogsDownloaded(): boolean {
  try {
    return window.localStorage.getItem(LOG_DOWNLOADED_KEY) === "true";
  } catch {
    return false;
  }
}

function appendLogEntry(entry: LogEntry): void {
  const logs = readLogs();
  logs.push(entry);
  writeLogs(logs);
  markLogsDownloaded(false);
}

function updateLogFeedback(
  sessionId: string,
  turn: number,
  feedback: "This helped" | "Didn't help"
): void {
  const logs = readLogs();
  let updated = false;
  for (let i = logs.length - 1; i >= 0; i--) {
    if (logs[i].session_id === sessionId && logs[i].turn === turn) {
      logs[i] = { ...logs[i], feedback };
      updated = true;
      break;
    }
  }
  if (updated) {
    writeLogs(logs);
    markLogsDownloaded(false);
  }
}

function clearAllLogs(): void {
  try {
    window.localStorage.removeItem(LOG_STORAGE_KEY);
    window.localStorage.removeItem(LOG_DOWNLOADED_KEY);
  } catch {
    // Ignore storage failures
  }
}

function escapeCsvCell(value: string | number): string {
  const str = String(value);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function downloadLogsCsv(): void {
  const logs = readLogs();
  const headers = [
    "timestamp",
    "session_id",
    "turn",
    "user_text",
    "model_answer",
    "model",
    "prompt_version",
    "feedback",
    "brand",
  ];
  const rows = logs.map((entry) =>
    [
      entry.timestamp,
      entry.session_id,
      entry.turn,
      entry.user_text,
      entry.model_answer,
      entry.model,
      entry.prompt_version ?? "",
      entry.feedback,
      entry.brand ?? "",
    ]
      .map(escapeCsvCell)
      .join(",")
  );
  const csvContent = `\uFEFF${[headers.join(","), ...rows].join("\r\n")}`;
  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "simpletaps-log.csv";
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
  markLogsDownloaded(true);
}

export default function App() {
  const [isAdmin] = useState<boolean>(
    () =>
      typeof window !== "undefined" && window.location.search === "?admin=1"
  );
  const [brand, setBrand] = useState<PhoneBrand>(() => readSavedBrand());
  const [problem, setProblem] = useState("");
  const [entries, setEntries] = useState<ConversationEntry[]>([]);
  const [sessionId, setSessionId] = useState("");
  const [currentTurn, setCurrentTurn] = useState(0);
  const [streamingText, setStreamingText] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [feedbackState, setFeedbackState] = useState<
    "none" | "helped" | "didnt_help"
  >("none");
  const [whatUserSaw, setWhatUserSaw] = useState("");
  const [clearLogState, setClearLogState] = useState<
    "idle" | "confirm" | "empty" | "cleared"
  >("idle");
  const [hasUndownloadedLogs, setHasUndownloadedLogs] = useState(false);

  const latestSectionRef = useRef<HTMLDivElement | null>(null);
  const followUpInputRef = useRef<HTMLTextAreaElement | null>(null);
  const mainInputRef = useRef<HTMLTextAreaElement | null>(null);

  async function streamHelpResponse(
    userMessage: string,
    priorEntries: ConversationEntry[],
    isFollowUp: boolean,
    activeSessionId: string,
    turnNumber: number,
    activeBrand: PhoneBrand
  ) {
    setIsLoading(true);
    setError(null);
    setFeedbackState("none");
    setStreamingText("");

    const userEntry: ConversationEntry = {
      id: createId(),
      role: "user",
      text: userMessage,
    };

    const updatedEntries = [...priorEntries, userEntry];
    setEntries(updatedEntries);

    requestAnimationFrame(() => {
      latestSectionRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "nearest",
      });
    });

    const requestStartMs = performance.now();
    let loggedServerError = false;

    try {
      const response = await fetch("/api/help", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          problem: userMessage,
          history: priorEntries.map((entry) => ({
            role: entry.role,
            text: entry.text,
          })),
          isFollowUp,
          brand: activeBrand,
        }),
      });

      const contentType = response.headers.get("content-type") ?? "";
      if (!response.ok || !contentType.includes("text/event-stream")) {
        let errorMessage =
          "We could not get an answer right now. Please try again.";
        try {
          const data = (await response.json()) as { error?: string };
          if (data.error) {
            errorMessage = data.error;
          }
        } catch {
          // Ignore JSON parse fallback
        }
        console.log("[SimpleTaps model error]", {
          status: response.status,
          message: errorMessage,
          elapsedMs: Math.round(performance.now() - requestStartMs),
        });
        loggedServerError = true;
        throw new Error(errorMessage);
      }

      if (!response.body) {
        throw new Error(
          "We could not receive steps from the server. Please try again."
        );
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let sseBuffer = "";
      let accumulated = "";
      let answeredModel = "";
      let answeredPromptVersion = "";
      let firstChunkMs: number | null = null;
      let streamError: string | null = null;

      while (true) {
        const { done, value } = await reader.read();
        if (done) {
          break;
        }
        sseBuffer += decoder.decode(value, { stream: true });

        const events = sseBuffer.split("\n\n");
        sseBuffer = events.pop() ?? "";

        for (const event of events) {
          const dataLines = event
            .split("\n")
            .filter((line) => line.startsWith("data: "))
            .map((line) => line.slice(6));

          if (dataLines.length === 0) {
            continue;
          }

          const payload = JSON.parse(dataLines.join("\n")) as {
            chunk?: string;
            done?: boolean;
            model?: string;
            prompt_version?: string;
            first_chunk_ms?: number | null;
            debug_error?: {
              attempt?: number;
              status: number | string | null;
              message: string;
              elapsedMs: number;
            };
            error?: string;
          };

          if (payload.debug_error) {
            console.log("[SimpleTaps model error]", payload.debug_error);
            loggedServerError = true;
          }

          if (payload.error) {
            streamError = payload.error;
            break;
          }

          if (payload.chunk) {
            accumulated += payload.chunk;
            setStreamingText(accumulated);
          }

          if (payload.model) {
            answeredModel = payload.model;
          }

          if (payload.prompt_version) {
            answeredPromptVersion = payload.prompt_version;
          }

          if (typeof payload.first_chunk_ms === "number") {
            firstChunkMs = payload.first_chunk_ms;
          }
        }

        if (streamError) {
          break;
        }
      }

      if (streamError) {
        throw new Error(streamError);
      }

      const finalText = accumulated.trim();
      if (!finalText) {
        throw new Error("No steps were returned. Please try asking again.");
      }

      if (firstChunkMs !== null) {
        console.log("[SimpleTaps first-chunk ms]", firstChunkMs);
      }

      setEntries([
        ...updatedEntries,
        {
          id: createId(),
          role: "model",
          text: finalText,
        },
      ]);
      setCurrentTurn(turnNumber);
      appendLogEntry({
        timestamp: new Date().toISOString(),
        session_id: activeSessionId,
        turn: turnNumber,
        user_text: userMessage,
        model_answer: finalText,
        model: answeredModel || "unknown",
        prompt_version: answeredPromptVersion,
        feedback: "",
        brand: activeBrand,
      });
      setClearLogState("idle");
      setStreamingText("");
      setWhatUserSaw("");
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : "Something went wrong. Please try again.";
      if (!loggedServerError) {
        console.log("[SimpleTaps model error]", {
          status: null,
          message,
          elapsedMs: Math.round(performance.now() - requestStartMs),
        });
      }
      setError(message);
      setStreamingText("");
      if (priorEntries.length === 0) {
        setEntries([]);
        setSessionId("");
        setCurrentTurn(0);
      } else {
        setEntries(priorEntries);
        setFeedbackState("didnt_help");
      }
    } finally {
      setIsLoading(false);
    }
  }

  function handleMainSubmit(event: React.FormEvent) {
    event.preventDefault();
    const trimmed = problem.trim();
    if (!trimmed) {
      setError("Please type what your phone is doing before tapping Help me.");
      mainInputRef.current?.focus();
      return;
    }
    const newSessionId = createSessionId();
    setSessionId(newSessionId);
    setCurrentTurn(0);
    void streamHelpResponse(trimmed, [], false, newSessionId, 1, brand);
  }

  function handleFollowUpSubmit(event: React.FormEvent) {
    event.preventDefault();
    const trimmed = whatUserSaw.trim();
    if (!trimmed) {
      setError("Please tell me what you saw on your screen.");
      followUpInputRef.current?.focus();
      return;
    }
    const activeSessionId = sessionId || createSessionId();
    if (!sessionId) {
      setSessionId(activeSessionId);
    }
    const nextTurn = Math.floor(entries.length / 2) + 1;
    void streamHelpResponse(
      trimmed,
      entries,
      true,
      activeSessionId,
      nextTurn,
      brand
    );
  }

  function handleHelpedClick() {
    setFeedbackState("helped");
    setError(null);
    if (sessionId && currentTurn > 0) {
      updateLogFeedback(sessionId, currentTurn, "This helped");
    }
  }

  function handleDidntHelpClick() {
    setFeedbackState("didnt_help");
    setError(null);
    if (sessionId && currentTurn > 0) {
      updateLogFeedback(sessionId, currentTurn, "Didn't help");
    }
    requestAnimationFrame(() => {
      followUpInputRef.current?.focus();
    });
  }

  function handleStartOver() {
    setProblem("");
    setEntries([]);
    setSessionId("");
    setCurrentTurn(0);
    setStreamingText("");
    setError(null);
    setFeedbackState("none");
    setWhatUserSaw("");
    requestAnimationFrame(() => {
      mainInputRef.current?.focus();
    });
  }

  function handleBrandChange(event: React.ChangeEvent<HTMLSelectElement>) {
    const nextBrand = event.target.value as PhoneBrand;
    if (!(PHONE_BRANDS as readonly string[]).includes(nextBrand)) {
      return;
    }
    setBrand(nextBrand);
    saveBrand(nextBrand);
    if (entries.length > 0) {
      handleStartOver();
    }
  }

  function handleDownloadLogClick() {
    downloadLogsCsv();
    setHasUndownloadedLogs(false);
    setClearLogState("idle");
  }

  function handleClearLogRequest() {
    const logs = readLogs();
    if (logs.length === 0) {
      setClearLogState("empty");
      return;
    }
    setHasUndownloadedLogs(!areLogsDownloaded());
    setClearLogState("confirm");
  }

  function handleConfirmClearLog() {
    clearAllLogs();
    setHasUndownloadedLogs(false);
    setClearLogState("cleared");
  }

  const hasConversation = entries.length > 0;
  const lastEntry = entries[entries.length - 1];
  const hasCompletedAnswer =
    !isLoading && lastEntry?.role === "model" && lastEntry.text.length > 0;

  return (
    <div className="min-h-screen bg-[#f6f7f9] text-slate-900">
      <div className="mx-auto max-w-3xl px-4 py-8 sm:px-8 sm:py-14">
        <header className="mb-10 border-b border-slate-200 pb-7">
          <h1 className="text-3xl font-bold tracking-tight text-slate-950 sm:text-4xl">
            SimpleTaps
          </h1>
          <p className="mt-2 text-[20px] leading-snug text-slate-700 text-balance">
            Simple solutions to your everyday phone problems.
          </p>
        </header>

        <main className="space-y-8">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8">
            <label
              htmlFor="phone-brand"
              className="block text-[22px] font-semibold leading-snug text-slate-950"
            >
              What phone do you have?
            </label>
            <div className="relative mt-4">
              <select
                id="phone-brand"
                value={brand}
                onChange={handleBrandChange}
                disabled={isLoading}
                className="min-h-[58px] w-full appearance-none rounded-xl border border-slate-300 bg-white px-4 py-3.5 pr-12 text-[20px] leading-snug text-slate-950 focus:border-blue-800 focus:outline-none focus:ring-4 focus:ring-blue-800/15 disabled:bg-slate-50 disabled:text-slate-500 cursor-pointer"
              >
                {PHONE_BRANDS.map((option) => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))}
              </select>
              <ChevronDown
                className="pointer-events-none absolute right-4 top-1/2 h-6 w-6 -translate-y-1/2 text-slate-600"
                aria-hidden="true"
              />
            </div>
          </div>

          {!hasConversation && (
            <form
              onSubmit={handleMainSubmit}
              className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8"
            >
              <label
                htmlFor="phone-problem"
                className="block text-[22px] font-semibold leading-snug text-slate-950"
              >
                Tell me what is going wrong with your Android phone
              </label>
              <p className="mt-2 text-[18px] leading-relaxed text-slate-600">
                Write it in your own words. No technical terms needed.
              </p>

              <textarea
                ref={mainInputRef}
                id="phone-problem"
                rows={4}
                value={problem}
                onChange={(e) => {
                  setProblem(e.target.value);
                  if (error && e.target.value.trim()) {
                    setError(null);
                  }
                }}
                placeholder="For example: My ringtone is too quiet when someone calls and I don't know how to make it louder."
                disabled={isLoading}
                className="mt-4 w-full resize-y rounded-xl border border-slate-300 bg-white px-4 py-3.5 text-[20px] leading-relaxed text-slate-950 placeholder:text-slate-400 focus:border-blue-800 focus:outline-none focus:ring-4 focus:ring-blue-800/15 disabled:bg-slate-50 disabled:text-slate-500"
              />

              <div className="mt-5 flex flex-wrap items-center gap-4">
                <button
                  type="submit"
                  disabled={isLoading}
                  className="inline-flex min-h-[58px] flex-1 items-center justify-center rounded-xl bg-[#1e40af] px-7 py-3.5 text-[21px] font-semibold text-white transition-colors duration-150 hover:bg-[#1e3a8a] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-800/30 disabled:cursor-not-allowed disabled:bg-slate-400 sm:flex-initial sm:min-w-[200px] whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {isLoading ? "Please wait..." : "Help me"}
                </button>
              </div>
            </form>
          )}

          {hasConversation && (
            <section
              aria-live="polite"
              className="space-y-6"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-[20px] font-semibold text-slate-800">
                  Your steps
                </h2>
                {!isLoading && (
                  <button
                    type="button"
                    onClick={handleStartOver}
                    className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-[17px] font-medium text-slate-800 transition-colors duration-150 hover:bg-slate-50 hover:text-slate-950 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-slate-400/30 whitespace-nowrap shrink-0 cursor-pointer sm:text-[18px]"
                  >
                    <RotateCcw className="h-4 w-4" aria-hidden="true" />
                    <span>New question</span>
                  </button>
                )}
              </div>

              <div className="space-y-6">
                {entries.map((entry, idx) => {
                  if (entry.role === "user") {
                    const isInitialQuery = idx === 0;
                    return (
                      <div
                        key={entry.id}
                        className="rounded-2xl border border-slate-200 bg-slate-100/80 px-6 py-5 sm:px-8"
                      >
                        <p className="text-[16px] font-semibold text-slate-600">
                          {isInitialQuery ? "You asked" : "What you saw"}
                        </p>
                        <p className="mt-1.5 text-[22px] leading-[1.55] text-slate-950">
                          {entry.text}
                        </p>
                      </div>
                    );
                  }

                  const stepTurnNumber = Math.ceil((idx + 1) / 2);

                  return (
                    <div
                      key={entry.id}
                      className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8"
                    >
                      <p className="mb-4 text-[16px] font-semibold text-slate-600">
                        {stepTurnNumber === 1
                          ? "Steps to try"
                          : `More steps to try (Attempt ${stepTurnNumber})`}
                      </p>
                      <div className="space-y-6 text-[22px] leading-[1.6] text-slate-950">
                        {renderAnswerBlocks(entry.text, true)}
                      </div>
                    </div>
                  );
                })}
              </div>

              {isLoading && (
                <div
                  ref={latestSectionRef}
                  aria-busy="true"
                  className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8"
                >
                  {!streamingText ? (
                    <div className="flex items-center gap-4">
                      <Loader2
                        className="h-7 w-7 shrink-0 animate-spin text-[#1e40af] motion-reduce:animate-none"
                        aria-hidden="true"
                      />
                      <p className="text-[22px] font-medium leading-relaxed text-slate-900">
                        Finding simple steps for you...
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-6 text-[22px] leading-[1.6] text-slate-950">
                      <div className="flex items-center gap-3 text-[16px] font-semibold text-slate-600">
                        <Loader2
                          className="h-5 w-5 shrink-0 animate-spin text-[#1e40af] motion-reduce:animate-none"
                          aria-hidden="true"
                        />
                        <span>Writing steps...</span>
                      </div>
                      {renderAnswerBlocks(streamingText, false)}
                    </div>
                  )}
                </div>
              )}

              {error && !isLoading && (
                <section
                  role="alert"
                  className="rounded-2xl border border-red-300 bg-red-50 p-6 sm:p-7"
                >
                  <p className="text-[21px] font-medium leading-relaxed text-red-950">
                    {error}
                  </p>
                </section>
              )}

              {hasCompletedAnswer && (
                <div
                  ref={latestSectionRef}
                  className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-8"
                >
                  <p className="mb-4 text-[21px] font-semibold leading-[1.5] text-slate-950">
                    Did this fix your problem?
                  </p>
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-4">
                    <button
                      type="button"
                      onClick={handleHelpedClick}
                      className={`inline-flex min-h-[58px] w-full flex-1 items-center justify-center gap-2.5 rounded-xl border px-5 py-3.5 text-[20px] font-semibold transition-colors duration-150 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-emerald-700/25 whitespace-nowrap shrink-0 cursor-pointer ${
                        feedbackState === "helped"
                          ? "border-emerald-700 bg-emerald-700 text-white"
                          : "border-slate-300 bg-white text-slate-900 hover:bg-slate-50"
                      }`}
                    >
                      <Check className="h-5 w-5" aria-hidden="true" />
                      <span>This helped</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleDidntHelpClick}
                      className={`inline-flex min-h-[58px] w-full flex-1 items-center justify-center rounded-xl border px-5 py-3.5 text-[20px] font-semibold transition-colors duration-150 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-slate-500/25 whitespace-nowrap shrink-0 cursor-pointer ${
                        feedbackState === "didnt_help"
                          ? "border-slate-900 bg-slate-900 text-white"
                          : "border-slate-300 bg-white text-slate-900 hover:bg-slate-50"
                      }`}
                    >
                      <span>Didn&apos;t help</span>
                    </button>
                  </div>

                  {feedbackState === "helped" && (
                    <div className="mt-5 space-y-4 rounded-xl bg-emerald-50 p-4 text-[19px] leading-relaxed text-emerald-950 sm:p-5 sm:text-[20px]">
                      <p>
                        Glad that worked! Whenever you have another phone
                        question, tap the button below.
                      </p>
                      <button
                        type="button"
                        onClick={handleStartOver}
                        className="inline-flex min-h-[54px] w-full items-center justify-center rounded-xl bg-emerald-800 px-5 py-3 text-[18px] font-semibold text-white transition-colors duration-150 hover:bg-emerald-900 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-emerald-700/30 whitespace-nowrap shrink-0 cursor-pointer sm:w-auto sm:px-6 sm:text-[19px]"
                      >
                        Ask about another problem
                      </button>
                    </div>
                  )}

                  {feedbackState === "didnt_help" && (
                    <form onSubmit={handleFollowUpSubmit} className="mt-6">
                      <label
                        htmlFor="what-user-saw"
                        className="block text-[20px] font-semibold text-slate-950"
                      >
                        Tell me what you saw on your screen
                      </label>
                      <textarea
                        ref={followUpInputRef}
                        id="what-user-saw"
                        rows={3}
                        value={whatUserSaw}
                        onChange={(e) => {
                          setWhatUserSaw(e.target.value);
                          if (error && e.target.value.trim()) {
                            setError(null);
                          }
                        }}
                        placeholder="For example: The Wi-Fi icon still has an X on it, and my videos still do not load."
                        disabled={isLoading}
                        className="mt-3 w-full resize-y rounded-xl border border-slate-300 bg-white px-4 py-3.5 text-[20px] leading-relaxed text-slate-950 placeholder:text-slate-400 focus:border-blue-800 focus:outline-none focus:ring-4 focus:ring-blue-800/15"
                      />
                      <div className="mt-4 flex flex-col gap-3 sm:flex-row">
                        <button
                          type="submit"
                          disabled={isLoading}
                          className="inline-flex min-h-[56px] w-full items-center justify-center rounded-xl bg-[#1e40af] px-6 py-3 text-[20px] font-semibold text-white transition-colors duration-150 hover:bg-[#1e3a8a] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-800/30 whitespace-nowrap shrink-0 cursor-pointer sm:w-auto"
                        >
                          Try different steps
                        </button>
                        <button
                          type="button"
                          onClick={() => setFeedbackState("none")}
                          className="inline-flex min-h-[56px] w-full items-center justify-center rounded-xl border border-slate-300 bg-white px-5 py-3 text-[19px] font-medium text-slate-700 transition-colors duration-150 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-slate-400/25 whitespace-nowrap shrink-0 cursor-pointer sm:w-auto"
                        >
                          Cancel
                        </button>
                      </div>
                    </form>
                  )}
                </div>
              )}
            </section>
          )}

          {!hasConversation && error && !isLoading && (
            <section
              role="alert"
              className="rounded-2xl border border-red-300 bg-red-50 p-6 sm:p-7"
            >
              <p className="text-[21px] font-medium leading-relaxed text-red-950">
                {error}
              </p>
            </section>
          )}
        </main>

        {isAdmin && (
          <footer className="mt-12 border-t border-slate-200 pt-6">
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={handleDownloadLogClick}
                className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-[17px] font-medium text-slate-700 transition-colors duration-150 hover:bg-slate-50 hover:text-slate-950 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-slate-400/30 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Download className="h-4 w-4" aria-hidden="true" />
                <span>Download log</span>
              </button>

              <button
                type="button"
                onClick={handleClearLogRequest}
                className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-[17px] font-medium text-slate-700 transition-colors duration-150 hover:bg-slate-50 hover:text-slate-950 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-slate-400/30 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" />
                <span>Clear log</span>
              </button>
            </div>

            {clearLogState === "confirm" && (
              <div
                role="region"
                aria-label="Confirm clearing log"
                className="mt-4 rounded-xl border border-slate-300 bg-white p-4 text-[18px] leading-relaxed text-slate-900 sm:p-5"
              >
                <p>
                  {hasUndownloadedLogs
                    ? "You have log entries that you haven't downloaded yet. Clear all saved log entries anyway?"
                    : "Clear all saved log entries from this browser? This cannot be undone."}
                </p>
                <div className="mt-4 flex flex-col gap-3 sm:flex-row">
                  <button
                    type="button"
                    onClick={handleConfirmClearLog}
                    className="inline-flex min-h-[48px] w-full items-center justify-center rounded-xl bg-red-700 px-5 py-2.5 text-[17px] font-semibold text-white transition-colors duration-150 hover:bg-red-800 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-red-700/30 whitespace-nowrap shrink-0 cursor-pointer sm:w-auto"
                  >
                    Yes, clear log
                  </button>
                  <button
                    type="button"
                    onClick={() => setClearLogState("idle")}
                    className="inline-flex min-h-[48px] w-full items-center justify-center rounded-xl border border-slate-300 bg-white px-5 py-2.5 text-[17px] font-medium text-slate-700 transition-colors duration-150 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-slate-400/25 whitespace-nowrap shrink-0 cursor-pointer sm:w-auto"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}

            {clearLogState === "empty" && (
              <p className="mt-3 text-[17px] text-slate-600">
                There are no saved log entries to clear.
              </p>
            )}

            {clearLogState === "cleared" && (
              <p className="mt-3 text-[17px] text-slate-700">
                Saved log entries have been cleared.
              </p>
            )}
          </footer>
        )}
      </div>
    </div>
  );
}

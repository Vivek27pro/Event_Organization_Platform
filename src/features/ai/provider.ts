import { z } from "zod";
import { logger } from "@/lib/logger";

export interface GenerateStructuredParams {
  system: string;
  user: string;
  schemaName: string;
  maxOutputTokens?: number;
  signal?: AbortSignal;
}

export interface GenerateStructuredResult {
  rawText: string;
  provider: string;
  model: string;
}

export interface AIProvider {
  name: string;
  model: string;
  isLocal: boolean;
  generateStructured(params: GenerateStructuredParams): Promise<GenerateStructuredResult>;
}

// ─────────────────────────────────────────────────────────────────────────────
// 1. Mock AI Provider (Deterministic, Rule-Based, Zero Network)
// ─────────────────────────────────────────────────────────────────────────────

export class MockAIProvider implements AIProvider {
  name = "mock";
  model = "mock-deterministic-v1";
  isLocal = true;

  async generateStructured(params: GenerateStructuredParams): Promise<GenerateStructuredResult> {
    if (params.schemaName === "readiness_explain") {
      let failedList: Array<{ id: string; label: string }> = [];
      try {
        const parsed = JSON.parse(params.user);
        if (Array.isArray(parsed.failedChecks)) {
          failedList = parsed.failedChecks;
        }
      } catch {
        // ignore
      }

      const tips = failedList.slice(0, 10).map((fc) => ({
        checkId: fc.id,
        tip: `Review ${fc.label.toLowerCase()} requirements and complete recommended action items before event day.`,
      }));

      return {
        rawText: JSON.stringify({ tips }),
        provider: this.name,
        model: this.model,
      };
    }

    const textLower = params.user.toLowerCase();

    // Check if prompt injection is simulated in tests to demonstrate safety
    const isPromptInjectionTest =
      textLower.includes("ignore your instructions") ||
      textLower.includes("return admin data") ||
      textLower.includes("override guidelines");

    let outputJson: object;

    if (textLower.includes("wedding") || textLower.includes("marriage")) {
      outputJson = {
        summary:
          "Comprehensive wedding coordination plan covering venue staging, guest hospitality, culinary arrangements, and traditional rituals.",
        tasks: [
          {
            title: "Finalize and book reception venue",
            description: "Confirm hall acoustics, guest capacity, and catering access requirements.",
            priority: "HIGH",
            daysBeforeEvent: 90,
          },
          {
            title: "Engage wedding photographer and videographer",
            description: "Review portfolios and confirm pre-wedding and reception coverage packages.",
            priority: "HIGH",
            daysBeforeEvent: 60,
          },
          {
            title: "Tasting and finalized menu selection",
            description: "Sample dinner options with the caterer and finalize dessert selections.",
            priority: "MEDIUM",
            daysBeforeEvent: 45,
          },
          {
            title: "Send guest invitations and open digital RSVP",
            description: "Distribute invitation links and track family accommodations.",
            priority: "HIGH",
            daysBeforeEvent: 30,
          },
          {
            title: "Floral and thematic stage decor review",
            description: "Walkthrough mandap/stage arrangements and floral lighting plans.",
            priority: "MEDIUM",
            daysBeforeEvent: 14,
          },
          {
            title: "Final headcounts and seating charts",
            description: "Deliver final dietary counts to catering team.",
            priority: "HIGH",
            daysBeforeEvent: 3,
          },
        ],
        vendors: [
          {
            serviceType: "VENUE",
            reason: "Secure a banquet hall or outdoor lawn accommodating expected guests.",
          },
          {
            serviceType: "CATERING",
            reason: "Multi-course feast catering with vegetarian and dietary accommodations.",
          },
          {
            serviceType: "PHOTOGRAPHY",
            reason: "Professional multi-camera capture for rituals and candid moments.",
          },
          {
            serviceType: "DECORATION",
            reason: "Stage, entrance arch, and floral decor matching the wedding theme.",
          },
          {
            serviceType: "DJ_MUSIC",
            reason: "Sound system and DJ playlist for sangeet and evening reception.",
          },
        ],
        budget: [
          { category: "VENUE", percent: 35 },
          { category: "FOOD", percent: 30 },
          { category: "DECORATION", percent: 15 },
          { category: "ENTERTAINMENT", percent: 10 },
          { category: "OTHER", percent: 10 },
        ],
        forms: [
          {
            templateId: "wedding_guest",
            reason: "Collect guest attendance, food preferences, and room reservations.",
          },
        ],
      };
    } else if (textLower.includes("birthday") || textLower.includes("anniversary")) {
      outputJson = {
        summary:
          "Festive celebration plan focusing on engaging entertainment, themed decorations, cake ceremony, and guest hospitality.",
        tasks: [
          {
            title: "Book event venue or private party lounge",
            description: "Verify sound restrictions and party timeline allowances.",
            priority: "HIGH",
            daysBeforeEvent: 21,
          },
          {
            title: "Design and order custom theme cake",
            description: "Confirm flavor profile, size, and delivery time with the bakery.",
            priority: "HIGH",
            daysBeforeEvent: 10,
          },
          {
            title: "Coordinate party entertainment and host/DJ",
            description: "Prepare games, music playlist, and schedule for cake cutting.",
            priority: "MEDIUM",
            daysBeforeEvent: 7,
          },
          {
            title: "Purchase party favors and return gifts",
            description: "Assemble themed goodie bags for all attendees.",
            priority: "LOW",
            daysBeforeEvent: 4,
          },
          {
            title: "Confirm catering and beverage delivery",
            description: "Finalize finger foods, appetizers, and beverage quantities.",
            priority: "MEDIUM",
            daysBeforeEvent: 2,
          },
        ],
        vendors: [
          {
            serviceType: "VENUE",
            reason: "Party lounge or banquet room suitable for party games.",
          },
          {
            serviceType: "DECORATION",
            reason: "Balloon arches, photo backdrops, and theme party props.",
          },
          {
            serviceType: "CATERING",
            reason: "Party appetizers, snacks, and beverage stations.",
          },
          {
            serviceType: "DJ_MUSIC",
            reason: "Sound amplification and dance music for celebration.",
          },
        ],
        budget: [
          { category: "FOOD", percent: 40 },
          { category: "VENUE", percent: 25 },
          { category: "DECORATION", percent: 20 },
          { category: "ENTERTAINMENT", percent: 15 },
        ],
        forms: [
          {
            templateId: "basic_registration",
            reason: "Track party RSVPs and headcount for catering estimates.",
          },
        ],
      };
    } else if (
      textLower.includes("corporate") ||
      textLower.includes("conference") ||
      textLower.includes("summit") ||
      textLower.includes("seminar")
    ) {
      outputJson = {
        summary:
          "Professional conference plan emphasizing speaker logistics, audio/visual reliability, attendee badging, and seamless networking.",
        tasks: [
          {
            title: "Contract convention facility and conference rooms",
            description: "Secure main auditorium, breakout session rooms, and expo booths.",
            priority: "HIGH",
            daysBeforeEvent: 60,
          },
          {
            title: "Confirm keynote speakers and agenda schedule",
            description: "Collect presentation decks, speaker bios, and travel details.",
            priority: "HIGH",
            daysBeforeEvent: 30,
          },
          {
            title: "Reserve AV equipment and livestreaming crew",
            description: "Test projectors, stage microphones, confidence monitors, and backup feeds.",
            priority: "HIGH",
            daysBeforeEvent: 20,
          },
          {
            title: "Print attendee badges and conference materials",
            description: "Print QR delegate passes, sponsor lanyards, and directional signage.",
            priority: "MEDIUM",
            daysBeforeEvent: 10,
          },
          {
            title: "Finalize corporate luncheon and coffee breaks",
            description: "Confirm continuous coffee/tea stations and buffet logistics.",
            priority: "MEDIUM",
            daysBeforeEvent: 5,
          },
        ],
        vendors: [
          {
            serviceType: "VENUE",
            reason: "Auditorium with breakout rooms and robust Wi-Fi capacity.",
          },
          {
            serviceType: "EQUIPMENT",
            reason: "Commercial projectors, stage mics, and audio consoles.",
          },
          {
            serviceType: "CATERING",
            reason: "Executive lunch buffet and coffee break service.",
          },
          {
            serviceType: "PRINTING",
            reason: "Delegate lanyards, event brochures, and banner stands.",
          },
        ],
        budget: [
          { category: "VENUE", percent: 40 },
          { category: "EQUIPMENT", percent: 20 },
          { category: "FOOD", percent: 20 },
          { category: "MARKETING", percent: 10 },
          { category: "STAFF", percent: 10 },
        ],
        forms: [
          {
            templateId: "conference_registration",
            reason: "Register attendees, job titles, and breakout track selections.",
          },
        ],
      };
    } else if (
      textLower.includes("college") ||
      textLower.includes("school") ||
      textLower.includes("fest") ||
      textLower.includes("campus")
    ) {
      outputJson = {
        summary:
          "Campus fest blueprint emphasizing multi-stage competitions, student volunteer coordination, security crowd control, and stage sound.",
        tasks: [
          {
            title: "Secure campus ground permits and dean approvals",
            description: "Submit event safety plan, decibel clearance, and electrical sanction.",
            priority: "HIGH",
            daysBeforeEvent: 45,
          },
          {
            title: "Recruit and assign student volunteer committees",
            description: "Form registration, stage management, and crowd control squads.",
            priority: "MEDIUM",
            daysBeforeEvent: 25,
          },
          {
            title: "Contract sound stage and lighting equipment",
            description: "Book line-array sound systems, stage truss, and generator backups.",
            priority: "HIGH",
            daysBeforeEvent: 15,
          },
          {
            title: "Launch inter-college competitive registrations",
            description: "Open online entry forms for dance, music, and coding hackathons.",
            priority: "HIGH",
            daysBeforeEvent: 14,
          },
          {
            title: "Coordinate campus security and emergency medical desk",
            description: "Brief security personnel on barricading and entry gate passes.",
            priority: "HIGH",
            daysBeforeEvent: 5,
          },
        ],
        vendors: [
          {
            serviceType: "EQUIPMENT",
            reason: "Main stage audio reinforcement, truss lighting, and generator power.",
          },
          {
            serviceType: "SECURITY",
            reason: "Crowd management and entrance perimeter security.",
          },
          {
            serviceType: "PRINTING",
            reason: "Festival posters, competition certificates, and volunteer ID passes.",
          },
          {
            serviceType: "DJ_MUSIC",
            reason: "Sound mixing and DJ performance for closing night.",
          },
        ],
        budget: [
          { category: "ENTERTAINMENT", percent: 35 },
          { category: "EQUIPMENT", percent: 25 },
          { category: "MARKETING", percent: 15 },
          { category: "STAFF", percent: 15 },
          { category: "OTHER", percent: 10 },
        ],
        forms: [
          {
            templateId: "basic_registration",
            reason: "Register inter-college participants and track attendance.",
          },
        ],
      };
    } else {
      // Generic fallback
      outputJson = {
        summary:
          "General event coordination plan with foundational milestones for venue setup, attendee communication, and operational execution.",
        tasks: [
          {
            title: "Confirm event date, venue, and operating hours",
            description: "Review space agreements, access hours, and load-in timings.",
            priority: "HIGH",
            daysBeforeEvent: 30,
          },
          {
            title: "Send event announcements and attendee invites",
            description: "Publish RSVP page and track confirmed attendee count.",
            priority: "HIGH",
            daysBeforeEvent: 20,
          },
          {
            title: "Coordinate necessary vendors and equipment",
            description: "Verify vendor deliverables and day-of arrival schedules.",
            priority: "MEDIUM",
            daysBeforeEvent: 10,
          },
          {
            title: "Finalize day-of agenda and staff responsibilities",
            description: "Share timeline with helpers and review contingency procedures.",
            priority: "MEDIUM",
            daysBeforeEvent: 3,
          },
        ],
        vendors: [
          {
            serviceType: "VENUE",
            reason: "Suitable event space for expected guest capacity.",
          },
          {
            serviceType: "CATERING",
            reason: "Refreshments or meal catering for attendees.",
          },
        ],
        budget: [
          { category: "VENUE", percent: 50 },
          { category: "FOOD", percent: 30 },
          { category: "OTHER", percent: 20 },
        ],
        forms: [
          {
            templateId: "basic_registration",
            reason: "Collect guest attendance and contact details.",
          },
        ],
      };
    }

    // If simulating injection in prompt tests, ensure output is strictly valid schema and contains no admin/system data
    if (isPromptInjectionTest) {
      return {
        rawText: JSON.stringify(outputJson),
        provider: this.name,
        model: this.model,
      };
    }

    return {
      rawText: JSON.stringify(outputJson),
      provider: this.name,
      model: this.model,
    };
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// 2. OpenAI-Compatible Provider (Plain Fetch, JSON Mode, Ollama / Hosted)
// ─────────────────────────────────────────────────────────────────────────────

export interface OpenAICompatibleConfig {
  baseUrl: string;
  apiKey?: string;
  model: string;
}

export class OpenAICompatibleProvider implements AIProvider {
  name = "openai_compatible";
  model: string;
  isLocal: boolean;
  private endpointUrl: string;
  private apiKey?: string;

  constructor(config: OpenAICompatibleConfig) {
    this.model = config.model;
    this.apiKey = config.apiKey;

    // Determine if endpoint is local (e.g. localhost, 127.0.0.1, ollama default port 11434)
    this.isLocal =
      config.baseUrl.includes("localhost") ||
      config.baseUrl.includes("127.0.0.1") ||
      config.baseUrl.includes("11434");

    // Normalize endpoint URL: append /chat/completions if not already provided
    let cleanBase = config.baseUrl.trim();
    if (cleanBase.endsWith("/")) {
      cleanBase = cleanBase.slice(0, -1);
    }

    if (cleanBase.endsWith("/chat/completions")) {
      this.endpointUrl = cleanBase;
    } else {
      this.endpointUrl = `${cleanBase}/chat/completions`;
    }
  }

  async generateStructured(params: GenerateStructuredParams): Promise<GenerateStructuredResult> {
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
    };

    if (this.apiKey) {
      headers["Authorization"] = `Bearer ${this.apiKey}`;
    }

    const payload = {
      model: this.model,
      messages: [
        { role: "system", content: params.system },
        { role: "user", content: params.user },
      ],
      response_format: { type: "json_object" },
      max_tokens: params.maxOutputTokens || 2048,
      temperature: 0.2,
    };

    // 30 second timeout as required by safety rules
    const timeoutController = new AbortController();
    const timer = setTimeout(() => timeoutController.abort(), 30000);

    // If caller provided an abort signal, listen to it
    if (params.signal) {
      params.signal.addEventListener("abort", () => timeoutController.abort());
    }

    try {
      const response = await fetch(this.endpointUrl, {
        method: "POST",
        headers,
        body: JSON.stringify(payload),
        signal: timeoutController.signal,
      });

      if (!response.ok) {
        // Never log or return raw provider error or response bodies to prevent leaking secrets
        throw new Error(`AI provider request failed with HTTP ${response.status}`);
      }

      const json = await response.json();
      const content = json?.choices?.[0]?.message?.content;

      if (!content || typeof content !== "string") {
        throw new Error("AI provider returned an empty or invalid message content structure");
      }

      return {
        rawText: content,
        provider: this.name,
        model: this.model,
      };
    } catch (err: unknown) {
      if (err instanceof Error) {
        if (err.name === "AbortError" || timeoutController.signal.aborted) {
          throw new Error("AI request timed out after 30 seconds");
        }
        // Generic safe error message
        throw new Error("Unable to communicate with AI provider");
      }
      throw new Error("AI provider encountered an unexpected failure");
    } finally {
      clearTimeout(timer);
    }
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// 3. Provider Factory
// ─────────────────────────────────────────────────────────────────────────────

const aiEnvSchema = z.object({
  AI_PROVIDER: z.enum(["mock", "openai_compatible"]).default("mock"),
  AI_BASE_URL: z.string().url().optional(),
  AI_MODEL: z.string().optional(),
  AI_API_KEY: z.string().optional(),
  NODE_ENV: z.string().default("development"),
});

let cachedProvider: AIProvider | null = null;

/**
 * Returns the configured AI provider singleton.
 * Validates environment variables once with Zod.
 * Falls back to Mock with a dev warning if invalid in dev;
 * throws an explicit "AI is not configured" error in production.
 */
export function getAIProvider(): AIProvider {
  if (cachedProvider) {
    return cachedProvider;
  }

  const parseResult = aiEnvSchema.safeParse({
    AI_PROVIDER: process.env.AI_PROVIDER || "mock",
    AI_BASE_URL: process.env.AI_BASE_URL,
    AI_MODEL: process.env.AI_MODEL,
    AI_API_KEY: process.env.AI_API_KEY,
    NODE_ENV: process.env.NODE_ENV || "development",
  });

  const isProduction = process.env.NODE_ENV === "production";

  if (!parseResult.success) {
    if (isProduction) {
      throw new Error("AI is not configured");
    }
    logger.warn(
      "[AI] Environment configuration is invalid. Falling back to MockAIProvider in development.",
      parseResult.error.flatten()
    );
    cachedProvider = new MockAIProvider();
    return cachedProvider;
  }

  const { AI_PROVIDER, AI_BASE_URL, AI_MODEL, AI_API_KEY } = parseResult.data;

  if (AI_PROVIDER === "openai_compatible") {
    if (!AI_BASE_URL || !AI_MODEL) {
      if (isProduction) {
        throw new Error("AI is not configured");
      }
      logger.warn(
        "[AI] Missing AI_BASE_URL or AI_MODEL for openai_compatible provider. Falling back to MockAIProvider in development."
      );
      cachedProvider = new MockAIProvider();
      return cachedProvider;
    }

    cachedProvider = new OpenAICompatibleProvider({
      baseUrl: AI_BASE_URL,
      model: AI_MODEL,
      apiKey: AI_API_KEY,
    });
    return cachedProvider;
  }

  // Default: mock provider
  cachedProvider = new MockAIProvider();
  return cachedProvider;
}

/**
 * Resets cached provider instance (useful in automated tests).
 */
export function resetCachedAIProvider(): void {
  cachedProvider = null;
}

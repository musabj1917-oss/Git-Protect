import { z } from "zod";

// Structured output schema for AI review findings. The AI must conform to this.
export const ReviewFindingSchema = z.object({
  title: z.string().min(1).max(200),
  severity: z.enum(["INFO", "LOW", "MEDIUM", "HIGH", "CRITICAL"]),
  filePath: z.string().optional(),
  lineStart: z.number().int().positive().optional(),
  lineEnd: z.number().int().positive().optional(),
  simpleExplanation: z.string().min(1).max(2000),
  technicalExplanation: z.string().min(1).max(4000),
  whyMatters: z.string().min(1).max(2000),
  suggestedCorrection: z.string().min(1).max(3000),
  confidence: z.enum(["high", "medium", "low"]),
  isHighRisk: z.boolean().default(false),
});

export const ReviewOutputSchema = z.object({
  summary: z.string().min(1).max(5000),
  highRiskFound: z.boolean().default(false),
  findings: z.array(ReviewFindingSchema),
  overallResult: z.enum(["PASS", "FAIL", "ERROR"]),
});

export type ReviewFindingInput = z.infer<typeof ReviewFindingSchema>;
export type ReviewOutput = z.infer<typeof ReviewOutputSchema>;

export interface AIProviderAdapter {
  name: string;
  reviewPullRequest: (input: {
    diff: string;
    files: Array<{ filename: string; status: string; additions: number; deletions: number; patch?: string }>;
    repoContext?: { owner: string; repo: string; defaultBranch?: string };
    pr: { number: number; title: string; body: string };
    config: { endpoint?: string; apiKey?: string; model?: string; reviewBehavior?: string };
  }) => Promise<ReviewOutput>;
}

// Base provider adapter that calls the owner-configured AI API.
// This does NOT implement automatic model fallback - that belongs to the owner's AI API project.
export class CustomAIProviderAdapter implements AIProviderAdapter {
  name = "custom";

  async reviewPullRequest(input: Parameters<AIProviderAdapter["reviewPullRequest"]>[0]): Promise<ReviewOutput> {
    const { config, diff, files, repoContext, pr } = input;
    const endpoint = config.endpoint || process.env.AI_PROVIDER_ENDPOINT;
    const apiKey = config.apiKey || process.env.AI_PROVIDER_API_KEY;
    const model = config.model || process.env.AI_PROVIDER_MODEL;

    if (!endpoint || !apiKey) {
      throw new Error("AI provider is not configured. Endpoint and API key must be set in the admin dashboard.");
    }

    const prompt = buildReviewPrompt({ diff, files, repoContext, pr });

    const response = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        messages: [
          { role: "system", content: systemPrompt() },
          { role: "user", content: prompt },
        ],
        temperature: 0.2,
        response_format: { type: "json_object" },
      }),
      signal: AbortSignal.timeout(120000),
    });

    if (!response.ok) {
      const text = await response.text().catch(() => "");
      throw new Error(`AI provider request failed (${response.status}): ${text.slice(0, 500)}`);
    }

    const data = await response.json();
    const content = extractContent(data);

    // Parse and validate the structured output
    const parsed = ReviewOutputSchema.safeParse(JSON.parse(content));
    if (!parsed.success) {
      throw new Error(`AI returned malformed output: ${parsed.error.message}`);
    }

    return parsed.data;
  }
}

function systemPrompt(): string {
  return `You are an expert senior software engineer and security reviewer performing an automated Pull Request review for "Git Protect".

Your job: inspect the Pull Request diff and surrounding context, then report detected issues. You provide suggestions and explanations ONLY. You must NEVER modify repository files, push commits, create commits, rewrite PR code, or automatically implement fixes.

For each detected issue, report:
- A short title
- Severity (INFO, LOW, MEDIUM, HIGH, CRITICAL)
- Exact file path (where possible)
- Exact line or line range (where possible; do NOT invent line numbers)
- Simple explanation for ordinary developers
- Technical explanation for experienced developers
- Why the problem matters
- Suggested correction
- Confidence level (high/medium/low)
- Whether it is considered high-risk (any HIGH or CRITICAL severity)

Look for: security vulnerabilities, bugs, broken code, incomplete implementations, missing functionality, incorrect logic, potential regressions, dangerous changes to existing functionality, error handling problems, data validation problems, authentication/authorization weaknesses, and performance problems.

Consider surrounding code where necessary, not only isolated changed lines. Avoid false positives; explain uncertainty. Do not treat every change as dangerous. Check that reported file paths and line numbers correspond to the actual diff. When an exact line cannot be established, omit line numbers or state that clearly. Avoid duplicate findings.

Provide an overall summary including: what changed, what was checked, important problems found, high-risk findings, and the overall review result.

Return strictly valid JSON matching the expected schema. No markdown fences, no extra prose outside the JSON.`;
}

function buildReviewPrompt(input: {
  diff: string;
  files: Array<{ filename: string; status: string; additions: number; deletions: number; patch?: string }>;
  repoContext?: { owner: string; repo: string; defaultBranch?: string };
  pr: { number: number; title: string; body: string };
}): string {
  const { diff, files, repoContext, pr } = input;
  const fileList = files.map((f) => `- ${f.filename} (${f.status}, +${f.additions}/-${f.deletions})`).join("\n");

  return `Pull Request #${pr.number}: "${pr.title}"
Repository: ${repoContext?.owner}/${repoContext?.repo} (default branch: ${repoContext?.defaultBranch ?? "unknown"})
PR body: ${pr.body ?? "(no description)"}

Changed files:
${fileList}

Full diff:
\`\`\`diff
${diff}
\`\`\`

Review this Pull Request and return findings as JSON.`;
}

function extractContent(data: any): string {
  // OpenAI-compatible: data.choices[0].message.content
  if (data?.choices?.[0]?.message?.content) return data.choices[0].message.content;
  // Some providers return data.content or data.response
  if (data?.content) return data.content;
  if (data?.response) return typeof data.response === "string" ? data.response : JSON.stringify(data.response);
  return JSON.stringify(data);
}

export const providerAdapters: Record<string, AIProviderAdapter> = {
  custom: new CustomAIProviderAdapter(),
};

export function getProviderAdapter(name: string): AIProviderAdapter {
  const adapter = providerAdapters[name.toLowerCase()];
  if (!adapter) throw new Error(`Unknown AI provider: ${name}`);
  return adapter;
}

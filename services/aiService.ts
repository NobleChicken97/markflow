import { GoogleGenAI } from '@google/genai';
import type { ThemeId } from '../types';
import { sanitizeCustomCss } from './storage';

export const AI_MODEL = 'gemini-2.5-flash';
export const MAX_AI_INPUT_CHARS = 120000;

export const QUICK_IMPROVE_PROMPTS = [
  'Fix grammar and spelling',
  'Make it more concise',
  'Use a professional tone',
  'Make it clearer for beginners',
  'Expand with concrete detail',
  'Add a short summary at the top',
  'Restructure with clearer headings'
];

export const QUICK_STYLE_PROMPTS = [
  'Make headings deep navy with generous spacing',
  'Use a compact layout for a one-page brief',
  'Add a refined serif look with subtle borders',
  'Use high-contrast print colors everywhere',
  'Give tables a cleaner, lighter look'
];

export class AIRequestError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'AIRequestError';
  }
}

function describeStatusError(status: number, detail?: string): string {
  const clean = (detail || '').replace(/\s+/g, ' ').trim().slice(0, 220);
  if (status === 400 && /api key|key not valid|api_key/i.test(clean)) {
    return 'That Gemini API key was rejected. Check it in Settings and try again.';
  }
  if (status === 400 || status === 401 || status === 403) {
    return clean
      ? `Gemini rejected the request: ${clean}`
      : 'Gemini rejected the request. Check that your API key is valid and has access to the model.';
  }
  if (status === 404) return 'The selected Gemini model is not available for this API key.';
  if (status === 429) return 'Gemini rate limit reached. Wait a moment and try again.';
  if (status >= 500) return 'Gemini is having trouble right now. Please try again shortly.';
  return clean || 'The AI request failed.';
}

function stripOuterFence(text: string): string {
  const trimmed = text.trim();
  const match = trimmed.match(/^```(?:markdown|md|css)?[ \t]*\r?\n([\s\S]*?)\r?\n```$/i);
  return match ? match[1].trim() : trimmed;
}

async function generateText(apiKey: string, system: string, prompt: string): Promise<string> {
  const key = (apiKey || '').trim();
  if (!key) throw new AIRequestError('Add your Gemini API key in Settings to use the AI assistant.');

  const desktop = typeof window !== 'undefined' ? window.markflow : undefined;
  if (desktop && typeof desktop.aiGenerate === 'function') {
    const result = await desktop.aiGenerate({ apiKey: key, model: AI_MODEL, system, prompt });
    if (!result.ok) throw new AIRequestError(describeStatusError(result.status, result.error));
    return (result.text || '').trim();
  }

  // Web build: call Gemini directly from the browser with the user's own key.
  try {
    const client = new GoogleGenAI({ apiKey: key });
    const response = await client.models.generateContent({
      model: AI_MODEL,
      contents: prompt,
      config: { systemInstruction: system }
    });
    return (response.text || '').trim();
  } catch (error) {
    const status =
      (error as { status?: number; code?: number })?.status ?? (error as { status?: number; code?: number })?.code ?? 0;
    const message = error instanceof Error ? error.message : String(error);
    if (/fetch|network|failed to fetch/i.test(message) && !status) {
      throw new AIRequestError('Could not reach Gemini. Check your internet connection and try again.');
    }
    throw new AIRequestError(describeStatusError(typeof status === 'number' ? status : 0, message));
  }
}

export async function improveMarkdown(apiKey: string, markdown: string, instruction: string): Promise<string> {
  if (!markdown.trim()) throw new AIRequestError('Write or open a document before asking the assistant to improve it.');
  if (markdown.length > MAX_AI_INPUT_CHARS) {
    throw new AIRequestError('This document is too long for the AI assistant (120,000 character limit).');
  }
  const goal = instruction.trim() || 'Improve the writing without changing its meaning.';
  const system = [
    'You are a meticulous senior editor embedded in MarkFlow, a Markdown writing tool.',
    'Return ONLY the complete revised Markdown document. No commentary, no explanations, and no code fence wrapping the whole answer.',
    "Preserve the document's YAML front matter if it has one, and keep its title and metadata unchanged unless the instruction explicitly asks to change them.",
    'Preserve the existing Markdown structure (headings, lists, tables, code blocks, math, containers, footnotes) unless the instruction asks to restructure.',
    'Never add scripts, styles, iframes or raw HTML that executes code.'
  ].join(' ');
  const prompt = `Instruction: ${goal}\n\nRevise the following Markdown document accordingly:\n\n${markdown}`;
  const text = await generateText(apiKey, system, prompt);
  if (!text) throw new AIRequestError('The model returned an empty response. Try rephrasing your instruction.');
  return stripOuterFence(text);
}

export async function generateStyleCss(apiKey: string, currentTheme: ThemeId, request: string): Promise<string> {
  const goal = request.trim();
  if (!goal) throw new AIRequestError('Describe how the document should look.');
  const system = [
    'You are an expert print and CSS designer. You generate CSS overrides for MarkFlow, a Markdown to PDF tool.',
    'Return ONLY valid CSS. No markdown code fences, no explanations, no comments at the top.',
    'Every selector MUST be scoped under .markdown-preview, for example: .markdown-preview h1 { ... }',
    'Do not use @import, @font-face with remote URLs, url(...), or any JavaScript.',
    'Keep layouts print-safe: avoid fixed heights, overflow hacks, and animations. Prefer colors that keep readable contrast on white paper.',
    'You may override headings, paragraphs, links, lists, tables, blockquotes, code, callouts, and spacing. Do not hide content.'
  ].join(' ');
  const prompt = `The document is currently using the "${currentTheme}" theme inside a .markdown-preview container on white paper.\n\nUser request: ${goal}\n\nWrite the CSS overrides now.`;
  const raw = await generateText(apiKey, system, prompt);
  const css = sanitizeCustomCss(stripOuterFence(raw));
  if (!css) throw new AIRequestError('The model returned no CSS. Try describing the style differently.');
  if (!css.includes('.markdown-preview')) {
    throw new AIRequestError('The generated style was not scoped to the document preview. Try rephrasing the request.');
  }
  return css;
}

// Compatibility shim: the original Gemini integration lived here.
// New code should import from './aiService'.
export {
  AIRequestError as AIRequestError,
  generateStyleCss as generateCustomCSS,
  improveMarkdown as polishContent
} from './aiService';

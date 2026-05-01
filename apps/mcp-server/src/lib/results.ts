import { jsonText } from "../onec-shared/index.js";

export function textResult(text: string) {
  return {
    content: [{ type: "text" as const, text }],
  };
}

export function jsonResult(value: unknown) {
  return textResult(jsonText(value));
}

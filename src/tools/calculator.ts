import { evaluate } from "mathjs";

export function calculator(expression: string): string {
  const result = evaluate(expression);
  return String(result);
}

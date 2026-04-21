export class Trace {
  private lines: string[] = [];

  constructor(private verbose: boolean = true) {}

  header(turn: number, thought: string): void {
    const bar = `\n[Turn ${turn}] ─────────────────────────────────────────────`;
    this.lines.push(bar);
    this.maybeLog(bar);
    if (thought) {
      const line = `  Thought: ${thought}`;
      this.lines.push(line);
      this.maybeLog(line);
    }
  }

  action(tool: string, input: unknown): void {
    const line = `  Action:  ${tool}(${JSON.stringify(input)})`;
    this.lines.push(line);
    this.maybeLog(line);
  }

  observation(text: string, isError = false): void {
    const preview = text.length > 500 ? text.slice(0, 500) + " ...[truncated]" : text;
    const label = isError ? "Observation (ERROR)" : "Observation";
    const indented = preview.split("\n").map((l) => `    ${l}`).join("\n");
    const line = `  ${label}:\n${indented}`;
    this.lines.push(line);
    this.maybeLog(line);
  }

  note(text: string): void {
    this.lines.push(text);
    this.maybeLog(text);
  }

  summary(): string {
    return this.lines.join("\n");
  }

  private maybeLog(s: string): void {
    if (this.verbose) console.log(s);
  }
}

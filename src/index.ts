import { runAgent } from "./agent.js";

interface CliArgs {
  verbose: boolean;
  reflect: boolean;
  model?: string;
  maxTurns?: number;
  question: string;
}

function parseArgs(argv: string[]): CliArgs {
  const args: CliArgs = { verbose: true, reflect: true, question: "" };
  const qParts: string[] = [];
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]!;
    if (a === "--no-verbose" || a === "--quiet") args.verbose = false;
    else if (a === "--no-reflect") args.reflect = false;
    else if (a === "--model") args.model = argv[++i];
    else if (a === "--max-turns") args.maxTurns = Number(argv[++i]);
    else qParts.push(a);
  }
  args.question = qParts.join(" ").trim();
  return args;
}

const args = parseArgs(process.argv.slice(2));

if (!args.question) {
  console.error('Usage: npm start -- [options] "your question"');
  console.error('Options:');
  console.error('  --no-verbose    hide the turn-by-turn trace');
  console.error('  --no-reflect    skip the critic/revise pass');
  console.error('  --model <id>    override model (default: claude-opus-4-7)');
  console.error('  --max-turns N   override max turns (default: 10)');
  console.error('');
  console.error('Examples:');
  console.error('  npm start -- "How old would Einstein be today?"');
  console.error('  npm start -- "In JPY, what is 5% of Japan\'s population? Use current rates."');
  console.error('  npm start -- "Which is taller: the Eiffel Tower or the Washington Monument, and by how many meters?"');
  process.exit(1);
}

console.log(`Question: ${args.question}\n`);

const result = await runAgent(args.question, {
  verbose: args.verbose,
  reflect: args.reflect,
  model: args.model,
  maxTurns: args.maxTurns,
});

const bar = "=".repeat(60);
console.log(`\n${bar}\nFINAL ANSWER${result.revisedByReflection ? " (revised)" : ""}:\n`);
console.log(result.answer);
console.log(`\n${bar}`);
console.log(`Turns: ${result.turns}`);
console.log(
  `Tokens: ${result.usage.input} in / ${result.usage.output} out  ` +
  `(${result.usage.cacheRead} cache read, ${result.usage.cacheCreation} cache create)`
);
console.log(`Estimated cost: ~$${result.costUSD.toFixed(4)}`);

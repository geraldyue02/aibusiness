/**
 * Compression module for LoopThink.
 * Takes verbose human instructions and rewrites them as compact,
 * structured code-like prompts using loop/iteration constructs.
 */

/**
 * Estimate the number of tokens in a text string (rough approximation).
 * OpenAI uses ~4 chars per token on average for English text.
 */
export function estimateTokens(text: string): number {
  return Math.ceil(text.length / 4);
}

/**
 * Compress a verbose instruction into a compact, structured prompt.
 * Uses code-like notation to reduce token count while preserving semantics.
 */
export function compressInstruction(messages: Array<{ role: string; content: string }>): {
  compressedMessages: Array<{ role: string; content: string }>;
  originalTokens: number;
  compressedTokens: number;
} {
  // We focus on the user messages for compression
  const compressedMessages = messages.map((msg) => {
    if (msg.role !== "user") return { ...msg };

    const original = msg.content;
    const compressed = rewriteVerboseToCompact(original);

    return { ...msg, content: compressed };
  });

  const originalTokens = messages.reduce((sum, m) => sum + estimateTokens(m.content), 0);
  const compressedTokens = compressedMessages.reduce((sum, m) => sum + estimateTokens(m.content), 0);

  return { compressedMessages, originalTokens, compressedTokens };
}

/**
 * The core compression engine: rewrites verbose natural language into
 * compact code-like constructs.
 */
function rewriteVerboseToCompact(text: string): string {
  let result = text;

  // Step 1: Apply transformation rules
  result = applyCompressionRules(result);

  // Step 2: Add compression header to signal the compact format
  // This tells the LLM to interpret the compact syntax
  result = `<compact>\n${result}\n</compact>`;

  return result;
}

/**
 * Pattern-based compression rules.
 * Each rule has a regex pattern and a replacement template.
 */
interface CompressionRule {
  pattern: RegExp;
  replacement: string;
  description: string;
}

const compressionRules: CompressionRule[] = [
  // "for each item in the list/array, do X" → "for_each(items, X)"
  {
    pattern: /for\s+(each|every)\s+(?:\w+\s+)?(?:of\s+)?(?:the\s+)?(\w+)[,\s]*(?:do|perform|execute|run|apply|check)?\s*/gi,
    replacement: "for_each($2, ",
    description: "Loop constructs",
  },
  // "for every X in Y" → "for_each(Y, ...)"
  {
    pattern: /for\s+every\s+(\w+)\s+in\s+(?:the\s+)?(\w+)[,\s]*/gi,
    replacement: "for_each($2, ",
    description: "Loop constructs variant",
  },
  // "iterate over/through X and Y" → "for_each(X, Y)"
  {
    pattern: /iterate\s+(?:over|through)\s+(?:the\s+)?(\w+)\s+(?:and\s+)?(.+?)(?:\.|$)/gi,
    replacement: "for_each($1, $2)",
    description: "Iterate construct",
  },

  // "if X is greater than Y" → "filter(>Y)"
  {
    pattern: /if\s+(?:the\s+)?(\w+)\s+is\s+(?:greater\s+than|more\s+than|above|exceeds?)\s+(\d+)/gi,
    replacement: "filter($1 > $2)",
    description: "Greater than condition",
  },
  // "if X is less than Y" → "filter(<Y)"
  {
    pattern: /if\s+(?:the\s+)?(\w+)\s+is\s+(?:less\s+than|fewer\s+than|below|under)\s+(\d+)/gi,
    replacement: "filter($1 < $2)",
    description: "Less than condition",
  },
  // "if X equals Y" → "filter(==Y)"
  {
    pattern: /if\s+(?:the\s+)?(\w+)\s+(?:equals?|is\s+equal\s+to|is\s+exactly)\s+(\w+)/gi,
    replacement: "filter($1 == $2)",
    description: "Equality condition",
  },
  // "check if X contains/ includes Y" → "filter($1 has $2)"
  {
    pattern: /check\s+if\s+(?:the\s+)?(\w+)\s+(?:contains?|includes?|has)\s+(?:the\s+)?(\w+)/gi,
    replacement: "filter($1 has $2)",
    description: "Contains condition",
  },

  // "sort X by Y in ascending/descending order" → "sort(X, Y, asc/desc)"
  {
    pattern: /sort\s+(?:the\s+)?(\w+)\s+(?:by|according\s+to)\s+(?:the\s+)?(\w+)\s+in\s+(ascending|descending)\s+order/gi,
    replacement: "sort($1, $2, $3)",
    description: "Sort ascending/descending",
  },
  {
    pattern: /sort\s+(?:the\s+)?(\w+)\s+(?:by|according\s+to)\s+(?:the\s+)?(\w+)/gi,
    replacement: "sort($1, $2)",
    description: "Simple sort",
  },

  // "group X by Y" → "group_by(X, Y)"
  {
    pattern: /group\s+(?:the\s+)?(\w+)\s+(?:by|according\s+to)\s+(?:the\s+)?(\w+)/gi,
    replacement: "group_by($1, $2)",
    description: "Group by",
  },

  // "map X to Y" → "map(X -> Y)"
  {
    pattern: /map\s+(?:each\s+)?(\w+)\s+to\s+(?:the\s+)?(\w+)/gi,
    replacement: "map($1 -> $2)",
    description: "Map transformation",
  },
  // "transform/convert X into Y" → "map(X -> Y)"
  {
    pattern: /(?:transform|convert|change)\s+(?:the\s+)?(\w+)\s+(?:into|to)\s+(?:the\s+)?(\w+)/gi,
    replacement: "map($1 -> $2)",
    description: "Transform",
  },

  // "find/count the number of X" → "count(X)"
  {
    pattern: /(?:find|count)\s+(?:the\s+)?(?:number\s+of\s+)?(\w+)/gi,
    replacement: "count($1)",
    description: "Count items",
  },

  // "get the first/last N items" → "first(N)" / "last(N)"
  {
    pattern: /get\s+(?:the\s+)?first\s+(\d+)\s+(\w+)/gi,
    replacement: "first($1, $2)",
    description: "First N items",
  },
  {
    pattern: /get\s+(?:the\s+)?last\s+(\d+)\s+(\w+)/gi,
    replacement: "last($1, $2)",
    description: "Last N items",
  },

  // "remove/delete/filter out X where Y" → "reject(X, Y)"
  {
    pattern: /(?:remove|delete|filter\s+out)\s+(?:the\s+)?(\w+)\s+(?:where|that|which|with)\s+(.+?)(?:\.|$)/gi,
    replacement: "reject($1, $2)",
    description: "Remove where",
  },

  // Verbose action phrases → short commands
  {
    pattern: /please\s+/gi,
    replacement: "",
    description: "Remove politeness",
  },
  {
    pattern: /could\s+you\s+(?:please\s+)?/gi,
    replacement: "",
    description: "Remove polite request",
  },
  {
    pattern: /i\s+(?:would\s+like\s+|want\s+|need\s+)(?:you\s+to\s+)?/gi,
    replacement: "",
    description: "Remove desire framing",
  },
  {
    pattern: /can\s+you\s+(?:please\s+)?/gi,
    replacement: "",
    description: "Remove can-you",
  },
  {
    pattern: /i'm\s+(?:looking\s+to|hoping\s+to)\s+/gi,
    replacement: "",
    description: "Remove aspirational framing",
  },
  {
    pattern: /what\s+i\s+need\s+is\s+/gi,
    replacement: "",
    description: "Remove need framing",
  },
  {
    pattern: /the\s+(?:goal|objective|purpose|aim)\s+(?:is|of)\s+/gi,
    replacement: "goal: ",
    description: "Shorten goal framing",
  },
  {
    pattern: /(?:ideally|preferably|prefer|preferred)\s*,?\s*/gi,
    replacement: "pref: ",
    description: "Shorten preference",
  },

  // "make sure to / be sure to / ensure that" → ""
  {
    pattern: /(?:make\s+sure\s+to|be\s+sure\s+to|ensure\s+that|ensure)\s+/gi,
    replacement: "",
    description: "Remove redundancy",
  },

  // Replace verbose separators
  {
    pattern: /first(?:ly)?,?\s*/gi,
    replacement: "1. ",
    description: "Number steps",
  },
  {
    pattern: /second(?:ly)?,?\s*/gi,
    replacement: "2. ",
    description: "Number steps",
  },
  {
    pattern: /third(?:ly)?,?\s*/gi,
    replacement: "3. ",
    description: "Number steps",
  },
  {
    pattern: /finally,?\s*/gi,
    replacement: "n. ",
    description: "Number steps",
  },
  {
    pattern: /next,?\s*/gi,
    replacement: "",
    description: "Remove transition",
  },
  {
    pattern: /then,?\s*/gi,
    replacement: "→ ",
    description: "Chain steps",
  },
  {
    pattern: /after\s+that,?\s*/gi,
    replacement: "→ ",
    description: "Chain steps",
  },
  {
    pattern: /in\s+addition,?\s*/gi,
    replacement: "+ ",
    description: "Addition marker",
  },
  {
    pattern: /additionally,?\s*/gi,
    replacement: "+ ",
    description: "Addition marker",
  },
  {
    pattern: /moreover,?\s*/gi,
    replacement: "+ ",
    description: "Addition marker",
  },
  {
    pattern: /furthermore,?\s*/gi,
    replacement: "+ ",
    description: "Addition marker",
  },

  // "in order to / so that / such that" → "→"
  {
    pattern: /in\s+order\s+to|so\s+that|such\s+that/gi,
    replacement: "→",
    description: "Arrow for intent",
  },

  // "as well as" → "&"
  {
    pattern: /\s+as\s+well\s+as\s+/gi,
    replacement: " & ",
    description: "Compact conjunction",
  },

  // Condense whitespace
  {
    pattern: /\s{2,}/g,
    replacement: " ",
    description: "Collapse whitespace",
  },
];

function applyCompressionRules(text: string): string {
  let result = text;

  for (const rule of compressionRules) {
    result = result.replace(rule.pattern, rule.replacement);
  }

  return result.trim();
}

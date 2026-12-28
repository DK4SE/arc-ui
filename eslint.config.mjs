/** `npx eslint scripts` checks for names that do not exist and for functions that grew too long. */
const globals = [
  "game",
  "canvas",
  "ui",
  "Hooks",
  "CONFIG",
  "CONST",
  "foundry",
  "dnd5e",
  "Roll",
  "ChatMessage",
  "ActiveEffect",
  "PIXI",
  "fromUuid",
  "fromUuidSync",
  "document",
  "console",
  "setTimeout",
  "clearTimeout",
  "setInterval",
  "clearInterval",
  "matchMedia",
  "requestAnimationFrame",
  "innerWidth",
  "innerHeight",
  "window",
  "performance"
];
export default [
  {
    files: ["scripts/**/*.mjs"],
    languageOptions: { globals: Object.fromEntries(globals.map(name => [name, "readonly"])) },
    rules: {
      "no-undef": "error",
      "no-unused-vars": ["error", { args: "none", caughtErrors: "none", ignoreRestSiblings: true }],
      "max-lines-per-function": ["warn", { max: 60, skipComments: true, skipBlankLines: true }],
      complexity: ["warn", 30],
      "max-len": ["warn", { code: 140, ignoreTemplateLiterals: true, ignoreStrings: true }]
    }
  }
];

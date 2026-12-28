# Contributing

Thank you for helping. The way we work, with branches, commits and releases, is described once for both modules in [ARC – CORE](https://github.com/DK4SE/arc-core/blob/main/.github/CONTRIBUTING.md).

Node 20 or later. `npm test` needs nothing else; `npm install` and `npm run check` add format and lint.

What is special here:

- **No rules in this module.** What a creature can do, and what a click causes, is asked from `api.ui` of ARC – CORE. If something is missing there, add it there first.
- Everything on screen needs a name for screen readers, and works with the keyboard.
- Colours come from the variables in `styles/bar.css`; both black and white have to be readable.
- Put a picture in the pull request when something looks different.

How the files fit together: [How it is made](../docs/development.md).

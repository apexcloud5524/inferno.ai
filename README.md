# Inferno V1 — Creation Workspace

Inferno V1 is a static, browser-based creation studio. It currently builds self-contained HTML/CSS/JavaScript starter projects for websites, mini-games, dashboards, calculators/utilities, and a 2D gravity demo. Projects are kept in local browser storage, can be edited in the Files view, previewed in a sandboxed iframe, checked for basic JavaScript syntax, and exported as a standalone HTML file.

## Architecture

- **Core** — lightweight intent classification and conversation routing.
- **Planner** — shows a small task plan before template generation.
- **Builder** — generates dependency-free project files from supported templates. It does not execute LLM-generated code.
- **Engine** — renders project output in a sandboxed iframe with a restrictive Content Security Policy.
- **Inspector** — validates required files and parses JavaScript before updating a preview.
- **Memory** — stores conversations and project files in localStorage on this browser.

An optional SmolLM2-360M ONNX model is lazily loaded from Hugging Face when the user sends a message. The model can improve chat answers, but it is not required for supported project generation. A first download requires internet and may take time; if it fails, built-in template creation and fallback responses remain available.

## Current limitations

This is a V1 browser prototype, not a universal autonomous coding agent. It does not create arbitrary frameworks, 3D assets, CAD, native applications, or projects in other languages. The preview sandbox blocks network access and has no filesystem or operating-system permissions, but client-side browser isolation is not a substitute for a hardened server-side execution sandbox. Generated files should be reviewed before use.

## Roadmap

- V1: HTML/CSS/JavaScript templates, project editing, isolated preview, basic checks, export, and local project memory.
- V2: more interactive templates, richer modification operations, structured model plans, and improved tests.
- V3: specialized creation tools for 3D, games, data, engineering, and other domains.

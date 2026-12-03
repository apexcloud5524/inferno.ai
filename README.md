# Inferno AI

Inferno is a browser-based chat and creation workspace.

## Current capabilities

- Gemini API chat and PicoGK code generation
- PicoGK-oriented file viewer and generated-file download
- Static mesh checks: mesh/solid entry points, closed-surface indicators, overlap indicators, bounding box and estimated volume
- Dimension and feature checks for dimensions found in text or PicoGK source
- A visible PicoGK job/status area backed by generated-file validation, not native PicoGK execution
- Optional OBJ/STL preview using a lightweight browser mesh viewer
- Dyson-sphere-inspired generation animation
- Simulation tab showing an under-construction state

## Gemini setup

This is a static GitHub Pages app. Gemini calls are made from the browser. Open **Gemini** in the app, enter a Google AI Studio API key, and select a model. The key is stored only in this browser's local storage. Never publish or commit a real key.

For a deployment that can hide the key, move the Gemini request behind a serverless API and expose only your server route. The app is designed to accept an optional `GEMINI_PROXY_URL` setting in localStorage.

## Safety and limitations

This release does not execute generated PicoGK code and does not contain the PicoGK SDK or a native CAD kernel. Validation is heuristic and is not certification evidence. Do not use generated geometry for aerospace, medical, or other safety-critical parts without independent engineering review and validated toolchain testing.

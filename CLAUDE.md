# CLAUDE.md

This file is persistent project memory for Claude Code.

See @README.md for setup and run commands.

## Goal

Build a web app that generates Amazon listing images for perfume using:
- User uploads a real product photo (bottle)
- User enters perfume info (gender target, top/middle/base notes, vibe keywords)
- App outputs 4 images:
  1) MAIN image (Amazon compliant, product only)
  2) Lifestyle image with a model (male or female based on input)
  3) Notes infographic (Top/Middle/Base notes)
  4) Brand mood / usage image (day/night, season, occasion)

## Non negotiables for image correctness

- MAIN image must never be AI re generated.
- MAIN image must be real product only, white background, no text, no props, no extra packaging, no watermarks.
- Secondary images must keep bottle shape and label identical to the uploaded product.
- Do not introduce claims (medical, guaranteed longevity, endorsements, awards) unless user explicitly provided verifiable proof and we are only placing factual text.

## Branding consistency rules

Extract a BrandKit from the uploaded photo and reuse everywhere:
- Color palette (3 to 6 dominant colors)
- Style flags (minimal vs ornate, rounded vs sharp)
- Text style guidance (short lines, 3 to 6 words per block, premium tone)
- Layout rules (safe margins, consistent placement)

## Gemini image generation strategy

- Use Gemini to generate backgrounds or scene plates for secondary images.
- Composite the real bottle cutout onto generated scenes.
- For notes infographic, generate background only, then render text locally for perfect accuracy.

## Tech stack (MVP)

- Next.js App Router + TypeScript
- API routes: /api/analyze, /api/generate, /api/export
- Image processing: sharp
- Storage: local disk for MVP (./data or /tmp)
- Env: GEMINI_API_KEY (server only)

## Repo structure we want

- src/app
- src/components
- src/lib
  - gemini.ts (Gemini SDK client)
  - prompts.ts (prompt builders)
  - brandkit.ts (palette extraction)
  - compliance.ts (main image checks)
  - image.ts (cutout + compositing helpers)
- src/server
  - pipeline.ts (orchestrates the 4 images)

## Prompting rules for Claude Code

When generating prompts for Gemini:
- Always include BrandKit palette and style flags
- Always include negative constraints
- Always specify aspect ratio and "premium product photography" style
- Always keep overlay text minimal and structured

Negative constraints (append to all Gemini prompts):
- no misspelled text, no random logos, no watermarks, no deformed hands, no extra bottles, no changed label, no changed cap, no inaccurate brand name, no price tags, no discount badges

## Definition of done for MVP

- Upload product photo + form input
- Generate 4 images with correct sizes
- MAIN image compliance report produced
- Download ZIP contains images + compliance.json + input.json

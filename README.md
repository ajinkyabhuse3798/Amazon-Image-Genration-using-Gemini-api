# AMZIMAGES

Generate Amazon listing images for perfume from a real product photo, while keeping brand consistency.

## What it does

Input:
- Upload product photo (bottle)
- Enter product info: name, gender target (male or female), notes (top, middle, base), vibe keywords

Output:
1) MAIN image (product only, pure white background, no text)
2) Lifestyle with model (gender based)
3) Notes infographic (Top / Middle / Base)
4) Brand mood / usage image (day/night, season, occasion)

## Why the MAIN image is special

For safety and compliance, the MAIN image is created from the real uploaded product photo only.
No AI regeneration for the product.

## Setup

### Prerequisites

- Node.js 20+ (recommend using nvm)
- npm 9+ or yarn 1.22+
- Gemini API key (obtain from [Google AI Studio](https://aistudio.google.com/apikey))

### Installation

```bash
# Clone the repository
git clone <repo-url>
cd AMZIMAGES

# Install dependencies
npm install
```

### Environment Configuration

```bash
# Copy the example environment file
cp .env.example .env.local

# Edit .env.local and add your API key
GEMINI_API_KEY=your_gemini_api_key_here
```

### Running the App

```bash
# Development mode (with hot reload)
npm run dev

# Production build
npm run build
npm start
```

### Access

Open [http://localhost:3000](http://localhost:3000) in your browser.

### Project Structure

```
src/
├── app/              # Next.js App Router pages and API routes
├── components/       # React UI components
├── lib/
│   ├── gemini.ts     # Gemini SDK client
│   ├── prompts.ts    # Prompt builders for image generation
│   ├── brandkit.ts   # Palette extraction utilities
│   ├── compliance.ts # MAIN image compliance checks
│   └── image.ts      # Cutout + compositing helpers
├── server/
│   └── pipeline.ts   # Orchestrates the 4-image generation
└── types.ts          # TypeScript type definitions
```

### API Endpoints

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/analyze` | POST | Upload photo, extract BrandKit |
| `/api/generate` | POST | Trigger image generation pipeline |
| `/api/status/:jobId` | GET | Poll generation progress |
| `/api/export/:jobId` | GET | Download ZIP package |

## Project workflow

- /api/analyze
  - Extract BrandKit (palette + style flags) from upload
- /api/generate
  - Create the 4 image variants via pipeline
- /api/export
  - Zip images + compliance.json + input.json

## Notes

This tool helps produce compliant style outputs, but you still must review final images before uploading to Amazon.

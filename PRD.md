# PRD: Amazon Perfume Listing Image Generator

## Overview

A web application that generates Amazon-compliant listing images for perfume products using the Gemini API (Nano Banana Pro model). Users upload a product photo and provide product details; the app outputs a downloadable ZIP containing 4 optimized images plus a compliance report.

---

## 1. User Flow

```
┌─────────────────┐
│  Upload Photo   │  User uploads product bottle image (JPG/PNG, max 10MB)
└────────┬────────┘
         ▼
┌─────────────────┐
│  Enter Details  │  Product info form (see ProductInput)
└────────┬────────┘
         ▼
┌─────────────────┐
│  Analyze Brand  │  Extract BrandKit (palette, style flags)
└────────┬────────┘
         ▼
┌─────────────────┐
│ Generate Images │  Create 4 image variants via Gemini + compositing
└────────┬────────┘
         ▼
┌─────────────────┐
│  Review & Edit  │  Preview images, regenerate if needed
└────────┬────────┘
         ▼
┌─────────────────┐
│  Download ZIP   │  Images + compliance.json + input.json
└─────────────────┘
```

### Form Fields

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| productName | string | Yes | Product name (e.g., "Midnight Rose EDP") |
| genderTarget | enum | Yes | "male" / "female" / "unisex" |
| topNotes | string[] | Yes | Top fragrance notes (e.g., ["bergamot", "pink pepper"]) |
| middleNotes | string[] | Yes | Heart/middle notes |
| baseNotes | string[] | Yes | Base notes |
| vibeKeywords | string[] | Yes | 3-6 mood descriptors (e.g., ["luxurious", "evening", "romantic"]) |
| bottleSize | string | Yes | Size with unit (e.g., "100ml", "3.4 fl oz") |
| brandColors | string[] | No | Hex codes if user wants to override extracted palette |
| brandName | string | No | Brand name for infographic text |

---

## 2. Amazon Image Constraints

### MAIN Image (Mandatory Compliance)

| Rule | Requirement |
|------|-------------|
| Background | Pure white (RGB 255,255,255) or transparent |
| Content | Product only - no props, accessories, packaging, or decorative elements |
| Text/Graphics | None allowed - no logos, text, watermarks, badges, or borders |
| Fill ratio | Product must occupy ≥85% of frame |
| Accuracy | Must be actual product photograph, not AI-generated representation |
| Resolution | Minimum 1000px on longest side, recommended 2000px+ |
| Format | JPEG or PNG, sRGB color space |

### Secondary Images (Guidelines)

| Allowed | Not Allowed |
|---------|-------------|
| Lifestyle/context shots | Medical or health claims |
| Infographics with facts | Unverifiable claims (awards, endorsements) |
| Multiple angles | Pricing or promotional text |
| Size comparisons | Competitor references |
| Usage scenarios | Misleading representations |

**Key Rule**: The bottle shape and label must remain identical to the uploaded product in all images.

---

## 3. Output Image Set Definition

| Variant | Name | Aspect Ratio | Dimensions | Purpose |
|---------|------|--------------|------------|---------|
| MAIN | Main product | 1:1 | 2000×2000 | Primary listing image, product on white |
| LIFESTYLE | Lifestyle with model | 4:5 | 1600×2000 | Context shot with gender-appropriate model |
| INFOGRAPHIC | Notes infographic | 1:1 | 2000×2000 | Top/Middle/Base notes visualization |
| MOOD | Brand mood/usage | 4:5 | 1600×2000 | Occasion, time-of-day, season context |

### File Naming Convention

```
{product_slug}_{variant}_{timestamp}.{ext}

Examples:
midnight-rose-edp_MAIN_20240115T143022.png
midnight-rose-edp_LIFESTYLE_20240115T143022.jpg
midnight-rose-edp_INFOGRAPHIC_20240115T143022.png
midnight-rose-edp_MOOD_20240115T143022.jpg
```

### ZIP Package Contents

```
midnight-rose-edp_20240115T143022.zip
├── midnight-rose-edp_MAIN_20240115T143022.png
├── midnight-rose-edp_LIFESTYLE_20240115T143022.jpg
├── midnight-rose-edp_INFOGRAPHIC_20240115T143022.png
├── midnight-rose-edp_MOOD_20240115T143022.jpg
├── compliance.json
└── input.json
```

---

## 4. Data Model Types

See `/src/types.ts` for full TypeScript definitions.

### Summary

- **ProductInput**: User-provided product information
- **BrandKit**: Extracted/derived brand identity (palette, style flags, text rules)
- **ImageJob**: Generation job state and metadata
- **ImageVariantSpec**: Configuration for each image variant
- **ComplianceReport**: MAIN image validation results

---

## 5. Risks and Mitigations

### Risk 1: Generative Text Accuracy

**Problem**: Gemini may generate misspelled or incorrect text in images.

**Mitigations**:
- Generate backgrounds/scenes only via Gemini
- Render all text locally using sharp/canvas with verified input
- Include negative prompt constraints: "no text, no labels, no watermarks"
- Post-generation OCR check to detect unwanted text

### Risk 2: Product Mismatch

**Problem**: AI-generated scenes may alter bottle shape, label, or cap.

**Mitigations**:
- Never regenerate the product itself
- Use cutout + compositing workflow: extract bottle → generate scene → composite
- Perceptual hash comparison between original and final product region
- Manual review checkpoint before export

### Risk 3: Amazon Policy Rejection

**Problem**: Generated images may violate Amazon listing policies.

**Mitigations**:
- Automated compliance checks (white background, fill ratio, no text detection)
- Generate structured ComplianceReport with pass/fail flags
- Block download if MAIN image fails critical checks
- Include human review checklist in export

---

## 6. Human Review Checklist

Include this checklist in the ZIP export as `REVIEW_CHECKLIST.md`:

```markdown
# Pre-Upload Review Checklist

## MAIN Image
- [ ] Background is pure white with no gradients or shadows
- [ ] Product fills at least 85% of the frame
- [ ] No text, logos, or watermarks visible
- [ ] Product appearance matches actual item exactly
- [ ] Image is sharp and well-lit
- [ ] No props, accessories, or packaging visible

## Lifestyle Image
- [ ] Bottle shape and label match uploaded product exactly
- [ ] Model appearance is appropriate and non-offensive
- [ ] No unintended text or logos in scene
- [ ] Scene context matches product positioning (luxury, casual, etc.)

## Infographic Image
- [ ] All fragrance notes are spelled correctly
- [ ] No false claims or unverifiable statements
- [ ] Text is legible at thumbnail size
- [ ] Layout is clean and professional

## Mood Image
- [ ] Product representation is accurate
- [ ] Scene matches vibe keywords provided
- [ ] No inappropriate or misleading context
- [ ] Brand colors are consistent

## General
- [ ] All images meet Amazon's technical requirements
- [ ] No competitor references or comparisons
- [ ] No pricing or promotional content
- [ ] Ready for live listing upload
```

---

## 7. API Endpoints

| Endpoint | Method | Purpose |
|----------|--------|---------|
| `/api/analyze` | POST | Upload photo, extract BrandKit |
| `/api/generate` | POST | Trigger 4-image generation pipeline |
| `/api/status/:jobId` | GET | Poll generation progress |
| `/api/export/:jobId` | GET | Download ZIP package |

---

## 8. Success Metrics

- **Generation success rate**: >95% of jobs complete without error
- **MAIN image compliance rate**: >99% pass automated checks
- **User satisfaction**: <2 regeneration attempts per session average
- **Export completion**: >90% of started sessions download final ZIP

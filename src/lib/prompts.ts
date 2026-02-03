/**
 * Prompt Templating System for Amazon Perfume Listing Images
 *
 * This module provides consistent, brand-aware prompts for generating
 * Amazon-compliant perfume listing images via Gemini API.
 */

import type { BrandKit, ProductInput, GenderTarget, StyleFlag } from '@/types';

// ============================================================================
// Negative Constraints - Appended to ALL prompts
// ============================================================================

/**
 * Universal negative constraints applied to every generated prompt.
 * These prevent common AI image generation issues.
 */
export const NEGATIVE_CONSTRAINTS = [
  // Text and branding issues
  'no misspelled text',
  'no random logos',
  'no watermarks',
  'no inaccurate brand name',
  'no price tags',
  'no discount badges',
  'no promotional text',

  // Product integrity issues
  'no extra bottles',
  'no changed label',
  'no changed cap',
  'no altered product shape',
  'no distorted proportions',

  // Quality issues
  'no deformed hands',
  'no blurry elements',
  'no low resolution',
  'no jpeg artifacts',
  'no color banding',

  // Compliance issues
  'no medical claims',
  'no unverified endorsements',
  'no competitor references',
] as const;

/**
 * MAIN image specific forbidden elements (Amazon compliance).
 */
export const MAIN_IMAGE_FORBIDDEN = [
  'no text overlays',
  'no props',
  'no watermarks',
  'no packaging',
  'no hands',
  'no human body parts',
  'no reflections that alter label',
  'no shadows that obscure product',
  'no background elements',
  'no decorative graphics',
  'no badges or icons',
  'no borders or frames',
  'no color overlays',
  'no product shape changes',
  'no multiple products',
  'no accessories',
] as const;

/**
 * Get the full negative constraints string for appending to prompts.
 */
export function getNegativeConstraints(variant: 'MAIN' | 'LIFESTYLE' | 'INFOGRAPHIC' | 'MOOD'): string {
  const base = NEGATIVE_CONSTRAINTS.join(', ');

  if (variant === 'MAIN') {
    return `${base}, ${MAIN_IMAGE_FORBIDDEN.join(', ')}`;
  }

  return base;
}

// ============================================================================
// Brand-Aware System Block
// ============================================================================

/**
 * Builds a brand-aware system context block that establishes visual identity.
 * This block should be prepended to all image generation prompts.
 */
export function buildBrandAwareSystemBlock(brandKit: BrandKit): string {
  const colorList = brandKit.colorPalette.slice(0, 6).join(', ');
  const styleDescription = describeStyleFlags(brandKit.styleFlags);
  const textStyleDesc = describeTextStyle(brandKit.textStyle);
  const layoutDesc = describeLayoutRules(brandKit.layoutRules);

  return `=== BRAND IDENTITY SYSTEM ===

COLOR PALETTE:
Primary: ${brandKit.primaryColor}
Accent: ${brandKit.accentColor}
Full palette: ${colorList}
Safe background: ${brandKit.safeBackgroundColor}

VISUAL STYLE:
${styleDescription}

TEXT GUIDELINES:
${textStyleDesc}

LAYOUT RULES:
${layoutDesc}

QUALITY STANDARD:
- Premium product photography aesthetic
- Luxury brand positioning
- High-end fashion editorial style
- Professional studio lighting
- Sharp focus on key elements
- Color accuracy and consistency

=== END BRAND IDENTITY ===`;
}

function describeStyleFlags(flags: StyleFlag[]): string {
  const descriptions: string[] = [];

  if (flags.includes('minimal')) {
    descriptions.push('Clean, uncluttered compositions with generous whitespace');
  }
  if (flags.includes('ornate')) {
    descriptions.push('Rich, detailed elements with sophisticated embellishments');
  }
  if (flags.includes('rounded')) {
    descriptions.push('Soft, curved shapes and gentle transitions');
  }
  if (flags.includes('sharp')) {
    descriptions.push('Crisp edges and precise geometric forms');
  }
  if (flags.includes('modern')) {
    descriptions.push('Contemporary aesthetic with current design trends');
  }
  if (flags.includes('classic')) {
    descriptions.push('Timeless elegance with traditional refinement');
  }

  return descriptions.length > 0 ? descriptions.join('\n') : 'Balanced, versatile aesthetic';
}

function describeTextStyle(textStyle: BrandKit['textStyle']): string {
  const weight = textStyle.fontWeight <= 300 ? 'Light' : textStyle.fontWeight >= 600 ? 'Bold' : 'Regular';
  const spacing = textStyle.letterSpacing === 'wide' ? 'generous spacing' : textStyle.letterSpacing === 'tight' ? 'compact spacing' : 'normal spacing';
  const casing = textStyle.textCase === 'uppercase' ? 'ALL CAPS' : textStyle.textCase === 'lowercase' ? 'lowercase' : 'Title Case';

  return `- Font weight: ${weight} (${textStyle.fontWeight})
- Letter spacing: ${spacing}
- Text case: ${casing}
- Maximum ${textStyle.maxWordsPerBlock} words per text block
- Short, impactful phrases only`;
}

function describeLayoutRules(rules: BrandKit['layoutRules']): string {
  return `- Safe margins: ${rules.safeMarginPercent}% from edges
- Alignment: ${rules.alignment}
- Spacing density: ${rules.spacing}`;
}

// ============================================================================
// MAIN Image Prompt
// ============================================================================

/**
 * Builds prompt for MAIN Amazon listing image.
 *
 * CRITICAL: MAIN image must be the real product photo only.
 * This prompt is for compliance guidance, not for AI generation of the product.
 */
export function buildMainImagePrompt(input: ProductInput, brandKit: BrandKit): string {
  const brandBlock = buildBrandAwareSystemBlock(brandKit);

  return `${brandBlock}

=== MAIN PRODUCT IMAGE ===

SUBJECT: ${input.productName}${input.brandName ? ` by ${input.brandName}` : ''}
SIZE: ${input.bottleSize}

REQUIREMENTS (Amazon Compliance):
1. Pure white background (RGB 255, 255, 255)
2. Product occupies 85% or more of frame
3. Product centered with equal margins
4. No rotation - product shown upright
5. Accurate color representation
6. Sharp focus throughout

FORBIDDEN ELEMENTS:
${MAIN_IMAGE_FORBIDDEN.map((item) => `- ${item.replace('no ', '').toUpperCase()}`).join('\n')}

TECHNICAL SPECIFICATIONS:
- Aspect ratio: 1:1 (square)
- Resolution: 2000x2000 pixels minimum
- Format: PNG with transparency or solid white
- Color space: sRGB

LIGHTING:
- Soft, even studio lighting
- Minimal shadows (small, soft drop shadow acceptable)
- No harsh highlights that obscure label
- True color representation

NOTE: The MAIN image must use the actual uploaded product photo.
Do NOT generate or alter the product appearance.
Only background removal and placement adjustments are permitted.

NEGATIVE: ${getNegativeConstraints('MAIN')}`;
}

// ============================================================================
// Lifestyle Prompt
// ============================================================================

/**
 * Gender-specific model descriptions for lifestyle scenes.
 */
const MODEL_DESCRIPTIONS: Record<GenderTarget, string> = {
  male: 'sophisticated man in his early 30s, well-groomed with refined features, confident and relaxed posture, wearing understated luxury attire',
  female: 'elegant woman in her early 30s, graceful with refined features, poised and confident, wearing sophisticated designer attire',
  unisex: 'stylish androgynous model with contemporary aesthetic, confident and approachable, wearing modern minimalist attire',
};

/**
 * Builds prompt for lifestyle scene with model.
 *
 * @param input - Product input data
 * @param brandKit - Brand identity kit
 * @param genderOverride - Optional override for model gender (uses input.genderTarget if not provided)
 */
export function buildLifestylePrompt(
  input: ProductInput,
  brandKit: BrandKit,
  genderOverride?: GenderTarget
): string {
  const brandBlock = buildBrandAwareSystemBlock(brandKit);
  const gender = genderOverride || input.genderTarget;
  const modelDesc = MODEL_DESCRIPTIONS[gender];
  const vibes = input.vibeKeywords.slice(0, 4).join(', ');
  const sceneContext = inferSceneContext(input.vibeKeywords);
  const timeOfDay = inferTimeOfDay(input.vibeKeywords);

  return `${brandBlock}

=== LIFESTYLE SCENE WITH MODEL ===

PRODUCT: ${input.productName}${input.brandName ? ` by ${input.brandName}` : ''}

MODEL REQUIREMENTS:
- ${modelDesc}
- Natural, unstaged appearance
- Suggesting the fragrance experience without literal application
- Hands visible but NOT holding the product directly in this scene

SCENE COMPOSITION:
- Setting: ${sceneContext}
- Time of day: ${timeOfDay}
- Mood: ${vibes}
- Camera style: Editorial fashion photography, shallow depth of field
- Lighting: Natural with subtle fill, golden hour quality

PRODUCT PLACEMENT:
- The perfume bottle should be visible in the scene
- Product label must remain IDENTICAL to the uploaded reference
- Bottle shape must NOT be altered or distorted
- Position: Elegant placement on a surface or held naturally
- Scale: Accurate to real product size

BRAND CONSISTENCY:
- Color grading aligned with palette: ${brandKit.colorPalette.slice(0, 3).join(', ')}
- Scene elements complement brand aesthetic
- Premium, aspirational environment

IMPORTANT RESTRICTIONS:
- NO misleading claims about the fragrance
- NO celebrity lookalikes or endorsement suggestions
- NO medical or health benefit implications
- NO explicit or suggestive content
- Product must be clearly identifiable
- Label text must be legible and accurate

TECHNICAL SPECIFICATIONS:
- Aspect ratio: 4:5 (portrait)
- Resolution: 1600x2000 pixels
- Style: High-end editorial, luxury brand aesthetic

NEGATIVE: ${getNegativeConstraints('LIFESTYLE')}, no product label changes, no bottle shape alterations, no misleading endorsements`;
}

// ============================================================================
// Notes Infographic Prompt
// ============================================================================

/**
 * Builds prompt for fragrance notes infographic.
 *
 * This generates a BACKGROUND only. Text will be rendered locally for accuracy.
 */
export function buildNotesInfographicPrompt(input: ProductInput, brandKit: BrandKit): string {
  const brandBlock = buildBrandAwareSystemBlock(brandKit);
  const notesSummary = formatNotesForPrompt(input);

  return `${brandBlock}

=== NOTES INFOGRAPHIC BACKGROUND ===

PURPOSE: Background for fragrance notes visualization

FRAGRANCE PROFILE:
${notesSummary}

DESIGN REQUIREMENTS:
1. HIERARCHY VISUALIZATION:
   - Top section (highest): Light, airy, ethereal elements
   - Middle section (center): Balanced, floral/herbal motifs
   - Base section (lowest): Rich, deep, grounding elements

2. VISUAL STYLE:
   - Abstract, elegant representation of scent layers
   - Subtle gradient from light (top) to deep (bottom)
   - Incorporate brand colors: ${brandKit.primaryColor}, ${brandKit.accentColor}
   - Geometric or organic shapes suggesting fragrance notes

3. LAYOUT FOR TEXT OVERLAY:
   - Leave clear space for three text blocks (top, middle, base)
   - Each text block area: approximately 20% width, centered
   - Minimum 15% margin from all edges
   - Background should not compete with overlaid text

4. ICONOGRAPHY SUGGESTIONS:
   - Simple, minimal icons representing note categories
   - Line art style matching brand aesthetic
   - Icons should be subtle, not dominant

5. NO TEXT IN IMAGE:
   - Do NOT include any text, labels, or words
   - All text will be added programmatically later
   - This ensures perfect spelling and typography

TECHNICAL SPECIFICATIONS:
- Aspect ratio: 1:1 (square)
- Resolution: 2000x2000 pixels
- Style: Clean, sophisticated, premium infographic background
- Color space: sRGB

TEXT THAT WILL BE OVERLAID (for context only):
TOP NOTES: ${input.topNotes.slice(0, 4).join(', ')}
MIDDLE NOTES: ${input.middleNotes.slice(0, 4).join(', ')}
BASE NOTES: ${input.baseNotes.slice(0, 4).join(', ')}

Keep text blocks short (3-5 words each maximum).

NEGATIVE: ${getNegativeConstraints('INFOGRAPHIC')}, no text, no words, no labels, no typography, no letters, no numbers, no paragraphs`;
}

function formatNotesForPrompt(input: ProductInput): string {
  const top = input.topNotes.slice(0, 4).join(', ') || 'Fresh opening notes';
  const middle = input.middleNotes.slice(0, 4).join(', ') || 'Floral heart notes';
  const base = input.baseNotes.slice(0, 4).join(', ') || 'Warm base notes';

  return `TOP (opening): ${top}
HEART (middle): ${middle}
BASE (lasting): ${base}`;
}

// ============================================================================
// Brand Mood Prompt
// ============================================================================

/**
 * Builds prompt for brand mood/usage context image.
 */
export function buildBrandMoodPrompt(input: ProductInput, brandKit: BrandKit): string {
  const brandBlock = buildBrandAwareSystemBlock(brandKit);
  const vibes = input.vibeKeywords.join(', ');
  const seasonContext = inferSeasonContext(input.vibeKeywords);
  const usageContext = inferUsageContext(input.vibeKeywords);
  const timeContext = inferTimeOfDay(input.vibeKeywords);

  return `${brandBlock}

=== BRAND MOOD / USAGE CONTEXT ===

PRODUCT: ${input.productName}${input.brandName ? ` by ${input.brandName}` : ''}
VIBE KEYWORDS: ${vibes}

SCENE CONCEPT:
Create an evocative, atmospheric image that suggests when and how this fragrance is worn.

USAGE CONTEXT:
- Time of day: ${timeContext}
- Season: ${seasonContext}
- Occasion: ${usageContext}

MOOD REQUIREMENTS:
1. ATMOSPHERIC:
   - ${vibes} feeling throughout
   - Subtle, suggestive rather than literal
   - Evokes the fragrance experience without showing application

2. PREMIUM AESTHETIC:
   - Luxury brand positioning
   - High-end lifestyle imagery
   - Editorial quality composition

3. BRAND PALETTE INTEGRATION:
   - Primary tones: ${brandKit.primaryColor}
   - Accent highlights: ${brandKit.accentColor}
   - Color grading: Cohesive with brand identity
   - Avoid colors that clash with palette

4. SCENE ELEMENTS:
   ${buildMoodSceneElements(input.vibeKeywords, seasonContext, timeContext)}

5. PRODUCT PLACEMENT:
   - Perfume bottle featured prominently but naturally
   - Product label must remain IDENTICAL to reference
   - Bottle shape must NOT be altered
   - Elegant positioning that feels organic to scene

IMPORTANT:
- No people in this image (use lifestyle image for models)
- Focus on environment, texture, and atmosphere
- Suggest the world of the fragrance wearer
- Premium, aspirational, yet attainable aesthetic

TECHNICAL SPECIFICATIONS:
- Aspect ratio: 4:5 (portrait)
- Resolution: 1600x2000 pixels
- Style: Luxury brand campaign, editorial mood photography
- Lighting: Dramatic yet refined, appropriate for time of day

NEGATIVE: ${getNegativeConstraints('MOOD')}, no people, no hands, no body parts, no text, no product label changes`;
}

function buildMoodSceneElements(vibes: string[], season: string, time: string): string {
  const elements: string[] = [];

  // Season-based elements
  if (season.includes('Spring')) {
    elements.push('Fresh blooms, soft morning light, dewy textures');
  } else if (season.includes('Summer')) {
    elements.push('Warm golden light, natural textures, outdoor elegance');
  } else if (season.includes('Autumn')) {
    elements.push('Rich warm tones, textured fabrics, intimate settings');
  } else if (season.includes('Winter')) {
    elements.push('Cozy luxury, warm lighting, refined indoor scenes');
  }

  // Time-based elements
  if (time.includes('Evening') || time.includes('Night')) {
    elements.push('Dramatic shadows, candlelight or city lights, sophisticated ambiance');
  } else if (time.includes('Morning')) {
    elements.push('Soft natural light, fresh atmosphere, clean surfaces');
  }

  // Vibe-based elements
  const vibeStr = vibes.join(' ').toLowerCase();
  if (vibeStr.includes('romantic')) {
    elements.push('Soft textures, intimate scale, warm tones');
  }
  if (vibeStr.includes('mysterious')) {
    elements.push('Deep shadows, intriguing details, enigmatic atmosphere');
  }
  if (vibeStr.includes('fresh')) {
    elements.push('Clean lines, bright accents, airy composition');
  }
  if (vibeStr.includes('luxurious')) {
    elements.push('Premium materials, refined details, opulent textures');
  }

  return elements.length > 0 ? elements.join('\n   - ') : 'Sophisticated, evocative environment';
}

// ============================================================================
// Context Inference Helpers
// ============================================================================

function inferSceneContext(vibeKeywords: string[]): string {
  const vibes = vibeKeywords.map((k) => k.toLowerCase());

  if (vibes.some((k) => ['urban', 'city', 'modern', 'metropolitan'].includes(k))) {
    return 'Upscale urban environment - luxury hotel, penthouse, or boutique';
  }
  if (vibes.some((k) => ['nature', 'fresh', 'outdoor', 'garden'].includes(k))) {
    return 'Elegant outdoor setting - manicured garden, terrace, or countryside estate';
  }
  if (vibes.some((k) => ['romantic', 'intimate', 'evening', 'sensual'].includes(k))) {
    return 'Intimate, refined interior - private lounge, boudoir, or candlelit room';
  }
  if (vibes.some((k) => ['beach', 'summer', 'tropical', 'coastal'].includes(k))) {
    return 'Sophisticated coastal setting - yacht deck, beach club, or seaside villa';
  }
  if (vibes.some((k) => ['winter', 'cozy', 'warm', 'fireplace'].includes(k))) {
    return 'Luxurious winter interior - ski lodge, library, or fireside setting';
  }

  return 'Sophisticated, versatile environment suggesting refined taste';
}

function inferTimeOfDay(vibeKeywords: string[]): string {
  const vibes = vibeKeywords.map((k) => k.toLowerCase());

  if (vibes.some((k) => ['evening', 'night', 'dark', 'mysterious', 'sensual'].includes(k))) {
    return 'Evening / Night - dramatic lighting, city lights or candlelight';
  }
  if (vibes.some((k) => ['morning', 'fresh', 'light', 'bright', 'energetic'].includes(k))) {
    return 'Morning - soft natural light, fresh atmosphere';
  }
  if (vibes.some((k) => ['sunset', 'golden', 'warm', 'romantic'].includes(k))) {
    return 'Golden hour - warm, romantic lighting';
  }

  return 'Timeless - balanced, flattering light suitable for any time';
}

function inferSeasonContext(vibeKeywords: string[]): string {
  const vibes = vibeKeywords.map((k) => k.toLowerCase());

  if (vibes.some((k) => ['spring', 'fresh', 'floral', 'light', 'bloom'].includes(k))) {
    return 'Spring - fresh, blooming, renewal';
  }
  if (vibes.some((k) => ['summer', 'beach', 'tropical', 'sun', 'bright'].includes(k))) {
    return 'Summer - warm, vibrant, carefree';
  }
  if (vibes.some((k) => ['autumn', 'fall', 'spicy', 'warm', 'cozy'].includes(k))) {
    return 'Autumn - rich, warm, sophisticated';
  }
  if (vibes.some((k) => ['winter', 'cold', 'snow', 'holiday', 'festive'].includes(k))) {
    return 'Winter - cozy, intimate, celebratory';
  }

  return 'All seasons - versatile, timeless appeal';
}

function inferUsageContext(vibeKeywords: string[]): string {
  const vibes = vibeKeywords.map((k) => k.toLowerCase());

  if (vibes.some((k) => ['date', 'romantic', 'evening', 'sensual', 'intimate'].includes(k))) {
    return 'Special occasions, romantic evenings, date nights';
  }
  if (vibes.some((k) => ['work', 'professional', 'office', 'meeting', 'business'].includes(k))) {
    return 'Professional settings, business meetings, office wear';
  }
  if (vibes.some((k) => ['casual', 'everyday', 'daily', 'daytime'].includes(k))) {
    return 'Everyday elegance, casual outings, daily wear';
  }
  if (vibes.some((k) => ['party', 'celebration', 'night out', 'club', 'event'].includes(k))) {
    return 'Celebrations, parties, special events, nights out';
  }
  if (vibes.some((k) => ['outdoor', 'sport', 'active', 'fresh', 'energetic'].includes(k))) {
    return 'Active lifestyle, outdoor activities, sporty occasions';
  }

  return 'Versatile occasions from day to evening';
}

// ============================================================================
// Analysis Prompt (kept for BrandKit extraction)
// ============================================================================

/**
 * Builds prompt for analyzing product image to extract BrandKit.
 */
export function buildAnalysisPrompt(): string {
  return `Analyze this perfume bottle image for brand kit extraction.

Extract the following and return as valid JSON:

1. COLORS (3-6 dominant hex codes):
   - Primary bottle/cap color
   - Label colors
   - Accent colors
   - Background-safe light color

2. STYLE FLAGS (choose applicable):
   - minimal OR ornate
   - rounded OR sharp
   - modern OR classic

3. TEXT STYLE RECOMMENDATION:
   - fontWeight: 300 (light), 400 (regular), or 600 (bold)
   - letterSpacing: tight, normal, or wide
   - textCase: uppercase, titlecase, or lowercase
   - maxWordsPerBlock: 3-6

4. LAYOUT RULES:
   - safeMarginPercent: 10-20
   - alignment: left, center, or right
   - spacing: compact, balanced, or airy

5. DESCRIPTION:
   Brief description of the bottle design aesthetic.

Return ONLY valid JSON in this exact format:
{
  "colors": ["#hex1", "#hex2", "#hex3", "#hex4"],
  "styleFlags": ["flag1", "flag2"],
  "textStyle": {
    "fontWeight": 400,
    "letterSpacing": "normal",
    "textCase": "titlecase",
    "maxWordsPerBlock": 5
  },
  "layoutRules": {
    "safeMarginPercent": 12,
    "alignment": "center",
    "spacing": "balanced"
  },
  "description": "Brief description"
}`;
}

// ============================================================================
// Utility: Get Complete Prompt with All Components
// ============================================================================

export interface PromptComponents {
  systemBlock: string;
  mainPrompt: string;
  negativeConstraints: string;
  fullPrompt: string;
}

/**
 * Gets all prompt components for a specific variant.
 */
export function getPromptComponents(
  variant: 'MAIN' | 'LIFESTYLE' | 'INFOGRAPHIC' | 'MOOD',
  input: ProductInput,
  brandKit: BrandKit,
  options?: { genderOverride?: GenderTarget }
): PromptComponents {
  const systemBlock = buildBrandAwareSystemBlock(brandKit);
  let mainPrompt: string;

  switch (variant) {
    case 'MAIN':
      mainPrompt = buildMainImagePrompt(input, brandKit);
      break;
    case 'LIFESTYLE':
      mainPrompt = buildLifestylePrompt(input, brandKit, options?.genderOverride);
      break;
    case 'INFOGRAPHIC':
      mainPrompt = buildNotesInfographicPrompt(input, brandKit);
      break;
    case 'MOOD':
      mainPrompt = buildBrandMoodPrompt(input, brandKit);
      break;
  }

  const negativeConstraints = getNegativeConstraints(variant);

  return {
    systemBlock,
    mainPrompt,
    negativeConstraints,
    fullPrompt: mainPrompt, // mainPrompt already includes system block and negatives
  };
}

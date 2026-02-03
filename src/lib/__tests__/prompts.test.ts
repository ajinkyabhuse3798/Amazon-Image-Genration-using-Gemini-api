/**
 * Unit tests for prompt templating system
 *
 * These tests verify prompt structure, content requirements, and consistency.
 * Snapshot tests ensure prompts don't change unexpectedly.
 */

import {
  buildBrandAwareSystemBlock,
  buildMainImagePrompt,
  buildLifestylePrompt,
  buildNotesInfographicPrompt,
  buildBrandMoodPrompt,
  buildAnalysisPrompt,
  getNegativeConstraints,
  getPromptComponents,
  NEGATIVE_CONSTRAINTS,
  MAIN_IMAGE_FORBIDDEN,
} from '../prompts';
import type { ProductInput, BrandKit } from '@/types';

// ============================================================================
// Sample Test Data
// ============================================================================

const sampleBrandKit: BrandKit = {
  colorPalette: ['#2C1810', '#D4A574', '#8B4513', '#F5E6D3', '#1A0F0A', '#C9B896'],
  primaryColor: '#2C1810',
  accentColor: '#D4A574',
  safeBackgroundColor: '#F5E6D3',
  styleFlags: ['modern', 'minimal', 'sharp'],
  textStyle: {
    fontWeight: 300,
    letterSpacing: 'wide',
    textCase: 'uppercase',
    maxWordsPerBlock: 4,
  },
  layoutRules: {
    safeMarginPercent: 15,
    alignment: 'center',
    spacing: 'airy',
  },
  extractedAt: '2024-01-15T10:30:00Z',
};

const sampleProductInput: ProductInput = {
  productName: 'Midnight Rose EDP',
  genderTarget: 'female',
  topNotes: ['bergamot', 'pink pepper', 'pear'],
  middleNotes: ['rose', 'peony', 'jasmine'],
  baseNotes: ['musk', 'amber', 'sandalwood', 'vanilla'],
  vibeKeywords: ['romantic', 'evening', 'luxurious', 'mysterious'],
  bottleSize: '100ml',
  brandName: 'Luxe Parfums',
  uploadedImagePath: '/data/uploads/test-bottle.jpg',
  submittedAt: '2024-01-15T10:35:00Z',
};

const sampleMaleInput: ProductInput = {
  ...sampleProductInput,
  productName: 'Dark Oud Intense',
  genderTarget: 'male',
  topNotes: ['cardamom', 'saffron', 'bergamot'],
  middleNotes: ['oud', 'leather', 'rose'],
  baseNotes: ['amber', 'musk', 'vetiver'],
  vibeKeywords: ['bold', 'mysterious', 'evening', 'sophisticated'],
};

const sampleUnisexInput: ProductInput = {
  ...sampleProductInput,
  productName: 'Pure Elements',
  genderTarget: 'unisex',
  topNotes: ['citrus', 'green tea'],
  middleNotes: ['white flowers', 'iris'],
  baseNotes: ['cedar', 'white musk'],
  vibeKeywords: ['fresh', 'modern', 'everyday', 'clean'],
};

// ============================================================================
// Negative Constraints Tests
// ============================================================================

describe('Negative Constraints', () => {
  test('NEGATIVE_CONSTRAINTS contains essential restrictions', () => {
    expect(NEGATIVE_CONSTRAINTS).toContain('no misspelled text');
    expect(NEGATIVE_CONSTRAINTS).toContain('no watermarks');
    expect(NEGATIVE_CONSTRAINTS).toContain('no changed label');
    expect(NEGATIVE_CONSTRAINTS).toContain('no deformed hands');
    expect(NEGATIVE_CONSTRAINTS).toContain('no medical claims');
  });

  test('MAIN_IMAGE_FORBIDDEN contains Amazon compliance restrictions', () => {
    expect(MAIN_IMAGE_FORBIDDEN).toContain('no text overlays');
    expect(MAIN_IMAGE_FORBIDDEN).toContain('no props');
    expect(MAIN_IMAGE_FORBIDDEN).toContain('no hands');
    expect(MAIN_IMAGE_FORBIDDEN).toContain('no packaging');
    expect(MAIN_IMAGE_FORBIDDEN).toContain('no product shape changes');
  });

  test('getNegativeConstraints returns correct constraints for MAIN', () => {
    const constraints = getNegativeConstraints('MAIN');
    expect(constraints).toContain('no text overlays');
    expect(constraints).toContain('no props');
    expect(constraints).toContain('no watermarks');
  });

  test('getNegativeConstraints returns base constraints for non-MAIN variants', () => {
    const lifestyle = getNegativeConstraints('LIFESTYLE');
    const infographic = getNegativeConstraints('INFOGRAPHIC');
    const mood = getNegativeConstraints('MOOD');

    // Should contain base constraints
    expect(lifestyle).toContain('no watermarks');
    expect(infographic).toContain('no watermarks');
    expect(mood).toContain('no watermarks');

    // Should NOT contain MAIN-specific constraints
    expect(lifestyle).not.toContain('no text overlays');
    expect(infographic).not.toContain('no text overlays');
    expect(mood).not.toContain('no text overlays');
  });
});

// ============================================================================
// Brand-Aware System Block Tests
// ============================================================================

describe('buildBrandAwareSystemBlock', () => {
  test('includes color palette information', () => {
    const block = buildBrandAwareSystemBlock(sampleBrandKit);

    expect(block).toContain('Primary: #2C1810');
    expect(block).toContain('Accent: #D4A574');
    expect(block).toContain('Safe background: #F5E6D3');
  });

  test('includes style flag descriptions', () => {
    const block = buildBrandAwareSystemBlock(sampleBrandKit);

    expect(block).toContain('Contemporary aesthetic');
    expect(block).toContain('Clean, uncluttered');
    expect(block).toContain('Crisp edges');
  });

  test('includes text style guidance', () => {
    const block = buildBrandAwareSystemBlock(sampleBrandKit);

    expect(block).toContain('Font weight: Light');
    expect(block).toContain('generous spacing');
    expect(block).toContain('ALL CAPS');
    expect(block).toContain('Maximum 4 words');
  });

  test('includes layout rules', () => {
    const block = buildBrandAwareSystemBlock(sampleBrandKit);

    expect(block).toContain('Safe margins: 15%');
    expect(block).toContain('Alignment: center');
    expect(block).toContain('Spacing density: airy');
  });

  test('snapshot: brand system block', () => {
    const block = buildBrandAwareSystemBlock(sampleBrandKit);
    expect(block).toMatchSnapshot();
  });
});

// ============================================================================
// MAIN Image Prompt Tests
// ============================================================================

describe('buildMainImagePrompt', () => {
  test('includes product information', () => {
    const prompt = buildMainImagePrompt(sampleProductInput, sampleBrandKit);

    expect(prompt).toContain('Midnight Rose EDP');
    expect(prompt).toContain('Luxe Parfums');
    expect(prompt).toContain('100ml');
  });

  test('includes Amazon compliance requirements', () => {
    const prompt = buildMainImagePrompt(sampleProductInput, sampleBrandKit);

    expect(prompt).toContain('Pure white background');
    expect(prompt).toContain('85%');
    expect(prompt).toContain('centered');
  });

  test('includes all forbidden elements', () => {
    const prompt = buildMainImagePrompt(sampleProductInput, sampleBrandKit);

    expect(prompt).toContain('TEXT OVERLAYS');
    expect(prompt).toContain('PROPS');
    expect(prompt).toContain('HANDS');
    expect(prompt).toContain('WATERMARKS');
  });

  test('includes technical specifications', () => {
    const prompt = buildMainImagePrompt(sampleProductInput, sampleBrandKit);

    expect(prompt).toContain('1:1');
    expect(prompt).toContain('2000x2000');
    expect(prompt).toContain('sRGB');
  });

  test('includes negative constraints', () => {
    const prompt = buildMainImagePrompt(sampleProductInput, sampleBrandKit);

    expect(prompt).toContain('NEGATIVE:');
    expect(prompt).toContain('no text overlays');
    expect(prompt).toContain('no product shape changes');
  });

  test('emphasizes no AI generation of product', () => {
    const prompt = buildMainImagePrompt(sampleProductInput, sampleBrandKit);

    expect(prompt).toContain('actual uploaded product photo');
    expect(prompt).toContain('Do NOT generate or alter');
  });

  test('snapshot: MAIN image prompt', () => {
    const prompt = buildMainImagePrompt(sampleProductInput, sampleBrandKit);
    expect(prompt).toMatchSnapshot();
  });
});

// ============================================================================
// Lifestyle Prompt Tests
// ============================================================================

describe('buildLifestylePrompt', () => {
  test('includes correct female model description', () => {
    const prompt = buildLifestylePrompt(sampleProductInput, sampleBrandKit);

    expect(prompt).toContain('elegant woman');
    expect(prompt).toContain('graceful');
    expect(prompt).toContain('sophisticated');
  });

  test('includes correct male model description', () => {
    const prompt = buildLifestylePrompt(sampleMaleInput, sampleBrandKit);

    expect(prompt).toContain('sophisticated man');
    expect(prompt).toContain('well-groomed');
    expect(prompt).toContain('confident');
  });

  test('includes correct unisex model description', () => {
    const prompt = buildLifestylePrompt(sampleUnisexInput, sampleBrandKit);

    expect(prompt).toContain('androgynous');
    expect(prompt).toContain('modern');
  });

  test('respects gender override parameter', () => {
    const prompt = buildLifestylePrompt(sampleProductInput, sampleBrandKit, 'male');

    expect(prompt).toContain('sophisticated man');
    expect(prompt).not.toContain('elegant woman');
  });

  test('includes scene and mood context', () => {
    const prompt = buildLifestylePrompt(sampleProductInput, sampleBrandKit);

    expect(prompt).toContain('romantic');
    expect(prompt).toContain('Evening');
    expect(prompt).toContain('editorial');
  });

  test('includes product integrity requirements', () => {
    const prompt = buildLifestylePrompt(sampleProductInput, sampleBrandKit);

    expect(prompt).toContain('label must remain IDENTICAL');
    expect(prompt).toContain('Bottle shape must NOT be altered');
  });

  test('includes misleading claims restriction', () => {
    const prompt = buildLifestylePrompt(sampleProductInput, sampleBrandKit);

    expect(prompt).toContain('NO misleading claims');
    expect(prompt).toContain('NO celebrity lookalikes');
    expect(prompt).toContain('NO medical');
  });

  test('includes technical specifications', () => {
    const prompt = buildLifestylePrompt(sampleProductInput, sampleBrandKit);

    expect(prompt).toContain('4:5');
    expect(prompt).toContain('1600x2000');
  });

  test('snapshot: lifestyle prompt (female)', () => {
    const prompt = buildLifestylePrompt(sampleProductInput, sampleBrandKit);
    expect(prompt).toMatchSnapshot();
  });

  test('snapshot: lifestyle prompt (male)', () => {
    const prompt = buildLifestylePrompt(sampleMaleInput, sampleBrandKit);
    expect(prompt).toMatchSnapshot();
  });
});

// ============================================================================
// Notes Infographic Prompt Tests
// ============================================================================

describe('buildNotesInfographicPrompt', () => {
  test('includes fragrance notes', () => {
    const prompt = buildNotesInfographicPrompt(sampleProductInput, sampleBrandKit);

    expect(prompt).toContain('bergamot');
    expect(prompt).toContain('rose');
    expect(prompt).toContain('musk');
  });

  test('includes hierarchy structure', () => {
    const prompt = buildNotesInfographicPrompt(sampleProductInput, sampleBrandKit);

    expect(prompt).toContain('Top section');
    expect(prompt).toContain('Middle section');
    expect(prompt).toContain('Base section');
    expect(prompt).toContain('HIERARCHY');
  });

  test('emphasizes NO text in image', () => {
    const prompt = buildNotesInfographicPrompt(sampleProductInput, sampleBrandKit);

    expect(prompt).toContain('NO TEXT IN IMAGE');
    expect(prompt).toContain('Do NOT include any text');
    expect(prompt).toContain('added programmatically');
  });

  test('includes layout guidance for text overlay', () => {
    const prompt = buildNotesInfographicPrompt(sampleProductInput, sampleBrandKit);

    expect(prompt).toContain('clear space');
    expect(prompt).toContain('three text blocks');
    expect(prompt).toContain('margin');
  });

  test('includes short text requirement', () => {
    const prompt = buildNotesInfographicPrompt(sampleProductInput, sampleBrandKit);

    expect(prompt).toContain('3-5 words');
    expect(prompt).toContain('short');
  });

  test('includes iconography suggestions', () => {
    const prompt = buildNotesInfographicPrompt(sampleProductInput, sampleBrandKit);

    expect(prompt).toContain('icon');
    expect(prompt).toContain('Simple');
    expect(prompt).toContain('minimal');
  });

  test('negative constraints forbid text elements', () => {
    const prompt = buildNotesInfographicPrompt(sampleProductInput, sampleBrandKit);

    expect(prompt).toContain('no text');
    expect(prompt).toContain('no words');
    expect(prompt).toContain('no labels');
    expect(prompt).toContain('no typography');
  });

  test('snapshot: notes infographic prompt', () => {
    const prompt = buildNotesInfographicPrompt(sampleProductInput, sampleBrandKit);
    expect(prompt).toMatchSnapshot();
  });
});

// ============================================================================
// Brand Mood Prompt Tests
// ============================================================================

describe('buildBrandMoodPrompt', () => {
  test('includes product and vibe information', () => {
    const prompt = buildBrandMoodPrompt(sampleProductInput, sampleBrandKit);

    expect(prompt).toContain('Midnight Rose EDP');
    expect(prompt).toContain('romantic');
    expect(prompt).toContain('evening');
    expect(prompt).toContain('luxurious');
  });

  test('includes seasonal context', () => {
    const prompt = buildBrandMoodPrompt(sampleProductInput, sampleBrandKit);

    // Should infer context from vibes
    expect(prompt).toContain('Season:');
    expect(prompt).toContain('Time of day:');
    expect(prompt).toContain('Occasion:');
  });

  test('includes brand palette integration', () => {
    const prompt = buildBrandMoodPrompt(sampleProductInput, sampleBrandKit);

    expect(prompt).toContain('#2C1810');
    expect(prompt).toContain('#D4A574');
    expect(prompt).toContain('palette');
  });

  test('includes premium aesthetic requirements', () => {
    const prompt = buildBrandMoodPrompt(sampleProductInput, sampleBrandKit);

    expect(prompt).toContain('Premium');
    expect(prompt).toContain('Luxury');
    expect(prompt).toContain('aspirational');
  });

  test('forbids people in mood image', () => {
    const prompt = buildBrandMoodPrompt(sampleProductInput, sampleBrandKit);

    expect(prompt).toContain('No people');
    expect(prompt).toContain('no hands');
    expect(prompt).toContain('no body parts');
  });

  test('includes product integrity requirements', () => {
    const prompt = buildBrandMoodPrompt(sampleProductInput, sampleBrandKit);

    expect(prompt).toContain('label must remain IDENTICAL');
    expect(prompt).toContain('Bottle shape must NOT be altered');
  });

  test('includes technical specifications', () => {
    const prompt = buildBrandMoodPrompt(sampleProductInput, sampleBrandKit);

    expect(prompt).toContain('4:5');
    expect(prompt).toContain('1600x2000');
  });

  test('snapshot: brand mood prompt', () => {
    const prompt = buildBrandMoodPrompt(sampleProductInput, sampleBrandKit);
    expect(prompt).toMatchSnapshot();
  });

  test('snapshot: fresh daytime mood prompt', () => {
    const prompt = buildBrandMoodPrompt(sampleUnisexInput, sampleBrandKit);
    expect(prompt).toMatchSnapshot();
  });
});

// ============================================================================
// Analysis Prompt Tests
// ============================================================================

describe('buildAnalysisPrompt', () => {
  test('requests color extraction', () => {
    const prompt = buildAnalysisPrompt();

    expect(prompt).toContain('hex');
    expect(prompt).toContain('3-6');
    expect(prompt).toContain('colors');
  });

  test('requests style flags', () => {
    const prompt = buildAnalysisPrompt();

    expect(prompt).toContain('minimal');
    expect(prompt).toContain('ornate');
    expect(prompt).toContain('modern');
    expect(prompt).toContain('classic');
  });

  test('includes JSON format specification', () => {
    const prompt = buildAnalysisPrompt();

    expect(prompt).toContain('JSON');
    expect(prompt).toContain('{');
    expect(prompt).toContain('"colors"');
    expect(prompt).toContain('"styleFlags"');
  });

  test('snapshot: analysis prompt', () => {
    const prompt = buildAnalysisPrompt();
    expect(prompt).toMatchSnapshot();
  });
});

// ============================================================================
// getPromptComponents Tests
// ============================================================================

describe('getPromptComponents', () => {
  test('returns all components for MAIN variant', () => {
    const components = getPromptComponents('MAIN', sampleProductInput, sampleBrandKit);

    expect(components.systemBlock).toBeDefined();
    expect(components.mainPrompt).toBeDefined();
    expect(components.negativeConstraints).toBeDefined();
    expect(components.fullPrompt).toBeDefined();
  });

  test('returns all components for LIFESTYLE variant', () => {
    const components = getPromptComponents('LIFESTYLE', sampleProductInput, sampleBrandKit);

    expect(components.fullPrompt).toContain('elegant woman');
    expect(components.negativeConstraints).not.toContain('no text overlays');
  });

  test('respects gender override option', () => {
    const components = getPromptComponents('LIFESTYLE', sampleProductInput, sampleBrandKit, {
      genderOverride: 'male',
    });

    expect(components.fullPrompt).toContain('sophisticated man');
  });

  test('returns correct components for INFOGRAPHIC', () => {
    const components = getPromptComponents('INFOGRAPHIC', sampleProductInput, sampleBrandKit);

    expect(components.fullPrompt).toContain('NO TEXT IN IMAGE');
  });

  test('returns correct components for MOOD', () => {
    const components = getPromptComponents('MOOD', sampleProductInput, sampleBrandKit);

    expect(components.fullPrompt).toContain('No people');
  });
});

// ============================================================================
// Edge Cases and Consistency Tests
// ============================================================================

describe('Edge Cases', () => {
  test('handles missing brand name', () => {
    const inputWithoutBrand = { ...sampleProductInput, brandName: undefined };
    const prompt = buildMainImagePrompt(inputWithoutBrand, sampleBrandKit);

    expect(prompt).toContain('Midnight Rose EDP');
    expect(prompt).not.toContain('undefined');
  });

  test('handles empty vibe keywords', () => {
    const inputEmptyVibes = { ...sampleProductInput, vibeKeywords: [] };
    const prompt = buildLifestylePrompt(inputEmptyVibes, sampleBrandKit);

    expect(prompt).toBeDefined();
    expect(prompt).not.toContain('undefined');
  });

  test('handles minimal brand kit', () => {
    const minimalKit: BrandKit = {
      colorPalette: ['#000000', '#FFFFFF'],
      primaryColor: '#000000',
      accentColor: '#FFFFFF',
      safeBackgroundColor: '#F5F5F5',
      styleFlags: [],
      textStyle: {
        fontWeight: 400,
        letterSpacing: 'normal',
        textCase: 'titlecase',
        maxWordsPerBlock: 5,
      },
      layoutRules: {
        safeMarginPercent: 10,
        alignment: 'center',
        spacing: 'balanced',
      },
      extractedAt: new Date().toISOString(),
    };

    const prompt = buildBrandMoodPrompt(sampleProductInput, minimalKit);
    expect(prompt).toBeDefined();
    expect(prompt).toContain('#000000');
  });

  test('all prompts include negative constraints', () => {
    const mainPrompt = buildMainImagePrompt(sampleProductInput, sampleBrandKit);
    const lifestylePrompt = buildLifestylePrompt(sampleProductInput, sampleBrandKit);
    const infographicPrompt = buildNotesInfographicPrompt(sampleProductInput, sampleBrandKit);
    const moodPrompt = buildBrandMoodPrompt(sampleProductInput, sampleBrandKit);

    expect(mainPrompt).toContain('NEGATIVE:');
    expect(lifestylePrompt).toContain('NEGATIVE:');
    expect(infographicPrompt).toContain('NEGATIVE:');
    expect(moodPrompt).toContain('NEGATIVE:');
  });

  test('prompts are consistent in structure', () => {
    const mainPrompt = buildMainImagePrompt(sampleProductInput, sampleBrandKit);
    const lifestylePrompt = buildLifestylePrompt(sampleProductInput, sampleBrandKit);
    const moodPrompt = buildBrandMoodPrompt(sampleProductInput, sampleBrandKit);

    // All should include brand system block
    expect(mainPrompt).toContain('=== BRAND IDENTITY SYSTEM ===');
    expect(lifestylePrompt).toContain('=== BRAND IDENTITY SYSTEM ===');
    expect(moodPrompt).toContain('=== BRAND IDENTITY SYSTEM ===');
  });
});

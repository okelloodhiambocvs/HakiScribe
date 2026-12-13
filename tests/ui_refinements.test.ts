import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  getSegmentWarningBadges,
  tokenizeTranscriptHighlights,
} from '../src/utils/transcriptHighlights';
import { FAQ_ITEMS } from '../src/views/FaqView';

function readSource(relativePath: string): string {
  return fs.readFileSync(path.resolve(process.cwd(), relativePath), 'utf8');
}

describe('Transcript Highlighting, Warning Badges & Requested UI Refinements', () => {
  describe('tokenizeTranscriptHighlights', () => {
    it('highlights code-switched Sheng phrases, Kiswahili legal terms, and low-confidence markers cleanly', () => {
      const text =
        'Mheshimiwa, makarao walifika kwa ground na nduthi [inaudible] karibu na kibandaski.';
      const spans = tokenizeTranscriptHighlights(text);

      assert.equal(
        spans.map((s) => s.text).join(''),
        text,
        'Tokenized spans preserve exact verbatim text character-for-character'
      );

      const kindsByText = new Map(spans.map((s) => [s.text.toLowerCase(), s.kind]));
      assert.equal(kindsByText.get('mheshimiwa'), 'kiswahili');
      assert.equal(kindsByText.get('makarao'), 'sheng');
      assert.equal(kindsByText.get('kwa ground'), 'sheng');
      assert.equal(kindsByText.get('nduthi'), 'sheng');
      assert.equal(kindsByText.get('kibandaski'), 'sheng');
      assert.equal(kindsByText.get('[inaudible]'), 'low_confidence');
    });

    it('highlights flagged unclear evidence with highest priority without splitting characters', () => {
      const text = 'The accused dropped rwabe near the shop ??';
      const spans = tokenizeTranscriptHighlights(text, {
        unclearEvidences: ['dropped rwabe'],
      });

      assert.equal(spans.map((s) => s.text).join(''), text);
      assert.ok(
        spans.some((s) => s.text === 'dropped rwabe' && s.kind === 'low_confidence'),
        'Unclear evidence overrides lower-priority lexical matches'
      );
      assert.ok(
        spans.some((s) => s.text === '??' && s.kind === 'low_confidence'),
        'Question-mark uncertainty markers are highlighted'
      );
    });

    it('highlights entire short passage as low_confidence when ASR confidence is below threshold without matches', () => {
      const text = 'He left at ten past nine.';
      const spans = tokenizeTranscriptHighlights(text, { confidence: 0.58 });
      assert.equal(spans.length, 1);
      assert.equal(spans[0].kind, 'low_confidence');
    });
  });

  describe('getSegmentWarningBadges', () => {
    it('flags low confidence, unclear audio, Sheng code-switching, open flags, and unverified speakers', () => {
      const badges = getSegmentWarningBadges({
        segment: {
          id: 11,
          text_original: 'Mheshimiwa, tulikuwa kwa ground na makarao [inaudible].',
          text_current: 'Mheshimiwa, tulikuwa kwa ground na makarao [inaudible].',
          confidence: 0.62,
          language: 'en-sw-sheng',
        },
        flags: [
          { segment_id: 11, flag_type: 'UNCLEAR_PASSAGE', status: 'OPEN' },
          { segment_id: 11, flag_type: 'LANGUAGE_SWITCH', status: 'RETAINED' },
        ],
        speakerIdentified: false,
      });

      const ids = badges.map((b) => b.id);
      assert.ok(ids.includes('low_confidence'));
      assert.ok(ids.includes('unclear_marker'));
      assert.ok(ids.includes('sheng_code_switch'));
      assert.ok(ids.includes('kiswahili_mix'));
      assert.ok(ids.includes('open_flags'));
      assert.ok(ids.includes('speaker_unverified'));
    });

    it('does not trigger low_confidence badge when confidence is null (Voice API NULL confidence rule)', () => {
      const badges = getSegmentWarningBadges({
        segment: {
          id: 12,
          text_original: 'Court is now in session.',
          text_current: 'Court is now in session.',
          confidence: null,
          language: 'en',
        },
        flags: [],
        speakerIdentified: true,
      });
      assert.equal(badges.length, 0);
    });
  });

  describe('Dashboard, How It Works, FAQ & Review Desk UI Guardrails', () => {
    it('removes Recently Ingested Sessions and MultilingualDiagnosticsPanel from DashboardView', () => {
      const dashboard = readSource('src/views/DashboardView.tsx');
      assert.ok(!dashboard.includes('Recently Ingested Sessions'));
      assert.ok(!dashboard.includes('MultilingualDiagnosticsPanel'));
      assert.ok(dashboard.includes('Upload Case Audio'));
      assert.ok(dashboard.includes('Load Demo'));
    });

    it('removes Step 7 arrow SVG and redundant stage/title headers while preserving click-to-open stage behavior in HowItWorksView', () => {
      const howItWorks = readSource('src/views/HowItWorksView.tsx');
      assert.ok(!howItWorks.includes('isLaunch'));
      assert.ok(!howItWorks.includes('<polygon'));
      assert.ok(!howItWorks.includes('Stage {step.id} of'));
      assert.ok(!howItWorks.includes('Reviewer Identity & Consent'));
      assert.ok(!howItWorks.includes('Audio Validation & Hash'));
      assert.ok(!howItWorks.includes('Watermarked Draft Export'));
      assert.ok(howItWorks.includes('aria-expanded={isOpen}'));
      assert.ok(howItWorks.includes('useState<number | null>(null)'));
    });

    it('adds FAQ button next to How It Works in Sidebar and supplies at least 15 relevant Q&As', () => {
      const sidebar = readSource('src/components/Sidebar.tsx');
      assert.ok(sidebar.includes('FAQ'));
      assert.ok(sidebar.includes('onOpenFaq'));
      assert.ok(FAQ_ITEMS.length >= 15, `Expected at least 15 FAQs, got ${FAQ_ITEMS.length}`);
      for (const item of FAQ_ITEMS) {
        assert.ok(item.question.trim().length > 10);
        assert.ok(item.answer.trim().length > 30);
      }
    });

    it('organizes ReviewView into clean verification tabs while preserving ParticipantRegistry and SpeakerParticipantAssigner', () => {
      const reviewView = readSource('src/views/ReviewView.tsx');
      assert.ok(reviewView.includes('role="tablist"'));
      assert.ok(reviewView.includes('Flags &amp; Guardrails'));
      assert.ok(reviewView.includes('Speakers &amp; Participants'));
      assert.ok(reviewView.includes('Audit History'));
      assert.ok(reviewView.includes('ParticipantRegistry'));
      assert.ok(reviewView.includes('SpeakerParticipantAssigner'));
    });
  });
});

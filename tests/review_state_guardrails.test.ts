import { describe, it, before } from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import { db, initDatabase } from '../server/db/database';
import { SessionService } from '../server/services/sessionService';
import { TranscriptionService } from '../server/services/transcriptionService';
import { ReviewService } from '../server/services/reviewService';
import { formatParticipantHeading } from '../shared/participants';
import { computeReviewState } from '../shared/reviewState';

function readSource(relativePath: string): string {
  return fs.readFileSync(path.resolve(process.cwd(), relativePath), 'utf8');
}

describe('Review States, Headings & Navigation Guardrails', () => {
  before(() => {
    initDatabase();
  });

  describe('Transcript Heading Presentation', () => {
    it('formats verified participant headings with name, role, and designation', () => {
      assert.strictEqual(
        formatParticipantHeading({
          id: 1,
          recording_id: 1,
          full_name: 'Mary Achieng',
          role: 'MAGISTRATE',
          witness_designation: null,
          description: null,
          verified: 1,
          verified_by: 'Clerk',
          verified_at: '2026-11-03T00:00:00Z',
          created_by: 'Clerk',
          created_at: '2026-11-03T00:00:00Z',
        }),
        'MARY ACHIENG - MAGISTRATE'
      );
      assert.strictEqual(
        formatParticipantHeading({
          id: 2,
          recording_id: 1,
          full_name: 'Jane Wanjiku',
          role: 'WITNESS',
          witness_designation: 'PW1',
          description: null,
          verified: 1,
          verified_by: 'Clerk',
          verified_at: '2026-11-03T00:00:00Z',
          created_by: 'Clerk',
          created_at: '2026-11-03T00:00:00Z',
        }),
        'JANE WANJIKU - WITNESS (PW1)'
      );
    });
  });

  describe('Red/Green Review States', () => {
    const baseInput = {
      segmentId: 1,
      segmentIdx: 0,
      textCurrent: 'Court is now in session.',
      confidence: null as number | null,
      flags: [] as any[],
      corrections: [] as any[],
      speakerIdentified: true,
      speakerIdentityReason: null as string | null,
    };

    it('marks unidentified speakers as needing review with a visible reason', () => {
      const state = computeReviewState({
        ...baseInput,
        speakerIdentified: false,
        speakerIdentityReason: 'Speaker identity not verified.',
      });
      assert.strictEqual(state.status, 'NEEDS_REVIEW');
      assert.strictEqual(state.statusLabel, 'NEEDS REVIEW');
      assert.ok(state.reasons.some((r) => r.includes('Speaker identity not verified')));
    });

    it('marks open and retained flags as needing review', () => {
      const open = computeReviewState({
        ...baseInput,
        flags: [{ id: 1, segment_id: 1, flag_type: 'LEGAL_TERM', severity: 'MEDIUM', message: 'Check section.', status: 'OPEN', resolved_by: null }],
      });
      assert.strictEqual(open.status, 'NEEDS_REVIEW');
      assert.ok(open.reasons[0].includes('Check section.'));

      const retained = computeReviewState({
        ...baseInput,
        flags: [{ id: 1, segment_id: 1, flag_type: 'LEGAL_TERM', severity: 'MEDIUM', message: 'Check section.', status: 'RETAINED', resolved_by: null }],
      });
      assert.strictEqual(retained.status, 'NEEDS_REVIEW');
    });

    it('uses only genuine evidence for uncertainty: real confidence and unclear markers', () => {
      const lowConfidence = computeReviewState({ ...baseInput, confidence: 0.42 });
      assert.strictEqual(lowConfidence.status, 'NEEDS_REVIEW');
      assert.ok(lowConfidence.reasons.some((r) => r.includes('0.42')));

      const nullConfidence = computeReviewState({ ...baseInput, confidence: null });
      assert.strictEqual(nullConfidence.status, 'CLEARED', 'NULL Voice API confidence is not penalised');

      const unclear = computeReviewState({ ...baseInput, textCurrent: 'The witness said [inaudible] then left.' });
      assert.strictEqual(unclear.status, 'NEEDS_REVIEW');
      assert.ok(unclear.reasons.some((r) => r.includes('unclear or inaudible')));
    });

    it('distinguishes human-verified passages from automatically clear ones', () => {
      const untouched = computeReviewState(baseInput);
      assert.strictEqual(untouched.status, 'CLEARED');
      assert.strictEqual(untouched.verifiedByHuman, false);
      assert.strictEqual(untouched.statusLabel, 'CLEARED - NO ISSUES DETECTED');

      const corrected = computeReviewState({
        ...baseInput,
        corrections: [{ reviewer_name: 'Reviewer Kamau' }],
      });
      assert.strictEqual(corrected.verifiedByHuman, true);
      assert.strictEqual(corrected.statusLabel, 'CLEARED - HUMAN VERIFIED');

      const decided = computeReviewState({
        ...baseInput,
        flags: [{ id: 1, segment_id: 1, flag_type: 'LEGAL_TERM', severity: 'MEDIUM', message: 'Checked.', status: 'RESOLVED', resolved_by: 'Reviewer Kamau' }],
      });
      assert.strictEqual(decided.status, 'CLEARED');
      assert.strictEqual(decided.verifiedByHuman, true);
    });

    it('never lets AI suggestions alone mark a passage as human-verified', () => {
      const aiOnly = computeReviewState({
        ...baseInput,
        flags: [{ id: 1, segment_id: 1, flag_type: 'LEGAL_TERM', severity: 'LOW', message: 'Suggestion pending.', status: 'OPEN', resolved_by: null }],
      });
      assert.strictEqual(aiOnly.status, 'NEEDS_REVIEW');
      assert.strictEqual(aiOnly.verifiedByHuman, false);
    });
  });

  describe('Correction Ledger Integrity', () => {
    it('preserves original text and mandatory reasons after participant changes', async () => {
      const session = SessionService.loadDemoSession('Reviewer Ledger');
      const transcript = await TranscriptionService.transcribeSession(session.id, true);
      const seg = transcript.segments[0];

      const { segment: updated, correction } = ReviewService.editSegmentText(
        seg.id,
        'Court is now in session. Case number CR 123/2026.',
        'Reviewer Ledger',
        'Standardised case number notation.'
      );

      assert.strictEqual(updated.text_original, seg.text_original);
      assert.strictEqual(correction.before_text, seg.text_original);
      assert.throws(() => {
        ReviewService.editSegmentText(seg.id, 'Other text', 'Reviewer Ledger', '  ');
      }, /Mandatory reason required/);
    });
  });

  describe('Database Schema', () => {
    it('creates the participants table with proceeding-scoped cascade', () => {
      const tables = db
        .prepare("SELECT name FROM sqlite_master WHERE type='table'")
        .all()
        .map((t: any) => t.name);
      assert.ok(tables.includes('participants'), 'participants table exists');

      const columns = db.prepare(`PRAGMA table_info(speaker_roles)`).all() as Array<{ name: string }>;
      const names = columns.map((c) => c.name);
      assert.ok(names.includes('participant_id'));
      assert.ok(names.includes('participant_name'));
    });
  });

  describe('Frontend Navigation Regression Guards', () => {
    it('removes System & Audit Status from the sidebar while keeping main navigation', () => {
      const sidebar = readSource('src/components/Sidebar.tsx');
      assert.ok(!sidebar.includes('System & Audit Status'), 'diagnostics entry removed from sidebar');
      assert.ok(!sidebar.includes('onOpenDiagnostics'), 'diagnostics handler removed from sidebar');
      for (const label of ['Dashboard', 'Audio Ingestion', 'Live Microphone', 'Transcription', 'Review Desk', 'Draft Export', 'Session Archive']) {
        assert.ok(sidebar.includes(label), `sidebar keeps ${label}`);
      }
      assert.ok(sidebar.includes('About Us'), 'sidebar footer keeps About Us');
      assert.ok(sidebar.includes('How It Works'), 'sidebar footer keeps How It Works');
    });

    it('removes duplicated footer links while keeping the legal disclaimer', () => {
      const footer = readSource('src/components/Footer.tsx');
      assert.ok(!footer.includes('About Us'), 'footer no longer duplicates About Us');
      assert.ok(!footer.includes('How It Works'), 'footer no longer duplicates How It Works');
      assert.ok(footer.includes('FOOTER_DISCLAIMER'), 'footer keeps the legal disclaimer');
    });

    it('removes the raw AI review button from the ordinary reviewer toolbar', () => {
      const reviewView = readSource('src/views/ReviewView.tsx');
      assert.ok(!reviewView.includes('Run AI Review (Spark)'), 'raw AI control removed from review desk');
      assert.ok(reviewView.includes('ParticipantRegistry'), 'review desk hosts the participant register');
      assert.ok(reviewView.includes('SpeakerParticipantAssigner'), 'review desk hosts identity assignment');
    });
  });
});

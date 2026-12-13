import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  needsOfficialEnglishTranslation,
  translateKenyanJudicialTextToEnglish,
} from '../shared/translator';
import { translateTranscriptPassageToOfficialEnglish } from '../server/integrations/meta/judicialTranslate';
import {
  buildCourtSpeakerDirectory,
  resolveKenyanCourtSpeakerDisplay,
} from '../src/utils/kenyanCourtSpeakers';
import { DEMO_SEGMENTS } from '../src/constants/demoData';

function readSource(relativePath: string): string {
  return fs.readFileSync(path.resolve(process.cwd(), relativePath), 'utf8');
}

describe('Kenyan Court Speakers, Official English Translator & FAQ Back Button', () => {
  describe('Kiswahili & Sheng -> Official English Translation', () => {
    it('translates Kiswahili courtroom statements into formal Official English', () => {
      const res1 = translateKenyanJudicialTextToEnglish('Mheshimiwa, mshtakiwa yupo kotini leo.', 'sw');
      assert.equal(res1.needsTranslation, true);
      assert.equal(res1.officialEnglish, 'Your Honour, the accused person is present in court today.');

      const res2 = translateKenyanJudicialTextToEnglish('Si kweli, mimi sikuwa hapo tarehe kumi na mbili.', 'sw');
      assert.equal(res2.officialEnglish, 'That is not true; I was not present at that location on the twelfth.');

      const res3 = translateKenyanJudicialTextToEnglish('Mheshimiwa, tunahitaji wiki mbili kukamilisha upelelezi.', 'sw');
      assert.equal(res3.officialEnglish, 'Your Honour, we require two weeks to complete investigations.');
    });

    it('translates code-switched English/Kiswahili/Sheng testimony accurately', () => {
      const shengTurn = translateKenyanJudicialTextToEnglish(
        'Makarao walifika mtaa karibu na kibandaski, alafu mbogi ikajaribu kuhepa na nduthi.',
        'sw-sheng'
      );
      assert.equal(shengTurn.needsTranslation, true);
      assert.match(shengTurn.officialEnglish, /Police officers arrived/i);
      assert.match(shengTurn.officialEnglish, /motorcycle/i);
      assert.match(shengTurn.officialEnglish, /roadside food kiosk/i);

      const mixedTurn = translateKenyanJudicialTextToEnglish(
        'Mheshimiwa, witness confirms alikuwa kwa ground before riding the mathree katika mtaa.',
        'en-sw-sheng'
      );
      assert.match(mixedTurn.officialEnglish, /Your Honour/i);
      assert.match(mixedTurn.officialEnglish, /at the scene/i);
      assert.match(mixedTurn.officialEnglish, /public commuter minibus/i);

      const swEnTurn = translateKenyanJudicialTextToEnglish(
        'Nilikuwa nyumbani saa mbili usiku, and then I heard the gate open.',
        'sw-en'
      );
      assert.match(swEnTurn.officialEnglish, /8:00 PM/);
      assert.match(swEnTurn.officialEnglish, /heard the gate open/i);
    });

    it('normalizes unseen compositional Sheng/Kiswahili phrases and skips pure English passthrough', () => {
      const unseen = translateKenyanJudicialTextToEnglish(
        'Mheshimiwa, mlalamishi na shahidi walifika kotini leo.'
      );
      assert.equal(unseen.needsTranslation, true);
      assert.match(unseen.officialEnglish, /Your Honour/);
      assert.match(unseen.officialEnglish, /complainant/i);
      assert.match(unseen.officialEnglish, /witness/i);

      const englishOnly = translateKenyanJudicialTextToEnglish(
        'Court is now in session. Case number CR 123 of 2026.',
        'en'
      );
      assert.equal(englishOnly.needsTranslation, false);
      assert.equal(englishOnly.officialEnglish, 'Court is now in session. Case number CR 123 of 2026.');
      assert.equal(needsOfficialEnglishTranslation('Court is now in session.', 'en'), false);
    });

    it('serves deterministic fallback via server judicialTranslate helper when mock mode is enabled', async () => {
      const res = await translateTranscriptPassageToOfficialEnglish(
        'Mheshimiwa, naomba dhamana kwa mteja wangu.',
        'sw',
        true
      );
      assert.equal(res.needsTranslation, true);
      assert.equal(res.officialEnglish, 'Your Honour, I apply for bail on behalf of my client.');
    });
  });

  describe('Kenyan Courtroom Role & Name Display Resolution', () => {
    it('maps demo speakers to Magistrate, Court Clerk, Prosecutor, Accused, Complainant, and Witnesses without Speaker A/B/C/D', () => {
      const directory = buildCourtSpeakerDirectory(DEMO_SEGMENTS, [], []);
      const joinedLabels = directory.map((d) => d.badgeLabel).join(' | ');

      assert.ok(joinedLabels.includes('Magistrate - Hon. Mary Achieng'));
      assert.ok(joinedLabels.includes('Prosecutor - John Otieno'));
      assert.ok(joinedLabels.includes('Accused - Peter Kamau'));
      assert.ok(joinedLabels.includes('Complainant - Esther Njeri'));
      assert.ok(joinedLabels.includes('Witness (PW1) - Jane Wanjiku'));
      assert.ok(joinedLabels.includes('Witness (PW2) - Brian Kiprop'));
      assert.ok(!/Speaker [A-J]/.test(joinedLabels), 'No raw Speaker A-J labels shown in badge labels');
    });

    it('infers Kenyan courtroom roles from dialogue cues even for generic voice IDs', () => {
      const customSegments = [
        { speaker: 'Voice 1', speaker_label: 'Voice 1', text_current: 'Court is now in session. Mention on 12 May.' },
        { speaker: 'Voice 2', speaker_label: 'Voice 2', text_current: 'The accused is charged contrary to Section 268 of the Penal Code.' },
        { speaker: 'Voice 3', speaker_label: 'Voice 3', text_current: 'Si kweli, mimi sikuwa hapo.' },
      ];
      const d1 = resolveKenyanCourtSpeakerDisplay(customSegments[0], customSegments, [], []);
      const d2 = resolveKenyanCourtSpeakerDisplay(customSegments[1], customSegments, [], []);
      const d3 = resolveKenyanCourtSpeakerDisplay(customSegments[2], customSegments, [], []);

      assert.equal(d1.roleKey, 'MAGISTRATE');
      assert.equal(d2.roleKey, 'PROSECUTOR');
      assert.equal(d3.roleKey, 'ACCUSED');
    });

    it('prefers human-verified participant identity over provisional estimates', () => {
      const roles = [{ id: 1, recording_id: 1, speaker_label: 'Speaker A', role: 'MAGISTRATE' as const, participant_id: 7, participant_name: 'Hon. Grace Wanjiru', updated_by: 'Clerk', updated_at: '' }];
      const participants = [{ id: 7, recording_id: 1, full_name: 'Hon. Grace Wanjiru', role: 'MAGISTRATE' as const, witness_designation: null, description: null, verified: 1, created_by: 'Clerk', created_at: '', verified_by: 'Clerk', verified_at: '' }];
      const resolved = resolveKenyanCourtSpeakerDisplay(DEMO_SEGMENTS[0], DEMO_SEGMENTS, roles, participants);

      assert.equal(resolved.isHumanVerified, true);
      assert.equal(resolved.personName, 'Hon. Grace Wanjiru');
      assert.equal(resolved.badgeLabel, 'Magistrate - Hon. Grace Wanjiru');
    });
  });

  describe('UI Guardrails: FAQ Back Label & Transcription View Integration', () => {
    it('renders the word Back next to the ArrowLeft icon on FAQ and sibling sub-pages', () => {
      for (const file of ['src/views/FaqView.tsx', 'src/views/AboutView.tsx', 'src/views/LiveView.tsx', 'src/views/HowItWorksView.tsx']) {
        const src = readSource(file);
        assert.ok(src.includes('<ArrowLeft'), `${file} has ArrowLeft icon`);
        assert.ok(src.includes('<span>Back</span>'), `${file} renders "Back" next to ArrowLeft`);
      }
    });

    it('wires Kenyan court role display and Official English translation into TranscribeView and SegmentWorkspace', () => {
      const transcribe = readSource('src/views/TranscribeView.tsx');
      assert.ok(transcribe.includes('buildCourtSpeakerDirectory'));
      assert.ok(transcribe.includes('Translate Swahili / Sheng'));
      assert.ok(transcribe.includes('Official English'));

      const workspace = readSource('src/components/review/SegmentWorkspace.tsx');
      assert.ok(workspace.includes('Translate to Official English'));
    });
  });
});

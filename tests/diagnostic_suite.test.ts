import { describe, it } from 'node:test';
import assert from 'node:assert';
import { DiagnosticService } from '../server/services/diagnosticService';

describe('Multilingual Diagnostic Simulation Suite', () => {
  it('lists all four built-in EN, Kiswahili, Sheng, and Trilingual scenarios', () => {
    const scenarios = DiagnosticService.listScenarios();
    const ids = scenarios.map((s) => s.id);
    assert.deepStrictEqual(ids, [
      'english_plea',
      'kiswahili_bail',
      'sheng_testimony',
      'trilingual_codeswitch',
    ]);
  });

  it('evaluates English, Kiswahili, Sheng, and Trilingual code-switching scenarios accurately', async () => {
    const result = await DiagnosticService.runSuite({ scenarioId: 'ALL', probeMetaApi: false });

    assert.ok(result.generatedAt);
    assert.strictEqual(typeof result.metaRuntime.configured, 'boolean');
    assert.strictEqual('apiKey' in result.metaRuntime, false, 'never expose raw API key');
    assert.strictEqual(result.scenarios.length, 4);

    for (const scenario of result.scenarios) {
      assert.strictEqual(scenario.averageWer, 0);
      assert.strictEqual(scenario.averageCer, 0);
      assert.ok(scenario.summaryEn.length > 10);
      assert.ok(scenario.summarySw.length > 10);
      for (const turn of scenario.turns) {
        assert.strictEqual(turn.languageMatched, true, `language matched for ${scenario.id} turn ${turn.idx}`);
      }
      for (const flag of scenario.verifiedFlags) {
        const joinedText = scenario.turns.map((t) => t.text).join(' ');
        assert.ok(joinedText.includes(flag.evidence), 'verified diagnostic flag carries verbatim quote');
      }
    }

    const sheng = result.scenarios.find((s) => s.id === 'sheng_testimony')!;
    const terms = sheng.turns.flatMap((t) => t.glossaryMatches.map((m) => m.term.toLowerCase()));
    assert.ok(terms.includes('makarao'));
    assert.ok(terms.includes('kibandaski'));
    assert.ok(terms.includes('rwabe'));

    const trilingual = result.scenarios.find((s) => s.id === 'trilingual_codeswitch')!;
    assert.ok(trilingual.flagsCreated >= 1);
  });

  it('supports custom Sheng / Kiswahili / English courtroom simulation and rejects empty input', async () => {
    const custom = await DiagnosticService.runSuite({
      customTurns: [
        {
          speaker: 'Witness PW1',
          text: 'Mheshimiwa, nilimwona msee akibeba nduthi karibu na kibandaski on 14 November 2026.',
          referenceText: 'Mheshimiwa, nilimwona msee akibeba nduthi karibu na kibandaski on 14 November 2026.',
        },
      ],
    });

    assert.strictEqual(custom.scenarios.length, 1);
    const report = custom.scenarios[0];
    assert.strictEqual(report.id, 'custom_simulation');
    assert.strictEqual(report.turns[0].detectedLanguage, 'en-sw-sheng');
    assert.ok(report.turns[0].glossaryMatches.some((g) => g.term === 'nduthi'));
    assert.strictEqual(report.averageWer, 0);

    await assert.rejects(
      DiagnosticService.runSuite({ customTurns: [{ speaker: 'Clerk', text: '   ' }] }),
      /at least one non-empty/
    );
  });
});

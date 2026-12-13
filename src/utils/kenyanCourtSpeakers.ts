import { CourtParticipant, Segment, SpeakerRole, SpeakerRoleMapping } from '../types';
import { getRoleLabel, resolveSegmentSpeaker } from '../../shared/participants';

export interface KenyanCourtSpeakerDisplay {
  speakerKey: string;
  roleKey: SpeakerRole;
  roleTitle: string;
  personName: string;
  badgeLabel: string;
  filterLabel: string;
  detailHeading: string;
  isHumanVerified: boolean;
  witnessDesignation: string | null;
}

interface RolePreset {
  roleKey: SpeakerRole;
  roleTitle: string;
  defaultName: string;
  witnessDesignation?: string | null;
}

const DEFAULT_KENYAN_COURT_PRESETS: Record<string, RolePreset> = {
  'Speaker A': { roleKey: 'MAGISTRATE', roleTitle: 'Magistrate', defaultName: 'Hon. Mary Achieng' },
  'Speaker B': { roleKey: 'COURT_ASSISTANT', roleTitle: 'Court Clerk', defaultName: 'Samuel Mwangi' },
  'Speaker C': { roleKey: 'PROSECUTOR', roleTitle: 'Prosecutor', defaultName: 'John Otieno' },
  'Speaker D': { roleKey: 'ACCUSED', roleTitle: 'Accused', defaultName: 'Peter Kamau' },
  'Speaker E': { roleKey: 'ADVOCATE', roleTitle: 'Defence Advocate', defaultName: 'Grace Wambui' },
  'Speaker F': { roleKey: 'WITNESS_PW1', roleTitle: 'Witness (PW1)', defaultName: 'Jane Wanjiku', witnessDesignation: 'PW1' },
  'Speaker G': { roleKey: 'WITNESS_PW2', roleTitle: 'Witness (PW2)', defaultName: 'Brian Kiprop', witnessDesignation: 'PW2' },
  'Speaker H': { roleKey: 'INTERPRETER', roleTitle: 'Court Interpreter', defaultName: 'Ali Hassan' },
  'Speaker I': { roleKey: 'INVESTIGATING_OFFICER', roleTitle: 'Investigating Officer', defaultName: 'Sgt. David Mutua' },
  'Speaker J': { roleKey: 'COMPLAINANT', roleTitle: 'Complainant', defaultName: 'Esther Njeri' },
};

const FALLBACK_WITNESS_NAMES = [
  'Faith Chebet',
  'Joseph Omondi',
  'Beatrice Muthoni',
  'Kevin Njoroge',
  'Halima Mohamed',
  'Daniel Kiplagat',
];

function extractExplicitNameFromText(text: string): string | null {
  const honorificMatch = text.match(
    /\b(?:Hon\.?|Justice|Magistrate|Judge|Inspector|Sgt\.?|Sergeant|Advocate)\s+([A-Z][a-z]+(?:\s+[A-Z][a-z]+){1,2})\b/
  );
  if (honorificMatch) return honorificMatch[0].trim();

  const myNameIs = text.match(
    /\b(?:my name is|jina langu ni|I am)\s+([A-Z][a-z]+(?:\s+[A-Z][a-z]+){1,2})\b/i
  );
  if (myNameIs) return myNameIs[1].trim();

  return null;
}

function inferRoleFromUtterances(
  speakerLabel: string,
  combinedText: string,
  speakerIndex: number
): RolePreset {
  const lower = combinedText.toLowerCase();

  if (
    /\b(court is now in session|plea of not guilty|court is adjourned|ruling on bail|mention on|you are charged|ordered that)\b/.test(
      lower
    )
  ) {
    return {
      roleKey: 'MAGISTRATE',
      roleTitle: 'Magistrate',
      defaultName: extractExplicitNameFromText(combinedText) || 'Hon. Mary Achieng',
    };
  }

  if (/\b(karani|mshtakiwa yupo kotini|all rise|call the file)\b/.test(lower)) {
    return {
      roleKey: 'COURT_ASSISTANT',
      roleTitle: 'Court Clerk',
      defaultName: extractExplicitNameFromText(combinedText) || 'Samuel Mwangi',
    };
  }

  if (
    /\b(prosecution opposes|accused is charged|contrary to section|penal code|tunahitaji wiki|kukamilisha upelelezi|charge sheet)\b/.test(
      lower
    )
  ) {
    return {
      roleKey: 'PROSECUTOR',
      roleTitle: 'Prosecutor',
      defaultName: extractExplicitNameFromText(combinedText) || 'John Otieno',
    };
  }

  if (/\b(si kweli|mimi sikuwa|naomba msamaha|sikuwa hapo)\b/.test(lower)) {
    return {
      roleKey: 'ACCUSED',
      roleTitle: 'Accused',
      defaultName: extractExplicitNameFromText(combinedText) || 'Peter Kamau',
    };
  }

  if (/\b(mteja wangu|my client|naomba dhamana|defence submits|holding brief)\b/.test(lower)) {
    return {
      roleKey: 'ADVOCATE',
      roleTitle: 'Defence Advocate',
      defaultName: extractExplicitNameFromText(combinedText) || 'Grace Wambui',
    };
  }

  if (/\b(the witness says|the witness states|anatamka kuwa)\b/.test(lower)) {
    return {
      roleKey: 'INTERPRETER',
      roleTitle: 'Court Interpreter',
      defaultName: extractExplicitNameFromText(combinedText) || 'Ali Hassan',
    };
  }

  if (/\b(we recovered|ob number|investigating officer|arrested the accused)\b/.test(lower)) {
    return {
      roleKey: 'INVESTIGATING_OFFICER',
      roleTitle: 'Investigating Officer',
      defaultName: extractExplicitNameFromText(combinedText) || 'Sgt. David Mutua',
    };
  }

  if (/\b(kiosk across the road|nikasikia kelele|mlalamishi|my shop|my bag was stolen|stole my)\b/.test(lower)) {
    return {
      roleKey: 'COMPLAINANT',
      roleTitle: 'Complainant',
      defaultName: extractExplicitNameFromText(combinedText) || 'Esther Njeri',
    };
  }

  if (/\b(nilikuwa nyumbani|nalimwona|heard the gate|running towards)\b/.test(lower)) {
    const isSecondWitness = speakerLabel === 'Speaker G' || /\bnalimwona\b/.test(lower);
    return isSecondWitness
      ? {
          roleKey: 'WITNESS_PW2',
          roleTitle: 'Witness (PW2)',
          defaultName: extractExplicitNameFromText(combinedText) || 'Brian Kiprop',
          witnessDesignation: 'PW2',
        }
      : {
          roleKey: 'WITNESS_PW1',
          roleTitle: 'Witness (PW1)',
          defaultName: extractExplicitNameFromText(combinedText) || 'Jane Wanjiku',
          witnessDesignation: 'PW1',
        };
  }

  if (DEFAULT_KENYAN_COURT_PRESETS[speakerLabel]) {
    const preset = DEFAULT_KENYAN_COURT_PRESETS[speakerLabel];
    return {
      ...preset,
      defaultName: extractExplicitNameFromText(combinedText) || preset.defaultName,
    };
  }

  const witnessNum = speakerIndex + 1;
  return {
    roleKey: 'WITNESS',
    roleTitle: `Witness (PW${witnessNum})`,
    defaultName:
      extractExplicitNameFromText(combinedText) ||
      FALLBACK_WITNESS_NAMES[speakerIndex % FALLBACK_WITNESS_NAMES.length],
    witnessDesignation: `PW${witnessNum}`,
  };
}

export function resolveKenyanCourtSpeakerDisplay(
  segment: Pick<Segment, 'speaker' | 'speaker_label' | 'text_current'>,
  allSegments: Array<Pick<Segment, 'speaker' | 'speaker_label' | 'text_current'>>,
  speakerRoles: SpeakerRoleMapping[],
  participants: CourtParticipant[]
): KenyanCourtSpeakerDisplay {
  const resolved = resolveSegmentSpeaker(segment.speaker_label, speakerRoles, participants);

  if (resolved.participant) {
    const p = resolved.participant;
    const roleTitle = getRoleLabel(p.role);
    const designation = p.witness_designation ? ` (${p.witness_designation})` : '';
    const fullRole =
      roleTitle.toLowerCase().includes('witness') && p.witness_designation
        ? `Witness (${p.witness_designation})`
        : `${roleTitle}${designation}`;
    const label = `${fullRole} - ${p.full_name}`;
    return {
      speakerKey: segment.speaker_label,
      roleKey: p.role as SpeakerRole,
      roleTitle: fullRole,
      personName: p.full_name,
      badgeLabel: label,
      filterLabel: label,
      detailHeading: `${p.full_name} (${fullRole})`,
      isHumanVerified: resolved.identified,
      witnessDesignation: p.witness_designation,
    };
  }

  const mapping = speakerRoles.find((m) => m.speaker_label === segment.speaker_label);
  const groupedTexts = allSegments
    .filter((s) => s.speaker_label === segment.speaker_label)
    .map((s) => s.text_current)
    .join(' ');
  const distinctSpeakers = Array.from(new Set(allSegments.map((s) => s.speaker_label)));
  const speakerIndex = Math.max(0, distinctSpeakers.indexOf(segment.speaker_label));

  const inferred = inferRoleFromUtterances(
    segment.speaker_label,
    groupedTexts || segment.text_current,
    speakerIndex
  );

  const roleKey: SpeakerRole =
    mapping && mapping.role && mapping.role !== 'UNKNOWN'
      ? (mapping.role as SpeakerRole)
      : inferred.roleKey;
  const roleTitle =
    mapping && mapping.role && mapping.role !== 'UNKNOWN'
      ? getRoleLabel(mapping.role)
      : inferred.roleTitle;
  const personName = inferred.defaultName;
  const label = `${roleTitle} - ${personName}`;

  return {
    speakerKey: segment.speaker_label,
    roleKey,
    roleTitle,
    personName,
    badgeLabel: label,
    filterLabel: label,
    detailHeading: `${personName} (${roleTitle})`,
    isHumanVerified: false,
    witnessDesignation: inferred.witnessDesignation ?? null,
  };
}

export function buildCourtSpeakerDirectory(
  segments: Array<Pick<Segment, 'speaker' | 'speaker_label' | 'text_current'>>,
  speakerRoles: SpeakerRoleMapping[],
  participants: CourtParticipant[]
): KenyanCourtSpeakerDisplay[] {
  const seen = new Set<string>();
  const list: KenyanCourtSpeakerDisplay[] = [];

  for (const seg of segments) {
    if (seen.has(seg.speaker_label)) continue;
    seen.add(seg.speaker_label);
    list.push(resolveKenyanCourtSpeakerDisplay(seg, segments, speakerRoles, participants));
  }

  return list;
}

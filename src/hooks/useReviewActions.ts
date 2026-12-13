import { useEffect, useRef, useState } from 'react';
import {
  Correction,
  CourtParticipant,
  Flag,
  Recording,
  Segment,
  SpeakerRole,
  SpeakerRoleMapping,
} from '../types';
import { ApiClient } from '../services/apiClient';
import { AppStorage } from '../services/storage';

interface UseReviewActionsParams {
  reviewer: string;
  recording: Recording | null;
  segments: Segment[];
  flags: Flag[];
  corrections: Correction[];
  speakerRoles: SpeakerRoleMapping[];
  participants: CourtParticipant[];
  onSegmentsChange: (segments: Segment[]) => void;
  onFlagsChange: (flags: Flag[]) => void;
  onCorrectionsChange: (corrections: Correction[]) => void;
  onSpeakerRolesChange: (roles: SpeakerRoleMapping[]) => void;
  onParticipantsChange: (participants: CourtParticipant[]) => void;
  notify: (msg: string, type?: 'success' | 'error' | 'warning' | 'info') => void;
}

export function useReviewActions({
  reviewer,
  recording,
  segments,
  flags,
  corrections,
  speakerRoles,
  participants,
  onSegmentsChange,
  onFlagsChange,
  onCorrectionsChange,
  onSpeakerRolesChange,
  onParticipantsChange,
  notify,
}: UseReviewActionsParams) {
  const [isRunningAiReview, setIsRunningAiReview] = useState(false);
  const [aiReviewSummary, setAiReviewSummary] = useState<{ created: number; dropped: number } | null>(null);
  const autoReviewRef = useRef<number | null>(null);

  useEffect(() => {
    if (!recording || segments.length === 0) return;
    if (autoReviewRef.current === recording.id) return;
    autoReviewRef.current = recording.id;
    if (flags.length > 0) return;

    setIsRunningAiReview(true);
    ApiClient.runReview(recording.id)
      .then((result) => {
        onFlagsChange(result.flags as any);
        AppStorage.setFlags(result.flags as any);
        setAiReviewSummary({ created: result.flags_created, dropped: result.flags_dropped });
      })
      .catch((err: any) => {
        notify('AI review unavailable: ' + err.message, 'warning');
      })
      .finally(() => {
        setIsRunningAiReview(false);
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [recording?.id, segments.length]);

  const handleSaveTextEdit = async (selectedSegment: Segment, newText: string, reason: string) => {
    try {
      const result = await ApiClient.editSegment(selectedSegment.id, newText, reviewer.trim(), reason);
      const updatedSegments = segments.map((s) => (s.id === selectedSegment.id ? result.segment : s));
      onSegmentsChange(updatedSegments);
      AppStorage.setSegments(updatedSegments);

      const updatedCorrections = [result.correction, ...corrections];
      onCorrectionsChange(updatedCorrections);
      AppStorage.setCorrections(updatedCorrections);
      notify(`Correction saved for Segment #${selectedSegment.idx}.`, 'success');
    } catch (err: any) {
      notify('Failed to save correction: ' + err.message, 'error');
    }
  };

  const handleDecideFlag = async (
    flag: Flag,
    decision: 'ACCEPT' | 'DISMISS' | 'RETAIN',
    reason: string,
    suggestionText?: string
  ) => {
    try {
      const result = await ApiClient.decideFlag(flag.id, decision, reviewer.trim(), reason, suggestionText);
      const updatedFlags = flags.map((f) => (f.id === flag.id ? result.flag : f));
      onFlagsChange(updatedFlags as any);
      AppStorage.setFlags(updatedFlags as any);

      if (result.segment) {
        const updatedSegments = segments.map((s) => (s.id === result.segment!.id ? result.segment! : s));
        onSegmentsChange(updatedSegments);
        AppStorage.setSegments(updatedSegments);
      }
      if (result.correction) {
        const updatedCorrections = [result.correction, ...corrections];
        onCorrectionsChange(updatedCorrections);
        AppStorage.setCorrections(updatedCorrections);
      }
      notify(`Flag #${flag.id} decided as ${decision}.`, 'success');
    } catch (err: any) {
      notify('Failed to record flag decision: ' + err.message, 'error');
    }
  };

  const handleRegisterParticipant = async (
    fullName: string,
    role: SpeakerRole,
    witnessDesignation: string | null,
    description: string | null
  ) => {
    if (!recording) return;
    try {
      const participant = await ApiClient.registerParticipant(
        recording.id,
        fullName,
        role,
        reviewer.trim(),
        witnessDesignation,
        description
      );
      const updated = [...participants, participant as any];
      onParticipantsChange(updated);
      AppStorage.setParticipants(updated);
      notify(`Registered ${fullName}. Verify the identity before assigning voices.`, 'success');
    } catch (err: any) {
      notify('Failed to register participant: ' + err.message, 'error');
    }
  };

  const handleVerifyParticipant = async (participant: CourtParticipant) => {
    if (!recording) return;
    try {
      const verified = await ApiClient.verifyParticipant(recording.id, participant.id, reviewer.trim());
      const updated = participants.map((p) => (p.id === participant.id ? (verified as any) : p));
      onParticipantsChange(updated);
      AppStorage.setParticipants(updated);
      notify(`Identity verified for ${participant.full_name}.`, 'success');
    } catch (err: any) {
      notify('Failed to verify participant: ' + err.message, 'error');
    }
  };

  const handleDeleteParticipant = async (participant: CourtParticipant) => {
    if (!recording) return;
    try {
      await ApiClient.deleteParticipant(recording.id, participant.id, reviewer.trim());
      const updated = participants.filter((p) => p.id !== participant.id);
      onParticipantsChange(updated);
      AppStorage.setParticipants(updated);
      const refreshedRoles = await ApiClient.getSpeakerRoles(recording.id);
      onSpeakerRolesChange(refreshedRoles as any);
      AppStorage.setSpeakerRoles(refreshedRoles as any);
      notify(`Removed ${participant.full_name}; linked voices are unidentified again.`, 'success');
    } catch (err: any) {
      notify('Failed to remove participant: ' + err.message, 'error');
    }
  };

  const handleAssignSpeaker = async (
    speakerLabel: string,
    participant: CourtParticipant | null,
    confirmed: boolean,
    reason?: string
  ) => {
    if (!recording) return;
    try {
      if (!participant) {
        await ApiClient.clearSpeakerRole(recording.id, speakerLabel, reviewer.trim(), reason);
        const updatedRoles = speakerRoles.filter((r) => r.speaker_label !== speakerLabel);
        onSpeakerRolesChange(updatedRoles);
        AppStorage.setSpeakerRoles(updatedRoles);
        const updatedSegments = segments.map((s) =>
          s.speaker_label === speakerLabel ? { ...s, speaker: s.speaker_label } : s
        );
        onSegmentsChange(updatedSegments);
        AppStorage.setSegments(updatedSegments);
        notify(`Voice "${speakerLabel}" marked unidentified on all turns.`, 'success');
        return;
      }

      const mapping = await ApiClient.assignSpeakerRole(
        recording.id,
        speakerLabel,
        participant.role,
        reviewer.trim(),
        reason,
        { participantId: participant.id, confirmed }
      );
      const updatedSegments = segments.map((s) =>
        s.speaker_label === speakerLabel ? { ...s, speaker: participant.role } : s
      );
      onSegmentsChange(updatedSegments);
      AppStorage.setSegments(updatedSegments);

      const existingIdx = speakerRoles.findIndex((r) => r.speaker_label === speakerLabel);
      const updatedRoles = existingIdx >= 0 ? [...speakerRoles] : [...speakerRoles, mapping as any];
      if (existingIdx >= 0) updatedRoles[existingIdx] = mapping as any;

      onSpeakerRolesChange(updatedRoles);
      AppStorage.setSpeakerRoles(updatedRoles);
      notify(`Assigned "${speakerLabel}" to ${participant.full_name} on all turns.`, 'success');
    } catch (err: any) {
      notify('Failed to assign speaker identity: ' + err.message, 'error');
    }
  };

  return {
    isRunningAiReview,
    aiReviewSummary,
    handleSaveTextEdit,
    handleDecideFlag,
    handleRegisterParticipant,
    handleVerifyParticipant,
    handleDeleteParticipant,
    handleAssignSpeaker,
  };
}

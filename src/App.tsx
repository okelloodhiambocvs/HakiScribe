import React, { useState, useEffect, useCallback } from 'react';
import { Sidebar } from './components/Sidebar';
import { Stepper } from './components/Stepper';
import { Footer } from './components/Footer';
import { NotificationToast, ToastMessage } from './components/NotificationToast';
import { AuthPanel } from './components/AuthPanel';
import { DashboardView } from './views/DashboardView';
import { UploadView } from './views/UploadView';
import { TranscribeView } from './views/TranscribeView';
import { ReviewView } from './views/ReviewView';
import { ExportView } from './views/ExportView';
import { LiveView } from './views/LiveView';
import { HistoryView } from './views/HistoryView';
import { AboutView } from './views/AboutView';
import { HowItWorksView } from './views/HowItWorksView';
import { FaqView } from './views/FaqView';
import { QrAccessModal } from './components/QrAccessModal';
import { Correction, CourtParticipant, Flag, Recording, Segment, SpeakerRoleMapping, Step } from './types';
import { User } from '../shared/types';
import { AppStorage } from './services/storage';
import { ApiClient, AuthStatusData } from './services/apiClient';
import { setAuthToken, setUnauthorizedHandler } from './services/apiHttp';

export const App: React.FC = () => {
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [authStatus, setAuthStatus] = useState<AuthStatusData | null>(null);
  const [authChecking, setAuthChecking] = useState<boolean>(true);
  const [showAuthModal, setShowAuthModal] = useState<boolean>(false);
  const [reviewer, setReviewer] = useState<string>(() => AppStorage.getReviewer() || 'Prototype Reviewer');
  const [mockMode, setMockMode] = useState<boolean>(() => AppStorage.getMockMode());
  const [recording, setRecording] = useState<Recording | null>(() => AppStorage.getRecording());
  const [segments, setSegments] = useState<Segment[]>(() => AppStorage.getSegments());
  const [flags, setFlags] = useState<Flag[]>(() => AppStorage.getFlags());
  const [corrections, setCorrections] = useState<Correction[]>(() => AppStorage.getCorrections());
  const [speakerRoles, setSpeakerRoles] = useState<SpeakerRoleMapping[]>(() =>
    AppStorage.getSpeakerRoles()
  );
  const [participants, setParticipants] = useState<CourtParticipant[]>(() =>
    AppStorage.getParticipants()
  );

  const [currentStep, setCurrentStep] = useState<Step>('dashboard');
  const [showAbout, setShowAbout] = useState(false);
  const [showHowItWorks, setShowHowItWorks] = useState(false);
  const [showFaq, setShowFaq] = useState(false);
  const [showQrModal, setShowQrModal] = useState(false);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const addToast = useCallback(
    (message: string, type: 'success' | 'error' | 'warning' | 'info' = 'info', title?: string) => {
      const id = 'toast_' + Date.now() + '_' + Math.random().toString(36).substring(2, 6);
      setToasts((prev) => [...prev, { id, message, type, title }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 5000);
    },
    []
  );

  const dismissToast = (id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  const refreshAuthStatus = useCallback(async () => {
    try {
      const status = await ApiClient.getAuthStatus();
      setAuthStatus(status);
      if (status.authenticated && status.user && status.user.email !== 'prototype@hakiscribe.local') {
        setAuthUser(status.user);
        setReviewer(status.user.name);
        AppStorage.setReviewer(status.user.name);
      } else if (status.prototypeAccessEnabled !== false) {
        if (!status.authenticated) {
          await ApiClient.ensurePrototypeSession();
        }
        setAuthUser(null);
      }
    } catch {
      // Fall back to open prototype workspace
    } finally {
      setAuthChecking(false);
    }
  }, []);

  useEffect(() => {
    refreshAuthStatus();
  }, [refreshAuthStatus]);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      setAuthUser(null);
      ApiClient.ensurePrototypeSession().catch(() => {
        setShowAuthModal(true);
        addToast('Your session expired or was revoked. Please sign in again.', 'warning');
      });
    });
    return () => setUnauthorizedHandler(null);
  }, [addToast]);

  useEffect(() => {
    if (localStorage.getItem('hakiscribe_mock_mode') !== null) return;
    ApiClient.getHealth()
      .then((health) => {
        if (health && health.metaMode) {
          setMockMode(health.metaMode !== 'REAL');
        }
      })
      .catch(() => {});
  }, []);

  const handleAuthenticated = (user: User) => {
    setAuthUser(user);
    setReviewer(user.name);
    AppStorage.setReviewer(user.name);
    setShowAuthModal(false);
  };

  const handleSignOut = async () => {
    await ApiClient.logout();
    setAuthToken(null);
    setAuthUser(null);
    setReviewer('Prototype Reviewer');
    setRecording(null);
    setSegments([]);
    setFlags([]);
    setCorrections([]);
    setSpeakerRoles([]);
    setParticipants([]);
    AppStorage.clearAll();
    localStorage.removeItem('hakiscribe_reviewer');
    setCurrentStep('dashboard');
    await refreshAuthStatus();
    addToast('Signed out cleanly.', 'info');
  };

  const handleMockModeChange = (val: boolean) => {
    setMockMode(val);
    AppStorage.setMockMode(val);
  };

  const handleRecordingChange = (rec: Recording | null) => {
    setRecording(rec);
    if (!rec) {
      setSegments([]);
      setFlags([]);
      setCorrections([]);
      setSpeakerRoles([]);
      setParticipants([]);
      setCurrentStep('upload');
    } else if (rec.status === 'UPLOADED') {
      setSegments([]);
      setFlags([]);
      setCorrections([]);
      setSpeakerRoles([]);
      setParticipants([]);
      AppStorage.setSegments([]);
      AppStorage.setFlags([]);
      AppStorage.setCorrections([]);
      AppStorage.setSpeakerRoles([]);
      AppStorage.setParticipants([]);
    } else {
      setSegments(AppStorage.getSegments());
      setFlags(AppStorage.getFlags());
      setCorrections(AppStorage.getCorrections());
      setSpeakerRoles(AppStorage.getSpeakerRoles());
      setParticipants(AppStorage.getParticipants());
    }
  };

  const handleSelectSession = async (rec: Recording) => {
    setRecording(rec);
    AppStorage.setRecording(rec);
    try {
      const transcript = await ApiClient.getTranscript(rec.id);
      if (transcript && transcript.segments) {
        setSegments(transcript.segments as any);
        AppStorage.setSegments(transcript.segments as any);
      }
      const [fetchedFlags, fetchedCorrections, fetchedRoles, fetchedParticipants] = await Promise.all([
        ApiClient.getFlags(rec.id),
        ApiClient.getHistory(rec.id),
        ApiClient.getSpeakerRoles(rec.id),
        ApiClient.getParticipants(rec.id),
      ]);
      setFlags(fetchedFlags as any);
      AppStorage.setFlags(fetchedFlags as any);
      setCorrections(fetchedCorrections as any);
      AppStorage.setCorrections(fetchedCorrections as any);
      setSpeakerRoles(fetchedRoles as any);
      AppStorage.setSpeakerRoles(fetchedRoles as any);
      setParticipants(fetchedParticipants as any);
      AppStorage.setParticipants(fetchedParticipants as any);
    } catch {
      // Fallback to storage
      setSegments(AppStorage.getSegments());
      setFlags(AppStorage.getFlags());
      setCorrections(AppStorage.getCorrections());
      setSpeakerRoles(AppStorage.getSpeakerRoles());
      setParticipants(AppStorage.getParticipants());
    }
  };

  const handleLoadLiveRecording = (rec: Recording, liveSegments: Segment[]) => {
    AppStorage.clearAll();
    AppStorage.setRecording(rec);
    AppStorage.setSegments(liveSegments);
    setRecording(rec);
    setSegments(liveSegments);
    setFlags([]);
    setCorrections([]);
    setSpeakerRoles([]);
    setParticipants([]);
    addToast('Live microphone session saved to review desk.', 'success');
    setCurrentStep('review');
  };

  const hasRecording = recording !== null;
  const hasTranscript = segments.length > 0;
  const isWorkflowStep = ['upload', 'transcribe', 'review', 'export'].includes(currentStep);

  const requiresStrictLogin = authStatus?.prototypeAccessEnabled === false && !authUser;

  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-[#FAF7F0] text-[#1F2A24] text-sm">
      {/* Sidebar Navigation & Reviewer Controls */}
      <Sidebar
        reviewer={reviewer}
        authUser={authUser}
        onSignOut={handleSignOut}
        onRequestSignIn={() => {
          setShowAbout(false);
          setShowHowItWorks(false);
          setShowFaq(false);
          setShowAuthModal(true);
        }}
        mockMode={mockMode}
        onMockModeChange={handleMockModeChange}
        currentStep={currentStep}
        onNavigate={(step) => {
          setShowAbout(false);
          setShowHowItWorks(false);
          setShowFaq(false);
          setShowAuthModal(false);
          setCurrentStep(step);
        }}
        onOpenAbout={() => {
          setShowAbout(true);
          setShowHowItWorks(false);
          setShowFaq(false);
          setShowAuthModal(false);
        }}
        onOpenHowItWorks={() => {
          setShowHowItWorks(true);
          setShowAbout(false);
          setShowFaq(false);
          setShowAuthModal(false);
        }}
        onOpenFaq={() => {
          setShowFaq(true);
          setShowAbout(false);
          setShowHowItWorks(false);
          setShowAuthModal(false);
        }}
        onOpenQr={() => setShowQrModal(true)}
        hasRecording={hasRecording}
        hasTranscript={hasTranscript}
      />

      {/* Main Content Workspace */}
      <main className="flex-1 flex flex-col w-full min-w-0 max-w-6xl mx-auto px-3 sm:px-4 md:px-8 py-4 sm:py-6 text-sm overflow-x-hidden">
        {/* Takeover Views */}
        {showAbout ? (
          <AboutView onBack={() => setShowAbout(false)} />
        ) : showHowItWorks ? (
          <HowItWorksView onBack={() => setShowHowItWorks(false)} />
        ) : showFaq ? (
          <FaqView onBack={() => setShowFaq(false)} />
        ) : authChecking ? (
          <div className="flex-1 flex items-center justify-center py-12 text-sm text-[#57534E]">
            Loading judicial workspace...
          </div>
        ) : showAuthModal || requiresStrictLogin ? (
          <>
            <div className="flex-1">
              <AuthPanel
                authStatus={authStatus}
                defaultName={authUser?.name || ''}
                onAuthenticated={handleAuthenticated}
                onRefreshStatus={refreshAuthStatus}
                onCancel={!requiresStrictLogin ? () => setShowAuthModal(false) : undefined}
                onNotify={addToast}
              />
            </div>
            <Footer />
          </>
        ) : (
          <>
            {/* 4-Step Stepper (active during sequential transcription pipeline) */}
            {isWorkflowStep && (
              <Stepper
                currentStep={currentStep}
                onSelectStep={(step) => setCurrentStep(step)}
                hasRecording={hasRecording}
                hasTranscript={hasTranscript}
              />
            )}

            {/* Step Views */}
            <div className="flex-1">
              {currentStep === 'dashboard' && (
                <DashboardView
                  reviewer={reviewer}
                  onNavigate={(step) => setCurrentStep(step)}
                  onSelectSession={handleSelectSession}
                  onNotify={addToast}
                />
              )}

              {currentStep === 'upload' && (
                <UploadView
                  reviewer={reviewer}
                  recording={recording}
                  onRecordingChange={handleRecordingChange}
                  onNavigateToTranscribe={() => setCurrentStep('transcribe')}
                  onNotify={addToast}
                />
              )}

              {currentStep === 'transcribe' && (
                <TranscribeView
                  reviewer={reviewer}
                  recording={recording}
                  segments={segments}
                  onSegmentsChange={(newSegments) => {
                    setSegments(newSegments);
                    AppStorage.setSegments(newSegments);
                  }}
                  mockMode={mockMode}
                  onMockModeChange={handleMockModeChange}
                  speakerRoles={speakerRoles}
                  participants={participants}
                  onNavigateToUpload={() => setCurrentStep('upload')}
                  onNavigateToReview={() => setCurrentStep('review')}
                  onNotify={addToast}
                />
              )}

              {currentStep === 'review' && (
                <ReviewView
                  reviewer={reviewer}
                  recording={recording}
                  segments={segments}
                  onSegmentsChange={(newSegments) => {
                    setSegments(newSegments);
                    AppStorage.setSegments(newSegments);
                  }}
                  flags={flags}
                  onFlagsChange={(newFlags) => {
                    setFlags(newFlags);
                    AppStorage.setFlags(newFlags);
                  }}
                  corrections={corrections}
                  onCorrectionsChange={(newCorrections) => {
                    setCorrections(newCorrections);
                    AppStorage.setCorrections(newCorrections);
                  }}
                  speakerRoles={speakerRoles}
                  onSpeakerRolesChange={(newRoles) => {
                    setSpeakerRoles(newRoles);
                    AppStorage.setSpeakerRoles(newRoles);
                  }}
                  participants={participants}
                  onParticipantsChange={(newParticipants) => {
                    setParticipants(newParticipants);
                    AppStorage.setParticipants(newParticipants);
                  }}
                  onNavigateToUpload={() => setCurrentStep('upload')}
                  onNavigateToTranscribe={() => setCurrentStep('transcribe')}
                  onNavigateToExport={() => setCurrentStep('export')}
                  onNotify={addToast}
                />
              )}

              {currentStep === 'export' && (
                <ExportView
                  reviewer={reviewer}
                  recording={recording}
                  segments={segments}
                  flags={flags}
                  corrections={corrections}
                  speakerRoles={speakerRoles}
                  participants={participants}
                  onNavigateToUpload={() => setCurrentStep('upload')}
                  onNavigateToTranscribe={() => setCurrentStep('transcribe')}
                  onNotify={addToast}
                />
              )}

              {currentStep === 'live' && (
                <LiveView
                  reviewer={reviewer}
                  onBackToWorkflow={() => setCurrentStep('upload')}
                  onLoadLiveRecording={handleLoadLiveRecording}
                  onNotify={addToast}
                />
              )}

              {currentStep === 'history' && (
                <HistoryView
                  reviewer={reviewer}
                  onNavigate={(step) => setCurrentStep(step)}
                  onSelectSession={handleSelectSession}
                  onNotify={addToast}
                />
              )}
            </div>

            {/* Site Footer */}
            <Footer />
          </>
        )}
      </main>

      {/* Global Accessible Notification Toasts */}
      <NotificationToast toasts={toasts} onDismiss={dismissToast} />

      {/* Global Quick QR Access Modal */}
      <QrAccessModal
        isOpen={showQrModal}
        onClose={() => setShowQrModal(false)}
        title="HakiScribe-AI QR Access"
        subtitle="Scan to open HakiScribe-AI directly on your mobile device or copy the verified URL."
        targetUrl={typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3000'}
      />
    </div>
  );
};

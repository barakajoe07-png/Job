import React, { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  Languages,
  Mic,
  Save,
  ShieldAlert,
  Square,
  Upload,
} from 'lucide-react';
import {
  blobToDataUrl,
  formatAudioSize,
  getVoiceClipFromLocal,
  saveVoiceClipToLocal,
  type LocalVoiceClip,
} from '../lib/voiceAudioStorage';
import type { UserProfile } from '../types/portal';

interface FluencyQuestion {
  id: string;
  prompt: string;
  options: string[];
  correctIndex: number;
}

interface LanguagePack {
  code: string;
  label: string;
  speakingPrompt: string;
  questions: FluencyQuestion[];
}

const LANGUAGE_PACKS: LanguagePack[] = [
  {
    code: 'English',
    label: 'English (Canada, Ireland, UK, Global)',
    speakingPrompt:
      'In 15–45 seconds, introduce yourself clearly in English: state your full name, your practical work experience, and why you need this overseas job.',
    questions: [
      {
        id: 'en_1',
        prompt:
          'Your supervisor says: "Please sanitize the guest lobby before the 2:00 PM bus arrives." What should you do first?',
        options: [
          'Wait until 2:30 PM to ask if the bus arrived',
          'Clean and disinfect the lobby area right away before 2:00 PM',
          'Leave the lobby and go to the staff canteen',
        ],
        correctIndex: 1,
      },
      {
        id: 'en_2',
        prompt: 'Choose the clearest and most polite workplace reply:',
        options: [
          'Good morning, I have finished inspecting the rooms and restocked all towels.',
          'Rooms finish I go now okay.',
          'Yesterday tomorrow cleaning no towels.',
        ],
        correctIndex: 0,
      },
      {
        id: 'en_3',
        prompt:
          'A safety sign in a warehouse reads: "HIGH-VISIBILITY VEST AND SAFETY BOOTS REQUIRED BEYOND THIS DOOR." What does it mean?',
        options: [
          'Only visitors need to wear vests',
          'You must wear protective vest and boots before entering that work zone',
          'Shoes are optional inside the warehouse',
        ],
        correctIndex: 1,
      },
      {
        id: 'en_4',
        prompt:
          'If you notice a leaking pipe or slippery floor at your workplace, what is the right action?',
        options: [
          'Ignore it because another shift will handle it',
          'Put up a wet-floor caution sign and report it to your supervisor immediately',
          'Turn off the lights so nobody sees it',
        ],
        correctIndex: 1,
      },
    ],
  },
  {
    code: 'Swahili',
    label: 'Kiswahili (Regional & East African Desk)',
    speakingPrompt:
      'Kwa sekunde 15–45, eleza kwa sauti yako: jina lako kamili, kazi unayoweza kufanya vizuri, na kwa nini unahitaji nafasi hii ya kazi ng’ambo.',
    questions: [
      {
        id: 'sw_1',
        prompt: 'Msimamizi akisema "Tafadhali vaa glavu na viatu vya usalama kabla ya kuingia jikoni", maana yake ni nini?',
        options: [
          'Uvue viatu kabla ya kuingia kazini',
          'Uvae vifaa vya kujikinga kabla ya kuanza kazi jikoni',
          'Uache kazi na uende nyumbani',
        ],
        correctIndex: 1,
      },
      {
        id: 'sw_2',
        prompt: 'Chagua sentensi sahihi ya heshima kazini:',
        options: [
          'Habari ya asubuhi bosi, nimekamilisha kazi yangu ya asubuhi.',
          'Mimi sijui chochote leo sitafanya.',
          'Kesho jana hakuna kazi kabisa.',
        ],
        correctIndex: 0,
      },
      {
        id: 'sw_3',
        prompt: 'Kama mteja anaomba msaada wa haraka, unafanya nini?',
        options: [
          'Unamsikiliza kwa heshima na kumsaidia au kumwita msimamizi',
          'Unamwacha asubiri masaa matatu bila maelezo',
          'Unazima simu ya kazini',
        ],
        correctIndex: 0,
      },
      {
        id: 'sw_4',
        prompt: 'Kwa nini uaminifu na kufika kwa wakati ni muhimu kwa wafanyakazi wa ng’ambo?',
        options: [
          'Hujenga imani na kulinda mkataba wako wa kazi',
          'Si muhimu kama unapenda kuchelewa',
          'Hupunguza mshahara wako',
        ],
        correctIndex: 0,
      },
    ],
  },
  {
    code: 'French',
    label: 'French (Canada Quebec & Luxembourg Track)',
    speakingPrompt:
      'En 15–45 secondes, présentez-vous en français : votre nom, votre expérience professionnelle et pourquoi vous avez besoin de ce poste.',
    questions: [
      {
        id: 'fr_1',
        prompt: 'Que signifie "Port du casque obligatoire sur le chantier" ?',
        options: [
          'Il est interdit de travailler le matin',
          'Vous devez obligatoirement porter un casque de sécurité sur le site',
          'Le déjeuner est servi à midi',
        ],
        correctIndex: 1,
      },
      {
        id: 'fr_2',
        prompt: 'Choisissez la phrase professionnelle correcte :',
        options: [
          'Bonjour, je suis prêt à commencer mon service et à aider l’équipe.',
          'Demain rien travail merci non.',
          'Moi dormir maintenant bureau.',
        ],
        correctIndex: 0,
      },
      {
        id: 'fr_3',
        prompt: 'Si un client pose une question que vous ne comprenez pas bien :',
        options: [
          'Vous demandez poliment de répéter ou vous appelez un collègue',
          'Vous partez sans répondre',
          'Vous fermez la porte',
        ],
        correctIndex: 0,
      },
      {
        id: 'fr_4',
        prompt: '"Horaires de travail : 08h00 à 16h30" signifie :',
        options: [
          'Le travail commence à 8h00 et finit à 16h30',
          'La pause dure 8 heures',
          'Le magasin est fermé toute la semaine',
        ],
        correctIndex: 0,
      },
    ],
  },
  {
    code: 'German',
    label: 'German (Germany Logistics, Warehouse & Care Track)',
    speakingPrompt:
      'Sprechen Sie 15–45 Sekunden: Sagen Sie Ihren Namen, Ihre Berufserfahrung und warum Sie diese Arbeitsstelle in Europa brauchen.',
    questions: [
      {
        id: 'de_1',
        prompt: 'Was bedeutet "Sicherheitsschuhe tragen" im Lager?',
        options: [
          'Im Lager müssen Arbeitssicherheitsschuhe getragen werden',
          'Man darf barfuß laufen',
          'Nur am Sonntag arbeiten',
        ],
        correctIndex: 0,
      },
      {
        id: 'de_2',
        prompt: 'Welche Antwort ist höflich und professionell?',
        options: [
          'Guten Tag, ich habe die Lieferung kontrolliert und alles ist bereit.',
          'Nein danke Arbeit fertig gestern.',
          'Heute nicht da schlafen.',
        ],
        correctIndex: 0,
      },
      {
        id: 'de_3',
        prompt: 'Wann beginnt die Frühschicht bei "06:00 – 14:00 Uhr"?',
        options: [
          'Um 6 Uhr morgens',
          'Um 6 Uhr abends',
          'Um Mitternacht',
        ],
        correctIndex: 0,
      },
      {
        id: 'de_4',
        prompt: 'Wenn eine Maschine defekt ist, was tun Sie?',
        options: [
          'Sofort ausschalten und den Vorarbeiter informieren',
          'Einfach weiterlaufen lassen',
          'Nichts sagen',
        ],
        correctIndex: 0,
      },
    ],
  },
  {
    code: 'Arabic',
    label: 'Arabic (UAE & Qatar Hospitality / Logistics Track)',
    speakingPrompt:
      'In 15–45 seconds, speak clearly in Arabic or English + Arabic greeting: introduce yourself, your job skill, and why you need this Gulf placement.',
    questions: [
      {
        id: 'ar_1',
        prompt: 'What does "أهلاً وسهلاً" (Ahlan wa sahlan) mean when welcoming a hotel guest?',
        options: [
          'The hotel is closed',
          'Welcome — warm polite greeting',
          'Check-out only',
        ],
        correctIndex: 1,
      },
      {
        id: 'ar_2',
        prompt: 'What does "ممنوع الدخول" (Mamnou al-dukhoul) mean on a staff door?',
        options: [
          'Staff canteen inside',
          'Authorized entry only / Do not enter',
          'Free parking',
        ],
        correctIndex: 1,
      },
      {
        id: 'ar_3',
        prompt: 'Which polite phrase means "Thank you very much"?',
        options: ['شكراً جزيلاً (Shukran jazeelan)', 'مع السلامة (Ma’a salama)', 'من فضلك (Min fadlak)'],
        correctIndex: 0,
      },
      {
        id: 'ar_4',
        prompt: 'If a supervisor gives an urgent safety instruction in the warehouse, you should:',
        options: [
          'Confirm you understood and follow it immediately',
          'Wait until the end of the week',
          'Leave the shift early',
        ],
        correctIndex: 0,
      },
    ],
  },
];

interface LanguageFluencyTestViewProps {
  uid: string;
  profile: UserProfile | null;
  onSaveFluencyResult: (payload: {
    fluencyLanguage: string;
    fluencyScore: number;
    fluencyLevel: string;
    voiceAudioDurationSec: number;
    voiceAudioSizeLabel: string;
    voiceStatementSummary: string;
    voiceRecordedAt: string;
    voiceReviewStatus: 'Submitted' | 'Approved' | 'Retake Requested';
  }) => Promise<void>;
}

export const LanguageFluencyTestView: React.FC<LanguageFluencyTestViewProps> = ({
  uid,
  profile,
  onSaveFluencyResult,
}) => {
  const [selectedLang, setSelectedLang] = useState(
    profile?.fluencyLanguage || 'English',
  );
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [summaryText, setSummaryText] = useState(
    profile?.voiceStatementSummary || '',
  );

  // Audio recording & playback state
  const [isRecording, setIsRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [audioClip, setAudioClip] = useState<LocalVoiceClip | null>(() =>
    getVoiceClipFromLocal(uid),
  );
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [savedBanner, setSavedBanner] = useState(false);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);
  const secondsRef = useRef(0);

  const currentPack =
    LANGUAGE_PACKS.find((p) => p.code === selectedLang) || LANGUAGE_PACKS[0];

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
      streamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  const handleStartRecording = async () => {
    setErrorMsg(null);
    setSavedBanner(false);
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setErrorMsg(
        'Microphone recording is not available in this browser view. Use the "Upload Audio File" button below instead.',
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      chunksRef.current = [];
      secondsRef.current = 0;
      setRecordSeconds(0);

      const recorder = new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          chunksRef.current.push(event.data);
        }
      };

      recorder.onstop = async () => {
        if (timerRef.current) {
          window.clearInterval(timerRef.current);
          timerRef.current = null;
        }
        stream.getTracks().forEach((t) => t.stop());

        const mimeType = recorder.mimeType || 'audio/webm';
        const blob = new Blob(chunksRef.current, { type: mimeType });
        const durationSec = Math.max(1, secondsRef.current);

        if (blob.size < 1024) {
          setErrorMsg(
            'Recording was too short or silent. Speak for at least 5 seconds explaining why you need the job.',
          );
          return;
        }

        try {
          const dataUrl = await blobToDataUrl(blob);
          const clip: LocalVoiceClip = {
            dataUrl,
            mimeType,
            durationSec,
            sizeLabel: `${formatAudioSize(blob.size)} · ${mimeType.split(';')[0]}`,
            recordedAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
          };
          saveVoiceClipToLocal(uid, clip);
          setAudioClip(clip);
        } catch (err) {
          setErrorMsg(
            err instanceof Error ? err.message : 'Unable to save audio clip.',
          );
        }
      };

      recorder.start();
      setIsRecording(true);
      timerRef.current = window.setInterval(() => {
        secondsRef.current += 1;
        setRecordSeconds(secondsRef.current);
        if (secondsRef.current >= 60 && mediaRecorderRef.current?.state === 'recording') {
          mediaRecorderRef.current.stop();
          setIsRecording(false);
        }
      }, 1000);
    } catch {
      setErrorMsg(
        'Microphone access was blocked. Allow microphone permission or upload a voice recording file (.mp3 / .m4a / .wav / .ogg) below.',
      );
    }
  };

  const handleStopRecording = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
      mediaRecorderRef.current.stop();
    }
    setIsRecording(false);
  };

  const handlePickAudioFile = async (file: File | undefined) => {
    if (!file) return;
    setErrorMsg(null);
    if (!file.type.startsWith('audio/')) {
      setErrorMsg('Select a valid audio file (.mp3, .m4a, .wav, .ogg, .webm).');
      return;
    }
    if (file.size > 3 * 1024 * 1024) {
      setErrorMsg('Audio file must be under 3 MB (under ~60 seconds).');
      return;
    }
    try {
      const dataUrl = await blobToDataUrl(file);
      const tempAudio = new Audio(dataUrl);
      const durationSec = await new Promise<number>((resolve) => {
        tempAudio.onloadedmetadata = () =>
          resolve(Math.max(1, Math.round(tempAudio.duration || 15)));
        tempAudio.onerror = () => resolve(15);
      });
      const clip: LocalVoiceClip = {
        dataUrl,
        mimeType: file.type,
        durationSec,
        sizeLabel: `${formatAudioSize(file.size)} · ${file.name}`,
        recordedAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
      };
      saveVoiceClipToLocal(uid, clip);
      setAudioClip(clip);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to read audio file.',
      );
    }
  };

  const handleSubmitAssessment = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSavedBanner(false);

    const answeredCount = currentPack.questions.filter(
      (q) => answers[q.id] !== undefined,
    ).length;
    if (answeredCount < currentPack.questions.length) {
      setErrorMsg(
        `Answer all ${currentPack.questions.length} ${currentPack.code} comprehension questions before submitting.`,
      );
      return;
    }

    if (!audioClip && !profile?.voiceRecordedAt) {
      setErrorMsg(
        'Record (or upload) your short voice explanation of why you need the job before submitting.',
      );
      return;
    }

    const correctCount = currentPack.questions.filter(
      (q) => answers[q.id] === q.correctIndex,
    ).length;
    const quizPct = Math.round((correctCount / currentPack.questions.length) * 75);
    const voiceBonus = (audioClip?.durationSec || profile?.voiceAudioDurationSec || 0) >= 8 ? 25 : 15;
    const totalScore = Math.min(100, quizPct + voiceBonus);
    const level =
      totalScore >= 85 ? 'Fluent' : totalScore >= 65 ? 'Conversational' : 'Basic';

    setSaving(true);
    try {
      await onSaveFluencyResult({
        fluencyLanguage: currentPack.code,
        fluencyScore: totalScore,
        fluencyLevel: level,
        voiceAudioDurationSec:
          audioClip?.durationSec || profile?.voiceAudioDurationSec || 12,
        voiceAudioSizeLabel:
          audioClip?.sizeLabel || profile?.voiceAudioSizeLabel || 'Audio verified',
        voiceStatementSummary:
          summaryText.trim() ||
          `Recorded ${audioClip?.durationSec || 12}s ${currentPack.code} voice explanation for job readiness.`,
        voiceRecordedAt:
          audioClip?.recordedAt ||
          profile?.voiceRecordedAt ||
          new Date().toISOString().slice(0, 16).replace('T', ' '),
        voiceReviewStatus: 'Submitted',
      });
      setSavedBanner(true);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Solid Forest Emerald Summary Card — Hairline Divided */}
      <section className="bg-[#064E3B] text-white border border-emerald-900 rounded-xl p-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div>
            <p className="text-xs font-semibold text-emerald-200 flex items-center gap-1.5">
              <Languages className="w-4 h-4" />
              <span>Oral &amp; Written Screening · Anti-Spam Verification</span>
            </p>
            <h2 className="font-display text-2xl font-bold text-white mt-1">
              Language Fluency &amp; Voice Motivation Test
            </h2>
            <p className="text-xs text-emerald-100 mt-1.5 max-w-2xl leading-relaxed">
              Overseas employers require genuine applicants who can follow safety instructions and explain their work goals. Complete the 4-question language check and record a short voice note explaining why you need the job.
            </p>
          </div>

          <div className="pt-4 border-t border-emerald-700 md:pt-0 md:border-t-0 md:border-l md:border-emerald-700 md:pl-6 shrink-0 min-w-[200px]">
            <p className="text-[11px] text-emerald-200">Current Fluency Status</p>
            <p className="font-mono text-lg font-bold text-white tabular-nums mt-0.5">
              {profile?.fluencyScore !== undefined
                ? `${profile.fluencyScore}% · ${profile.fluencyLevel}`
                : 'Not Completed'}
            </p>
            <p className="text-[11px] text-emerald-200 mt-0.5">
              {profile?.fluencyLanguage
                ? `${profile.fluencyLanguage} · ${profile.voiceReviewStatus || 'Submitted'}`
                : 'Select a language below'}
            </p>
          </div>
        </div>
      </section>

      {errorMsg && (
        <div className="p-4 bg-red-50 border border-red-200 rounded-xl text-xs text-red-800 font-medium flex items-start gap-2">
          <ShieldAlert className="w-4 h-4 text-red-700 shrink-0 mt-0.5" />
          <span>{errorMsg}</span>
        </div>
      )}

      {savedBanner && (
        <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-xl text-xs text-emerald-900 font-medium flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
          <span>
            Language Fluency Test &amp; Voice Recording saved to your dossier! Screening officers and employers can now review your score.
          </span>
        </div>
      )}

      <form onSubmit={handleSubmitAssessment} className="space-y-6">
        {/* Step A: Language Selector */}
        <section className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-3">
          <h3 className="font-display text-sm font-bold text-slate-900">
            1. Choose Assessment Language
          </h3>
          <div className="flex flex-wrap gap-2">
            {LANGUAGE_PACKS.map((pack) => (
              <button
                key={pack.code}
                type="button"
                onClick={() => {
                  setSelectedLang(pack.code);
                  setAnswers({});
                }}
                className={`min-h-[40px] px-3.5 py-2 text-xs font-semibold rounded-lg border transition-colors duration-150 cursor-pointer ${
                  selectedLang === pack.code
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                }`}
              >
                {pack.label}
              </button>
            ))}
          </div>
        </section>

        {/* Step B: 4 Workplace Fluency Questions (Hairline Divided) */}
        <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 sm:px-6 py-4 border-b border-slate-200">
            <h3 className="font-display text-sm font-bold text-slate-900">
              2. {currentPack.code} Workplace &amp; Safety Comprehension
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Select the best answer for each question.
            </p>
          </div>

          <div className="divide-y divide-slate-200">
            {currentPack.questions.map((q, qIdx) => (
              <div key={q.id} className="p-5 sm:p-6 space-y-3">
                <p className="text-xs font-semibold text-slate-900 leading-relaxed">
                  {qIdx + 1}. {q.prompt}
                </p>
                <div className="space-y-2">
                  {q.options.map((opt, optIdx) => {
                    const checked = answers[q.id] === optIdx;
                    return (
                      <label
                        key={opt}
                        className={`min-h-[44px] flex items-center gap-3 px-3.5 py-2.5 rounded-lg border text-xs cursor-pointer transition-colors duration-150 ${
                          checked
                            ? 'bg-emerald-50 border-emerald-600 text-slate-900 font-medium'
                            : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        <input
                          type="radio"
                          name={q.id}
                          checked={checked}
                          onChange={() =>
                            setAnswers((prev) => ({ ...prev, [q.id]: optIdx }))
                          }
                          className="text-emerald-600 focus:ring-emerald-600 shrink-0"
                        />
                        <span>{opt}</span>
                      </label>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Step C: Record Spoken Audio Explanation ("Why You Need the Job") */}
        <section className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-4">
          <div className="space-y-2 pb-4 border-b border-slate-200">
            <h3 className="font-display text-sm font-bold text-slate-900 flex items-center gap-2">
              <Mic className="w-4 h-4 text-emerald-600" />
              <span>3. Record Voice Explanation — Why You Need This Job</span>
            </h3>
            <p className="text-xs text-slate-700 leading-relaxed">
              <strong>Speaking Prompt ({currentPack.code}):</strong> {currentPack.speakingPrompt}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {!isRecording ? (
              <button
                type="button"
                onClick={() => void handleStartRecording()}
                className="min-h-[42px] inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors duration-150 cursor-pointer"
              >
                <Mic className="w-4 h-4 text-emerald-400" />
                <span>
                  {audioClip ? 'Record New Voice Clip' : 'Start Recording Audio'}
                </span>
              </button>
            ) : (
              <button
                type="button"
                onClick={handleStopRecording}
                className="min-h-[42px] inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-red-600 hover:bg-red-700 rounded-lg transition-colors duration-150 cursor-pointer"
              >
                <Square className="w-3.5 h-3.5 fill-white" />
                <span className="font-mono tabular-nums">
                  Stop Recording (00:{String(recordSeconds).padStart(2, '0')} / 01:00)
                </span>
              </button>
            )}

            <label className="min-h-[42px] inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors duration-150 cursor-pointer">
              <Upload className="w-3.5 h-3.5" />
              <span>Or Upload Audio File</span>
              <input
                type="file"
                accept="audio/*"
                onChange={(e) => void handlePickAudioFile(e.target.files?.[0])}
                className="sr-only"
              />
            </label>
          </div>

          {audioClip && (
            <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-lg space-y-2.5">
              <div className="flex items-center justify-between text-xs text-emerald-900">
                <span className="font-semibold">
                  Voice Clip Ready ({audioClip.durationSec}s · {audioClip.sizeLabel})
                </span>
                <span className="font-mono text-[11px] tabular-nums">{audioClip.recordedAt}</span>
              </div>
              <audio controls src={audioClip.dataUrl} className="w-full h-10" />
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Short Written Summary of Your Voice Explanation (Optional)
            </label>
            <textarea
              rows={2}
              value={summaryText}
              onChange={(e) => setSummaryText(e.target.value)}
              placeholder="Briefly type why you need this job and your work commitment (helps employers review faster)..."
              className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-600"
            />
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={saving || isRecording}
              className="w-full sm:w-auto min-h-[42px] inline-flex items-center justify-center gap-2 px-5 py-2.5 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 rounded-lg transition-colors duration-150 cursor-pointer"
            >
              <Save className="w-4 h-4" />
              <span>
                {saving
                  ? 'Saving Fluency & Voice...'
                  : 'Submit Language Test & Voice Explanation'}
              </span>
            </button>
          </div>
        </section>
      </form>
    </div>
  );
};

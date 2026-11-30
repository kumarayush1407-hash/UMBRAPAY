import { useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  AudioLines,
  Mic,
  ShieldCheck,
  TriangleAlert,
} from "lucide-react";
import { api } from "../lib/api.js";

const examples = [
  "OTP / one-time password",
  "Bank account",
  "PIN",
  "Urgent transfer",
  "Remote access",
];

export default function VoiceShield({
  transcript,
  onTranscriptChange,
  analysis,
  onAnalysisChange,
}) {
  const [status, setStatus] = useState("Transcript is checked by your local UMBRAPAY API and is not saved.");
  const [listening, setListening] = useState(false);
  const recognitionRef = useRef(null);

  useEffect(() => {
    let active = true;
    onAnalysisChange(null);
    setStatus("Checking transcript…");
    const timer = window.setTimeout(async () => {
      try {
        const result = await api("/risk/voice", {
          method: "POST",
          body: JSON.stringify({ transcript }),
        });
        if (!active) return;
        onAnalysisChange(result);
        setStatus("Keyword check complete. The transcript was not stored.");
      } catch (error) {
        if (!active) return;
        setStatus(`Could not check the transcript: ${error.message}`);
      }
    }, 250);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [transcript, onAnalysisChange]);

  useEffect(
    () => () => {
      recognitionRef.current?.stop();
    },
    [],
  );

  function startListening() {
    const SpeechRecognition =
      window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setStatus(
        "Speech recognition is not available in this browser. You can type the transcript instead.",
      );
      return;
    }
    const recognition = new SpeechRecognition();
    recognition.lang = "en-IN";
    recognition.interimResults = false;
    recognitionRef.current = recognition;
    recognition.onstart = () => {
      setListening(true);
      setStatus("Listening… check that you have permission to use your microphone.");
    };
    recognition.onresult = (event) => {
      onTranscriptChange(event.results[0][0].transcript);
      setStatus("Transcript received. Checking for common scam signals…");
    };
    recognition.onerror = () => {
      setStatus("Could not use speech recognition. You can type the words instead.");
    };
    recognition.onend = () => setListening(false);
    recognition.start();
  }

  const risk = analysis?.risk ?? 0;
  const highRisk = risk >= 60;

  return (
    <section className="voice-layout">
      <article className="panel voice-card">
        <span className="eyebrow">CALL SAFETY CHECK</span>
        <button
          className={`microphone-button ${listening ? "listening" : ""}`}
          onClick={startListening}
          type="button"
          aria-label="Start voice safety check"
          aria-pressed={listening}
        >
          {listening ? <AudioLines size={28} /> : <Mic size={27} />}
        </button>
        <h2>Check what you heard</h2>
        <p>
          Use your microphone or type the phrases from a suspicious call. We’ll
          look for common banking-related pressure tactics.
        </p>
        <span className="voice-status" aria-live="polite">{status}</span>
        <textarea
          className="transcript-input"
          value={transcript}
          onChange={(event) => onTranscriptChange(event.target.value)}
          aria-label="Call transcript"
          placeholder="Example: They asked me to share my bank OTP…"
          maxLength={10000}
          rows={4}
        />
        <p className="speech-note">
          Speech recognition is provided by your browser and may use its own
          service. UMBRAPAY does not store your transcript.
        </p>
      </article>

      <article className="panel voice-results">
        <div className="panel-heading">
          <div>
            <h3>Scam signal check</h3>
            <p>Keyword screening is an awareness aid, not a diagnosis.</p>
          </div>
          {highRisk ? (
            <AlertTriangle className="heading-alert" size={18} />
          ) : (
            <ShieldCheck className="heading-safe" size={18} />
          )}
        </div>
        <div className="risk-meter">
          <div className="risk-meter-heading">
            <strong>{risk}%</strong>
            <span>Potential scam signals</span>
          </div>
          <div className="meter-track">
            <div
              className={`meter-fill ${highRisk ? "high" : ""}`}
              style={{ width: `${risk}%` }}
            />
          </div>
        </div>
        <div className="risk-factor">
          Banking-related terms
          <strong>{analysis?.matched_terms?.length ?? 0} found</strong>
        </div>
        <div className="risk-factor">
          Safety reminder
          <strong>Never share OTPs</strong>
        </div>
        <div className="keyword-list">
          {examples.map((example) => (
            <span className="keyword-pill" key={example}>{example}</span>
          ))}
        </div>
        {analysis?.matched_terms?.length > 0 && (
          <div className="detected-terms">
            <TriangleAlert size={14} />
            Detected: {analysis.matched_terms.join(", ")}
          </div>
        )}
        <p className="risk-disclaimer">
          If in doubt, hang up and call your bank using its official number.
          Risk scores are a basic keyword heuristic and cannot confirm fraud.
        </p>
      </article>
    </section>
  );
}

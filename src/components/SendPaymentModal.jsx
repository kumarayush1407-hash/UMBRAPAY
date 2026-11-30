import { useMemo, useState } from "react";
import { AlertTriangle, ArrowRight, ShieldCheck, X } from "lucide-react";

const currency = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
});

export default function SendPaymentModal({
  averageAmount,
  voiceTranscript,
  voiceAnalysis,
  onClose,
  onSubmit,
}) {
  const [recipient, setRecipient] = useState("");
  const [amount, setAmount] = useState("");
  const [applyVoiceCheck, setApplyVoiceCheck] = useState(
    Boolean(voiceAnalysis?.matched_terms?.length),
  );
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const riskPreview = useMemo(() => {
    const value = Number(amount);
    if (!value) return null;
    const highAmount = averageAmount > 0 && value > averageAmount * 10;
    const elevatedAmount = averageAmount > 0 && value > averageAmount * 5;
    const amountRisk = highAmount ? 82 : elevatedAmount ? 53 : 8;
    const voiceRisk =
      applyVoiceCheck && voiceAnalysis ? voiceAnalysis.risk : 0;
    return {
      highAmount,
      risk: Math.max(amountRisk, voiceRisk),
    };
  }, [amount, applyVoiceCheck, averageAmount, voiceAnalysis]);

  async function submit(event) {
    event.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      await onSubmit({
        recipient,
        amount: Number(amount),
        voice_transcript: applyVoiceCheck ? voiceTranscript : null,
      });
    } catch (submitError) {
      setError(submitError.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="modal-backdrop"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <form
        className="payment-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="payment-title"
        onSubmit={submit}
      >
        <div className="modal-header">
          <div>
            <h2 id="payment-title">Send a payment</h2>
            <p>We’ll check it before it goes through.</p>
          </div>
          <button
            type="button"
            className="icon-button close-button"
            onClick={onClose}
            aria-label="Close"
          >
            <X size={17} />
          </button>
        </div>

        <label className="form-field">
          <span>Recipient name</span>
          <input
            autoFocus
            value={recipient}
            onChange={(event) => setRecipient(event.target.value)}
            placeholder="Who are you paying?"
            maxLength={45}
            required
          />
        </label>
        <label className="form-field">
          <span>Amount (INR)</span>
          <input
            type="number"
            min="1"
            max="10000000000"
            step="1"
            value={amount}
            onChange={(event) => setAmount(event.target.value)}
            placeholder="0"
            required
          />
        </label>

        {voiceAnalysis?.matched_terms?.length > 0 && (
          <label className="voice-apply-option">
            <input
              type="checkbox"
              checked={applyVoiceCheck}
              onChange={(event) => setApplyVoiceCheck(event.target.checked)}
            />
            <span>
              Apply recent voice check ({voiceAnalysis.risk}% risk) to this
              payment
            </span>
          </label>
        )}

        {riskPreview && (
          <div
            className={`risk-preview ${riskPreview.risk >= 60 ? "warning" : ""}`}
            role="status"
          >
            {riskPreview.risk >= 60 ? (
              <AlertTriangle size={17} />
            ) : (
              <ShieldCheck size={17} />
            )}
            <span>
              {riskPreview.highAmount
                ? `Over 10× your ${currency.format(averageAmount)} average. This payment will be held for bank review.`
                : `Estimated risk ${riskPreview.risk}%. Your average payment is ${currency.format(averageAmount)}.`}
            </span>
          </div>
        )}

        {error && <p className="form-error" role="alert">{error}</p>}
        <button className="primary-button modal-submit" disabled={submitting}>
          {submitting ? "Checking…" : "Continue safely"}
          {!submitting && <ArrowRight size={15} />}
        </button>
        <p className="demo-caption">
          Demo only — this does not transfer real money.
        </p>
      </form>
    </div>
  );
}

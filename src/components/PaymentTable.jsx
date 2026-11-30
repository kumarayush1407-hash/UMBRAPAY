import { CircleCheck, CircleX, Clock3 } from "lucide-react";

const currency = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
});

function initials(name) {
  return name
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0] || "")
    .join("")
    .toUpperCase();
}

function formatDate(value) {
  return new Date(value).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
  });
}

function StatusBadge({ status }) {
  const labels = {
    approved: "Approved",
    pending: "Needs review",
    rejected: "Declined",
  };
  const Icon =
    status === "pending"
      ? Clock3
      : status === "rejected"
        ? CircleX
        : CircleCheck;

  return (
    <span className={`status-badge ${status}`}>
      <Icon size={12} />
      {labels[status]}
    </span>
  );
}

export default function PaymentTable({
  items,
  reviewMode = false,
  onDecision,
  emptyMessage = "Your payments will show up here.",
}) {
  return (
    <div className="table-scroll">
      <table className="payments-table">
        <thead>
          <tr>
            <th>Recipient</th>
            <th>{reviewMode ? "Submitted" : "Date"}</th>
            <th>Amount</th>
            {reviewMode && <th>Why flagged</th>}
            <th>Risk</th>
            {reviewMode ? <th>Decision</th> : <th>Status</th>}
          </tr>
        </thead>
        <tbody>
          {items.length === 0 ? (
            <tr>
              <td className="empty-cell" colSpan={reviewMode ? 6 : 5}>
                {emptyMessage}
              </td>
            </tr>
          ) : (
            items.map((item) => (
              <tr key={item.id}>
                <td>
                  <div className="recipient-cell">
                    <span className="avatar">{initials(item.recipient)}</span>
                    <span className="recipient-copy">
                      <strong>{item.recipient}</strong>
                      <small>
                        {reviewMode ? `For ${item.payer_name} · ` : ""}
                        {item.source}
                      </small>
                    </span>
                  </div>
                </td>
                <td>{formatDate(item.created_at)}</td>
                <td className="amount-cell">{currency.format(item.amount)}</td>
                {reviewMode && <td>{item.reason}</td>}
                <td>
                  <span
                    className={`risk-value ${item.risk >= 60 ? "high" : ""}`}
                  >
                    {item.risk >= 60 && "High · "}
                    {item.risk}%
                  </span>
                </td>
                {reviewMode ? (
                  <td>
                    <div className="decision-actions">
                      <button
                        className="mini-button approve"
                        onClick={() => onDecision(item.id, "approved")}
                      >
                        Approve
                      </button>
                      <button
                        className="mini-button reject"
                        onClick={() => onDecision(item.id, "rejected")}
                      >
                        Disprove
                      </button>
                    </div>
                  </td>
                ) : (
                  <td>
                    <StatusBadge status={item.status} />
                  </td>
                )}
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}

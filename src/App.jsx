import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Activity,
  ArrowDownLeft,
  ArrowRight,
  AudioLines,
  Bell,
  Check,
  ChevronRight,
  CircleAlert,
  Clock3,
  CreditCard,
  House,
  Plus,
  Search,
  Shield,
  ShieldCheck,
  Umbrella,
} from "lucide-react";
import PaymentTable from "./components/PaymentTable.jsx";
import SendPaymentModal from "./components/SendPaymentModal.jsx";
import SpendingChart from "./components/SpendingChart.jsx";
import VoiceShield from "./components/VoiceShield.jsx";
import { api } from "./lib/api.js";

const currency = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
});
const CURRENT_USER = "Alex Morgan";

const pages = [
  { id: "overview", label: "Overview", icon: House, shortLabel: "Home" },
  { id: "payments", label: "Payments", icon: CreditCard, shortLabel: "Payments" },
  { id: "review", label: "Bank review", icon: Clock3, shortLabel: "Review" },
  { id: "voice", label: "Voice shield", icon: AudioLines, shortLabel: "Voice" },
];

function Avatar({ initials = "AM", className = "" }) {
  return <span className={`avatar ${className}`}>{initials}</span>;
}

function Navigation({ activePage, onNavigate, pendingCount, mobile = false }) {
  return (
    <nav
      className={mobile ? "mobile-navigation" : "sidebar-navigation"}
      aria-label={mobile ? "Mobile navigation" : "Main navigation"}
    >
      {pages.map(({ id, label, icon: Icon, shortLabel }) => (
        <button
          className={`nav-item ${activePage === id ? "active" : ""}`}
          key={id}
          onClick={() => onNavigate(id)}
          aria-current={activePage === id ? "page" : undefined}
        >
          <span className="nav-icon-wrap">
            <Icon size={18} strokeWidth={1.8} />
            {id === "review" && pendingCount > 0 && (
              <span className="nav-count">{pendingCount}</span>
            )}
          </span>
          <span>{mobile ? shortLabel : label}</span>
        </button>
      ))}
    </nav>
  );
}

function PageHeading({ title, description, action }) {
  return (
    <div className="page-heading">
      <div>
        <h1>{title}</h1>
        <p>{description}</p>
      </div>
      {action}
    </div>
  );
}

function StatCard({ label, value, note, icon: Icon, variant = "" }) {
  return (
    <article className="stat-card">
      <div className="stat-top">
        <span>{label}</span>
        <span className={`stat-icon ${variant}`}>
          <Icon size={16} />
        </span>
      </div>
      <strong className="stat-value">{value}</strong>
      <span className="stat-foot">{note}</span>
    </article>
  );
}

function App() {
  const [activePage, setActivePage] = useState("overview");
  const [dashboard, setDashboard] = useState(null);
  const [transactions, setTransactions] = useState([]);
  const [pendingTransactions, setPendingTransactions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");
  const [notice, setNotice] = useState("");
  const [voiceTranscript, setVoiceTranscript] = useState("");
  const [voiceAnalysis, setVoiceAnalysis] = useState(null);

  const refresh = useCallback(async (showLoader = false) => {
    if (showLoader) setLoading(true);
    try {
      const currentUser = encodeURIComponent(CURRENT_USER);
      const [dashboardData, transactionData, reviewQueue] = await Promise.all([
        api(`/dashboard?user=${currentUser}`),
        api(`/transactions?user=${currentUser}`),
        api("/transactions?status=pending"),
      ]);
      setDashboard(dashboardData);
      setTransactions(transactionData);
      setPendingTransactions(reviewQueue);
      setError("");
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh(true);
  }, [refresh]);

  useEffect(() => {
    if (!notice) return undefined;
    const timer = window.setTimeout(() => setNotice(""), 3200);
    return () => window.clearTimeout(timer);
  }, [notice]);

  useEffect(() => {
    if (!showPaymentModal) return undefined;
    function closeOnEscape(event) {
      if (event.key === "Escape") setShowPaymentModal(false);
    }
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [showPaymentModal]);

  const visibleTransactions = useMemo(
    () =>
      transactions.filter((item) => {
        const matchesName = item.recipient
          .toLowerCase()
          .includes(search.trim().toLowerCase());
        return matchesName && (filter === "all" || item.status === filter);
      }),
    [filter, search, transactions],
  );

  function navigate(page) {
    setActivePage(page);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function createPayment(payment) {
    const result = await api("/transactions", {
      method: "POST",
      body: JSON.stringify({ ...payment, payer_name: CURRENT_USER }),
    });
    setShowPaymentModal(false);
    setNotice(
      result.status === "pending"
        ? "Payment held for bank review."
        : "Payment recorded in your history.",
    );
    await refresh();
  }

  async function reviewPayment(id, decision) {
    try {
      await api(`/transactions/${encodeURIComponent(id)}/decision`, {
        method: "PATCH",
        body: JSON.stringify({ decision }),
      });
      setNotice(
        decision === "approved"
          ? "Payment approved in this demo."
          : "Payment marked as declined.",
      );
      await refresh();
    } catch (requestError) {
      setNotice(`Could not update payment: ${requestError.message}`);
    }
  }

  const sendPaymentButton = (
    <button
      className="primary-button"
      onClick={() => setShowPaymentModal(true)}
    >
      <Plus size={16} />
      Send a payment
    </button>
  );

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <a className="brand" href="#" onClick={(event) => {
          event.preventDefault();
          navigate("overview");
        }}>
          <span className="brand-mark"><Umbrella size={22} strokeWidth={2} /></span>
          <span className="brand-copy">
            <strong>UMBRAPAY</strong>
            <small>YOUR PAYMENT SAFETY NET</small>
          </span>
        </a>
        <div className="nav-section-label">Workspace</div>
        <Navigation
          activePage={activePage}
          onNavigate={navigate}
          pendingCount={pendingTransactions.length}
        />
        <div className="sidebar-spacer" />
        <div className="safety-note">
          <ShieldCheck size={19} />
          <strong>A safer way to pay</strong>
          <p>Unusual amounts and scam signals get a second look.</p>
          <small>Demo only — no real payments are sent.</small>
        </div>
        <div className="sidebar-profile">
          <Avatar />
          <span><strong>Alex Morgan</strong><small>Personal account</small></span>
        </div>
      </aside>

      <main className="main-content">
        <header className="topbar">
          <div className="breadcrumbs">
            Workspace <ChevronRight size={13} />
            {pages.find((page) => page.id === activePage)?.label}
          </div>
          <div className="topbar-actions">
            <button className="icon-button notification-button" aria-label="Notifications">
              <Bell size={17} />
              <span />
            </button>
            <div className="user-chip">
              <Avatar />
              <span><strong>Alex Morgan</strong><small>Personal account</small></span>
            </div>
          </div>
        </header>

        {error && (
          <div className="error-banner" role="alert">
            <CircleAlert size={18} />
            <span>
              Couldn’t load the UMBRAPAY API: {error}. Start the backend with{" "}
              <code>npm run dev:backend</code>.
            </span>
            <button onClick={() => refresh(true)}>Retry</button>
          </div>
        )}

        {loading && !dashboard ? (
          <div className="loading-state" role="status">
            <span className="loading-spinner" />
            Connecting to your local UMBRAPAY API…
          </div>
        ) : (
          <>
            {activePage === "overview" && (
              <section className="page-view">
                <PageHeading
                  title={<>Good afternoon, Alex <span className="title-sparkle">✦</span></>}
                  description="A little more peace of mind, with every payment."
                  action={sendPaymentButton}
                />
                <section className="hero-card">
                  <div className="hero-copy">
                    <span className="eyebrow">YOUR MONEY, WITH A SAFETY NET</span>
                    <h2>Pay confidently.<br />We’ve got your back.</h2>
                    <p>
                      UMBRAPAY watches for unusual payments and scam signals, so
                      you can pause and check before you send.
                    </p>
                    <button className="hero-button" onClick={() => navigate("voice")}>
                      <Shield size={15} /> Check a suspicious call
                    </button>
                  </div>
                  <div className="hero-shield" aria-hidden="true">
                    <Umbrella size={63} strokeWidth={1.15} />
                  </div>
                  <span className="hero-orbit orbit-one" />
                  <span className="hero-orbit orbit-two" />
                </section>

                <section className="stats-grid" aria-label="Account summary">
                  <StatCard
                    label="Payments this month"
                    value={currency.format(dashboard?.month_total ?? 0)}
                    note={`${dashboard?.month_count ?? 0} payments made`}
                    icon={ArrowDownLeft}
                  />
                  <StatCard
                    label="Average payment"
                    value={currency.format(dashboard?.average_amount ?? 0)}
                    note="Based on your payment history"
                    icon={Activity}
                  />
                  <StatCard
                    label="Needs your attention"
                    value={pendingTransactions.length}
                    note="Payments waiting for bank review"
                    icon={Clock3}
                    variant="warm"
                  />
                </section>

                <section className="content-grid">
                  <article className="panel activity-panel">
                    <div className="panel-heading">
                      <div><h3>Payment activity</h3><p>Your recent spending at a glance</p></div>
                      <span className="chart-legend"><i /> This month</span>
                    </div>
                    <SpendingChart data={dashboard?.monthly_activity ?? []} />
                  </article>

                  <article className="panel review-panel">
                    <div className="panel-heading">
                      <div><h3>Bank review</h3><p>Extra eyes on flagged payments</p></div>
                      <button className="text-link" onClick={() => navigate("review")}>View all <ArrowRight size={13} /></button>
                    </div>
                    <div className="review-summary">
                      <span className="review-count">{pendingTransactions.length}</span>
                      <span><strong>Payments to review</strong><small>Bank approval required to proceed</small></span>
                    </div>
                    <div className="review-queue">
                      {pendingTransactions.slice(0, 3).map((item) => (
                        <div className="queue-row" key={item.id}>
                          <Avatar initials={item.recipient.split(/\s+/).slice(0, 2).map((part) => part[0] || "").join("").toUpperCase()} />
                          <span className="queue-person">
                            <strong>{item.recipient}</strong>
                            <small>{item.risk}% risk · {item.reason}</small>
                          </span>
                          <strong className="queue-amount">{currency.format(item.amount)}</strong>
                        </div>
                      ))}
                      {pendingTransactions.length === 0 && (
                        <div className="empty-queue"><Check size={15} /> No payments need review.</div>
                      )}
                    </div>
                  </article>
                </section>

                <article className="panel table-panel">
                  <div className="panel-heading">
                    <div><h3>Recent payments</h3><p>Your latest payment activity</p></div>
                    <button className="text-link" onClick={() => navigate("payments")}>See all <ArrowRight size={13} /></button>
                  </div>
                  <PaymentTable
                    items={transactions.slice(0, 5)}
                    emptyMessage="Your payments will show up here."
                  />
                </article>
              </section>
            )}

            {activePage === "payments" && (
              <section className="page-view">
                <PageHeading
                  title="Payments"
                  description="A clear view of where your money is going."
                  action={sendPaymentButton}
                />
                <div className="table-toolbar">
                  <label className="search-field">
                    <Search size={16} />
                    <input
                      value={search}
                      onChange={(event) => setSearch(event.target.value)}
                      placeholder="Search a recipient…"
                      aria-label="Search payments"
                    />
                  </label>
                  <select
                    className="filter-select"
                    value={filter}
                    onChange={(event) => setFilter(event.target.value)}
                    aria-label="Filter payments by status"
                  >
                    <option value="all">All payments</option>
                    <option value="pending">Needs review</option>
                    <option value="approved">Approved</option>
                    <option value="rejected">Declined</option>
                  </select>
                </div>
                <article className="panel table-panel no-top-gap">
                  <PaymentTable
                    items={visibleTransactions}
                    emptyMessage="No matching payments."
                  />
                </article>
              </section>
            )}

            {activePage === "review" && (
              <section className="page-view">
                <PageHeading
                  title="Bank review"
                  description="Review flagged payments from all demo account holders."
                />
                <article className="panel review-banner">
                  <div className="review-count">{pendingTransactions.length}</div>
                  <span>
                    <strong>Pending decisions</strong>
                    <small>Approving releases this payment in the demo; disproving marks it declined.</small>
                  </span>
                </article>
                <article className="panel table-panel no-top-gap">
                  <PaymentTable
                    items={pendingTransactions}
                    reviewMode
                    onDecision={reviewPayment}
                    emptyMessage="You’re all caught up. No payments are waiting for review."
                  />
                </article>
              </section>
            )}

            {activePage === "voice" && (
              <section className="page-view">
                <PageHeading
                  title="Voice shield"
                  description="A second opinion when a call asks you to move money."
                />
                <VoiceShield
                  transcript={voiceTranscript}
                  onTranscriptChange={setVoiceTranscript}
                  analysis={voiceAnalysis}
                  onAnalysisChange={setVoiceAnalysis}
                />
              </section>
            )}
          </>
        )}
      </main>

      <Navigation
        mobile
        activePage={activePage}
        onNavigate={navigate}
        pendingCount={pendingTransactions.length}
      />

      {showPaymentModal && (
        <SendPaymentModal
          averageAmount={dashboard?.average_amount ?? 0}
          voiceTranscript={voiceTranscript}
          voiceAnalysis={voiceAnalysis}
          onClose={() => setShowPaymentModal(false)}
          onSubmit={createPayment}
        />
      )}
      {notice && <div className="toast" role="status">{notice}</div>}
    </div>
  );
}

export default App;

import {
  AlertTriangle,
  CheckCircle2,
  ClipboardCheck,
  Eye,
  FileWarning,
  Lock,
  RefreshCcw,
  ShieldCheck,
  Sparkles,
  Unlock,
  Wand2
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { createFillPlan } from "../core/plan";
import { sampleProfile } from "../shared/sampleProfile";
import type { CandidateProfile, FillPlan, FillResult, PageScan, PlanItem, VerificationReport } from "../shared/types";
import { hasVault, loadProfileFromVault, saveProfileToVault } from "../vault/chromeStorageVault";
import { fillActiveTab, getActiveTab, scanActiveTab, verifyActiveTab } from "./chromeApi";

type StatusTone = "idle" | "ok" | "warn" | "error";

export function App() {
  const [profile, setProfile] = useState<CandidateProfile>(sampleProfile);
  const [vaultState, setVaultState] = useState<"unknown" | "sample" | "locked" | "unlocked">("unknown");
  const [passphrase, setPassphrase] = useState("");
  const [status, setStatus] = useState<{ tone: StatusTone; text: string }>({ tone: "idle", text: "Ready to scan the active application." });
  const [activeTab, setActiveTab] = useState<string>("");
  const [scan, setScan] = useState<PageScan | null>(null);
  const [plan, setPlan] = useState<FillPlan | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [fillResults, setFillResults] = useState<FillResult[]>([]);
  const [verification, setVerification] = useState<VerificationReport | null>(null);

  const selectedItems = useMemo(() => plan?.items.filter((item) => selected.has(item.fieldId)) ?? [], [plan, selected]);

  useEffect(() => {
    refreshVaultState();
  }, []);

  async function refreshVaultState() {
    const exists = await hasVault().catch(() => false);
    setVaultState(exists ? "locked" : "sample");
  }

  async function unlockVault() {
    try {
      setStatus({ tone: "idle", text: "Unlocking local vault..." });
      const loaded = await loadProfileFromVault(passphrase);
      setProfile(loaded);
      setVaultState("unlocked");
      setStatus({ tone: "ok", text: "Encrypted profile vault unlocked locally." });
    } catch (error) {
      setStatus({ tone: "error", text: errorMessage(error) });
    }
  }

  async function saveVault() {
    try {
      if (passphrase.length < 10) throw new Error("Use a passphrase of at least 10 characters.");
      setStatus({ tone: "idle", text: "Encrypting profile vault locally..." });
      await saveProfileToVault(profile, passphrase);
      setVaultState("unlocked");
      setStatus({ tone: "ok", text: "Profile saved to encrypted local vault." });
    } catch (error) {
      setStatus({ tone: "error", text: errorMessage(error) });
    }
  }

  async function scanCurrentPage() {
    try {
      if (vaultState === "unknown") await refreshVaultState();
      setStatus({ tone: "idle", text: "Scanning the active application page..." });
      const tab = await getActiveTab();
      setActiveTab(tab.title || tab.url);
      const nextScan = await scanActiveTab();
      const nextPlan = createFillPlan(nextScan.fields, profile, nextScan.platform);
      setScan(nextScan);
      setPlan(nextPlan);
      setSelected(new Set(nextPlan.items.filter((item) => item.action === "fill").map((item) => item.fieldId)));
      setFillResults([]);
      setVerification(null);
      setStatus({ tone: "ok", text: `Detected ${nextPlan.summary.total} fields on ${nextScan.platform}.` });
    } catch (error) {
      setStatus({ tone: "error", text: errorMessage(error) });
    }
  }

  async function fillSelected() {
    if (!plan) return;
    try {
      setStatus({ tone: "idle", text: `Filling ${selectedItems.length} selected fields...` });
      const results = await fillActiveTab(selectedItems);
      setFillResults(results);
      const report = await verifyActiveTab(selectedItems);
      setVerification(report);
      setStatus({
        tone: report.status === "pass" ? "ok" : report.status === "review" ? "warn" : "error",
        text: report.status === "pass" ? "Fill verified with no blocking issues." : `${report.issueCount} verification issue(s) need review.`
      });
    } catch (error) {
      setStatus({ tone: "error", text: errorMessage(error) });
    }
  }

  async function verifyOnly() {
    if (!plan) return;
    try {
      setStatus({ tone: "idle", text: "Running verification pass..." });
      const report = await verifyActiveTab(selectedItems.length ? selectedItems : plan.items);
      setVerification(report);
      setStatus({
        tone: report.status === "pass" ? "ok" : report.status === "review" ? "warn" : "error",
        text: report.status === "pass" ? "Verification passed." : `${report.issueCount} issue(s) found.`
      });
    } catch (error) {
      setStatus({ tone: "error", text: errorMessage(error) });
    }
  }

  function toggleItem(item: PlanItem) {
    if (item.action === "skip" || item.action === "unsupported" || !item.value) return;
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(item.fieldId)) next.delete(item.fieldId);
      else next.add(item.fieldId);
      return next;
    });
  }

  return (
    <main className="shell">
      <header className="topbar">
        <div>
          <div className="brand">BetterThanSimply</div>
          <div className="subtitle">Verified job application autofill</div>
        </div>
        <span className="guardrail"><ShieldCheck size={15} /> No auto-submit</span>
      </header>

      <section className={`status ${status.tone}`}>
        {status.tone === "error" ? <AlertTriangle size={16} /> : status.tone === "ok" ? <CheckCircle2 size={16} /> : <Sparkles size={16} />}
        <span>{status.text}</span>
      </section>

      <section className="profileStrip">
        <div className="profileSummary">
          <strong>{profile.identity.firstName} {profile.identity.lastName}</strong>
          <span>{profile.contact.email}</span>
        </div>
        <div className="vaultActions">
          <input
            aria-label="Vault passphrase"
            type="password"
            placeholder="Vault passphrase"
            value={passphrase}
            onChange={(event) => setPassphrase(event.target.value)}
          />
          <button className="iconButton" title="Unlock vault" onClick={unlockVault}>
            <Unlock size={16} />
          </button>
          <button className="iconButton" title="Save encrypted vault" onClick={saveVault}>
            <Lock size={16} />
          </button>
        </div>
      </section>

      <section className="toolbar">
        <button className="primary" onClick={scanCurrentPage}>
          <RefreshCcw size={16} /> Scan
        </button>
        <button onClick={fillSelected} disabled={!selectedItems.length}>
          <Wand2 size={16} /> Fill selected
        </button>
        <button onClick={verifyOnly} disabled={!plan}>
          <ClipboardCheck size={16} /> Verify
        </button>
      </section>

      {plan ? (
        <>
          <section className="metrics" aria-label="Plan summary">
            <Metric label="Fields" value={plan.summary.total} />
            <Metric label="Safe" value={plan.summary.fillable} />
            <Metric label="Review" value={plan.summary.review} />
            <Metric label="Blocked" value={plan.summary.unsupported + plan.summary.skipped} />
          </section>

          <section className="pageContext">
            <div>
              <strong>{scan?.platform}</strong>
              <span>{activeTab || scan?.title}</span>
              {scan?.policy && <span>Policy: autofill {String(scan.policy.autoFillAllowed)}, auto-submit {scan.policy.autoSubmitAllowed ? "allowed" : "off"}</span>}
            </div>
          </section>

          <section className="fieldList" aria-label="Detected fields">
            {plan.items.map((item) => (
              <FieldRow key={item.fieldId} item={item} selected={selected.has(item.fieldId)} onToggle={() => toggleItem(item)} />
            ))}
          </section>
        </>
      ) : (
        <section className="emptyState">
          <Eye size={28} />
          <strong>Scan a job application page</strong>
          <span>Fields are classified locally. Sensitive answers require explicit selection before fill.</span>
        </section>
      )}

      {fillResults.length > 0 && (
        <section className="resultPanel">
          <strong>Fill Results</strong>
          {fillResults.slice(0, 8).map((result) => (
            <div className="resultLine" key={result.fieldId}>
              {result.ok ? <CheckCircle2 size={14} /> : <FileWarning size={14} />}
              <span>{result.message}</span>
            </div>
          ))}
        </section>
      )}

      {verification && (
        <section className={`verification ${verification.status}`}>
          <strong>Verification: {verification.status}</strong>
          {verification.issues.length === 0 ? (
            <span>No blocking validation issues detected.</span>
          ) : (
            verification.issues.slice(0, 8).map((issue, index) => <span key={`${issue.fieldId ?? "global"}-${index}`}>{issue.message}</span>)
          )}
        </section>
      )}
    </main>
  );
}

function Metric({ label, value }: { label: string; value: number }) {
  return (
    <div className="metric">
      <strong>{value}</strong>
      <span>{label}</span>
    </div>
  );
}

function FieldRow({ item, selected, onToggle }: { item: PlanItem; selected: boolean; onToggle: () => void }) {
  const disabled = item.action === "skip" || item.action === "unsupported" || !item.value;
  return (
    <button className={`fieldRow ${item.confidence} ${selected ? "selected" : ""}`} onClick={onToggle} disabled={disabled}>
      <span className="check">{selected ? <CheckCircle2 size={16} /> : item.sensitive ? <AlertTriangle size={16} /> : null}</span>
      <span className="fieldMain">
        <strong>{item.label || item.intent}</strong>
        <span>{item.value || item.reason}</span>
      </span>
      <span className={`badge ${item.action}`}>{item.confidence}</span>
    </button>
  );
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "Unexpected error.";
}

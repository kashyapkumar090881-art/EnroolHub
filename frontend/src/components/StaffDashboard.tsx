import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react';
import {
  ArrowLeft,
  ArrowUpRight,
  BadgeCheck,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronRight,
  CircleAlert,
  ClipboardCheck,
  FileCheck2,
  FileText,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  Plus,
  Search,
  ShieldCheck,
  Users,
  X
} from 'lucide-react';
import { api } from '../lib/api';
import type {
  AnalyticsSummary,
  ApplicationStatus,
  Program,
  ReviewApplication,
  User
} from '../lib/types';
import { documentDefinitions } from '../lib/types';
import ThemeToggle, { type Theme } from './ThemeToggle';

type DashboardTab = 'queue' | 'programs';
type ViewMode = 'queue' | 'review';
type Notice = { kind: 'success' | 'error'; message: string } | null;
type ProgramForm = {
  name: string;
  department: string;
  total_seats: string;
  min_percentage: string;
};

const statuses: ApplicationStatus[] = [
  'submitted',
  'under_review',
  'action_required',
  'approved',
  'waitlisted',
  'rejected'
];

const statusLabels: Record<ApplicationStatus, string> = {
  draft: 'Draft',
  submitted: 'Submitted',
  under_review: 'Under review',
  action_required: 'Action required',
  approved: 'Approved',
  rejected: 'Rejected',
  waitlisted: 'Waitlisted'
};

const blankProgram: ProgramForm = {
  name: '',
  department: '',
  total_seats: '30',
  min_percentage: '60'
};

interface StaffDashboardProps {
  user: User;
  theme: Theme;
  onToggleTheme: () => void;
  onSignOut: () => void;
}

export default function StaffDashboard({ user, theme, onToggleTheme, onSignOut }: StaffDashboardProps) {
  const isAdmin = user.role === 'admin';
  const [tab, setTab] = useState<DashboardTab>('queue');
  const [view, setView] = useState<ViewMode>('queue');
  const [applications, setApplications] = useState<ReviewApplication[]>([]);
  const [allApplications, setAllApplications] = useState<ReviewApplication[]>([]);
  const [programs, setPrograms] = useState<Program[]>([]);
  const [summary, setSummary] = useState<AnalyticsSummary | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState('');
  const [programFilter, setProgramFilter] = useState('');
  const [search, setSearch] = useState('');
  const [dashboardLoading, setDashboardLoading] = useState(true);
  const [queueLoading, setQueueLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<Notice>(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const [reviewerNotes, setReviewerNotes] = useState('');
  const [rejectReasons, setRejectReasons] = useState<Record<string, string>>({});
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [selectedDocumentId, setSelectedDocumentId] = useState('');
  const [previewContentType, setPreviewContentType] = useState('');
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [programFormOpen, setProgramFormOpen] = useState(false);
  const [editingProgramId, setEditingProgramId] = useState<string | null>(null);
  const [programForm, setProgramForm] = useState<ProgramForm>(blankProgram);
  const [savingProgram, setSavingProgram] = useState(false);

  const selectedApplication =
    allApplications.find((application) => String(application.id) === selectedId) ??
    applications.find((application) => String(application.id) === selectedId) ??
    null;
  const selectedDocument = selectedApplication?.documents?.find(
    (document) => String(document.id) === selectedDocumentId
  ) ?? null;

  const filteredApplications = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return applications;
    return applications.filter((application) =>
      [
        application.student_name,
        application.student_email,
        String(application.student_id ?? ''),
        String(application.id)
      ].some((value) => value.toLowerCase().includes(term))
    );
  }, [applications, search]);

  useEffect(() => {
    let active = true;
    setDashboardLoading(true);
    Promise.all([api.analyticsSummary(), api.programs(), api.reviewApplications()])
      .then(([analytics, programResult, allResult]) => {
        if (!active) return;
        setSummary(analytics);
        setPrograms(programResult.programs);
        setAllApplications(allResult.applications);
        setError(null);
      })
      .catch((loadError: unknown) => {
        if (active) setError(loadError instanceof Error ? loadError.message : 'Could not load the admissions workspace.');
      })
      .finally(() => {
        if (active) setDashboardLoading(false);
      });
    return () => { active = false; };
  }, [refreshKey]);

  useEffect(() => {
    let active = true;
    setQueueLoading(true);
    api.reviewApplications({
      status: statusFilter || undefined,
      program_id: programFilter || undefined
    })
      .then(({ applications: result }) => {
        if (active) {
          setApplications(result);
          setError(null);
        }
      })
      .catch((loadError: unknown) => {
        if (active) setError(loadError instanceof Error ? loadError.message : 'Could not load the application queue.');
      })
      .finally(() => {
        if (active) setQueueLoading(false);
      });
    return () => { active = false; };
  }, [statusFilter, programFilter, refreshKey]);

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(null), 4200);
    return () => window.clearTimeout(timer);
  }, [notice]);

  useEffect(() => {
    let active = true;
    let objectUrl: string | null = null;
    setPreviewUrl(null);
    setPreviewError(null);
    setPreviewContentType('');
    if (!selectedDocument) {
      setPreviewLoading(false);
      return;
    }

    setPreviewLoading(true);
    api.documentFile(selectedDocument.id)
      .then((blob) => {
        if (!active) return;
        objectUrl = URL.createObjectURL(blob);
        setPreviewUrl(objectUrl);
        setPreviewContentType(blob.type);
      })
      .catch((loadError: unknown) => {
        if (active) setPreviewError(loadError instanceof Error ? loadError.message : 'Could not load this document.');
      })
      .finally(() => {
        if (active) setPreviewLoading(false);
      });
    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [selectedDocument?.id]);

  const pendingDocuments = allApplications.reduce(
    (total, application) =>
      total + (application.documents ?? []).filter((document) => document.verification_status === 'pending').length,
    0
  );
  const remainingSeats = (summary?.seat_occupancy ?? []).reduce(
    (total, program) => total + Number(program.available_seats),
    0
  );

  function showNotice(kind: 'success' | 'error', message: string) {
    setNotice({ kind, message });
  }

  function openApplication(application: ReviewApplication) {
    setSelectedId(String(application.id));
    setReviewerNotes(application.reviewer_notes ?? '');
    setView('review');
    const firstDocument = application.documents?.[0];
    setSelectedDocumentId(firstDocument ? String(firstDocument.id) : '');
  }

  async function reviewDocument(
    documentId: string | number,
    status: 'verified' | 'rejected'
  ) {
    const actionId = `document-${documentId}`;
    const remarks = rejectReasons[String(documentId)]?.trim();
    if (status === 'rejected' && !remarks) {
      showNotice('error', 'Add a reason before rejecting a document.');
      return;
    }

    setBusyAction(actionId);
    try {
      await api.verifyDocument(documentId, status, status === 'rejected' ? remarks : undefined);
      setRefreshKey((key) => key + 1);
      if (status === 'rejected') {
        setReviewerNotes(remarks ?? '');
      }
      showNotice('success', status === 'verified' ? 'Document verified.' : 'Document rejected and student notified.');
    } catch (actionError) {
      showNotice('error', actionError instanceof Error ? actionError.message : 'Document review failed.');
    } finally {
      setBusyAction(null);
    }
  }

  async function finalizeApplication(
    application: ReviewApplication,
    decision: 'approved' | 'waitlisted' | 'rejected'
  ) {
    const verb = decision === 'approved' ? 'approve' : decision === 'rejected' ? 'reject' : 'waitlist';
    const confirmed = window.confirm(`Are you sure you want to ${verb} this application?`);
    if (!confirmed) return;

    setBusyAction(`decision-${decision}`);
    try {
      const { application: updated } = await api.finalizeApplication(application.id, decision, reviewerNotes.trim() || undefined);
      setRefreshKey((key) => key + 1);
      showNotice(
        'success',
        updated.status === 'waitlisted' && decision === 'approved'
          ? 'No seats remain; the application was waitlisted.'
          : `Application ${statusLabels[updated.status as ApplicationStatus].toLowerCase()}.`
      );
    } catch (actionError) {
      showNotice('error', actionError instanceof Error ? actionError.message : 'Could not save the admission decision.');
    } finally {
      setBusyAction(null);
    }
  }

  function startCreateProgram() {
    setEditingProgramId(null);
    setProgramForm(blankProgram);
    setProgramFormOpen(true);
  }

  function startEditProgram(program: Program) {
    setEditingProgramId(String(program.id));
    setProgramForm({
      name: program.name,
      department: program.department,
      total_seats: String(program.total_seats),
      min_percentage: String(program.min_percentage)
    });
    setProgramFormOpen(true);
  }

  async function saveProgram(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const totalSeats = Number(programForm.total_seats);
    const minimumPercentage = Number(programForm.min_percentage);
    if (
      !programForm.name.trim() ||
      !programForm.department.trim() ||
      !Number.isInteger(totalSeats) ||
      !Number.isFinite(minimumPercentage) ||
      totalSeats < 0 ||
      minimumPercentage < 0 ||
      minimumPercentage > 100
    ) {
      showNotice('error', 'Check the program fields. Seat capacity must be a whole number and eligibility must be 0–100%.');
      return;
    }

    setSavingProgram(true);
    const fields = {
      name: programForm.name.trim(),
      department: programForm.department.trim(),
      total_seats: totalSeats,
      min_percentage: minimumPercentage
    };
    try {
      if (editingProgramId) {
        await api.updateProgram(editingProgramId, fields);
        showNotice('success', 'Program details updated.');
      } else {
        await api.createProgram({ ...fields, available_seats: totalSeats });
        showNotice('success', 'Program added.');
      }
      setProgramFormOpen(false);
      setRefreshKey((key) => key + 1);
    } catch (saveError) {
      showNotice('error', saveError instanceof Error ? saveError.message : 'Could not save the program.');
    } finally {
      setSavingProgram(false);
    }
  }

  const finalized = selectedApplication
    ? ['approved', 'rejected', 'waitlisted'].includes(selectedApplication.status)
    : true;
  const verifiedCount = (selectedApplication?.documents ?? []).filter(
    (document) => document.verification_status === 'verified'
  ).length;
  const requiredDocsVerified = verifiedCount === documentDefinitions.length;
  const academicPercentage = selectedApplication?.academic_details_json.percentage;
  const minimumPercentage = programs.find(
    (program) => String(program.id) === String(selectedApplication?.program_id)
  )?.min_percentage;
  const hasPercentage =
    academicPercentage !== undefined &&
    academicPercentage !== null &&
    academicPercentage !== '';
  const eligibilityPass =
    hasPercentage &&
    minimumPercentage !== undefined &&
    Number(academicPercentage) >= Number(minimumPercentage);

  return (
    <main className="staff-shell">
      <aside className="staff-sidebar">
        <a className="brand brand-light" href="/" aria-label="EnrollHub home">
          <span className="brand-mark"><GraduationCap size={21} /></span>
          <span>EnrollHub<span className="brand-dot">.</span></span>
        </a>
        <div className="staff-season">
          <span className="staff-season-icon"><ShieldCheck size={16} /></span>
          <span><small>ADMISSIONS CYCLE</small><strong>Fall 2026 intake</strong></span>
        </div>
        <p className="staff-nav-label">WORKSPACE</p>
        <nav className="staff-nav" aria-label="Staff workspace">
          <button
            className={`staff-nav-item ${tab === 'queue' ? 'active' : ''}`}
            onClick={() => { setTab('queue'); setView('queue'); }}
            type="button"
          >
            <LayoutDashboard size={17} /> Application queue
          </button>
          {isAdmin && (
            <button
              className={`staff-nav-item ${tab === 'programs' ? 'active' : ''}`}
              onClick={() => { setTab('programs'); setView('queue'); }}
              type="button"
            >
              <BookOpen size={17} /> Program manager
            </button>
          )}
        </nav>
        <div className="staff-sidebar-bottom">
          <div className="staff-sidebar-note">
            <span><ClipboardCheck size={17} /></span>
            <strong>Review with care</strong>
            <small>Each application is a student’s next step.</small>
          </div>
          <div className="staff-account">
            <span className="staff-avatar">{user.name.slice(0, 1).toUpperCase()}</span>
            <span className="staff-account-text"><strong>{user.name}</strong><small>{isAdmin ? 'Administrator' : 'Admissions reviewer'}</small></span>
            <button className="staff-signout" onClick={onSignOut} type="button" aria-label="Sign out"><LogOut size={16} /></button>
          </div>
        </div>
      </aside>

      <section className="staff-main">
        <header className="staff-header">
          <div className="staff-breadcrumb"><span>Admissions</span><ChevronRight size={14} /><strong>{view === 'review' ? 'Application review' : tab === 'programs' ? 'Program manager' : 'Workspace'}</strong></div>
          <div className="staff-header-actions">
            <ThemeToggle theme={theme} onToggle={onToggleTheme} />
            <div className="staff-header-user">
              <span className="staff-live-dot" /> Fall 2026 admissions
              <span className="staff-header-avatar">{user.name.slice(0, 1).toUpperCase()}</span>
            </div>
          </div>
        </header>

        <div className="staff-content">
          <section className="staff-welcome">
            <div>
              <p className="eyebrow">ADMISSIONS WORKSPACE</p>
              <h1>{view === 'review' ? 'Application review' : `Good ${greeting()}, ${user.name.split(' ')[0]}.`}</h1>
              <p>{view === 'review'
                ? 'Review student details, verify documents and record an admission decision.'
                : tab === 'programs'
                  ? 'Manage your programs, eligibility criteria and seat capacity.'
                  : 'A clear view of every application moving through admissions.'}</p>
            </div>
            {view === 'review' ? (
              <button className="staff-button staff-button-outline" onClick={() => setView('queue')} type="button">
                <ArrowLeft size={15} /> Back to queue
              </button>
            ) : tab === 'programs' ? (
              <button className="staff-button staff-button-primary" onClick={startCreateProgram} type="button">
                <Plus size={16} /> Add program
              </button>
            ) : null}
          </section>

          {error && (
            <div className="staff-error" role="alert">
              <CircleAlert size={16} /><span>{error}</span>
              <button onClick={() => setRefreshKey((key) => key + 1)} type="button">Retry</button>
            </div>
          )}

          <section className="staff-metrics" aria-label="Admissions overview">
            <MetricCard icon={<Users size={17} />} label="Total applications" value={summary?.total_applications ?? '—'} tone="green" />
            <MetricCard icon={<FileCheck2 size={17} />} label="Pending verification" value={dashboardLoading ? '—' : pendingDocuments} note="documents to review" tone="blue" />
            <MetricCard icon={<CircleAlert size={17} />} label="Action required" value={summary?.counts_by_status.action_required ?? '—'} tone="amber" />
            <MetricCard icon={<BadgeCheck size={17} />} label="Approved" value={summary?.counts_by_status.approved ?? '—'} tone="mint" />
            <MetricCard icon={<GraduationCap size={18} />} label="Remaining seats" value={dashboardLoading ? '—' : remainingSeats} note="across all programs" tone="purple" />
          </section>

          {tab === 'programs' && isAdmin ? (
            <ProgramManager
              programs={programs}
              loading={dashboardLoading}
              onEdit={startEditProgram}
              formOpen={programFormOpen}
              editing={Boolean(editingProgramId)}
              form={programForm}
              setForm={setProgramForm}
              saving={savingProgram}
              onSubmit={saveProgram}
              onClose={() => setProgramFormOpen(false)}
            />
          ) : view === 'review' && selectedApplication ? (
            <ApplicationReview
              application={selectedApplication}
              eligibilityPass={eligibilityPass}
              hasPercentage={hasPercentage}
              minimumPercentage={minimumPercentage}
              previewUrl={previewUrl}
              previewContentType={previewContentType}
              previewError={previewError}
              previewLoading={previewLoading}
              selectedDocumentId={selectedDocumentId}
              reviewerNotes={reviewerNotes}
              onReviewerNotesChange={setReviewerNotes}
              rejectReasons={rejectReasons}
              onRejectReasonChange={(id, value) => setRejectReasons((current) => ({ ...current, [id]: value }))}
              busyAction={busyAction}
              finalized={finalized}
              requiredDocsVerified={requiredDocsVerified}
              onSelectDocument={(id) => setSelectedDocumentId(String(id))}
              onVerify={(documentId) => reviewDocument(documentId, 'verified')}
              onRejectDocument={(documentId) => reviewDocument(documentId, 'rejected')}
              onDecision={(decision) => finalizeApplication(selectedApplication, decision)}
            />
          ) : (
            <ApplicationQueue
              applications={filteredApplications}
              programs={programs}
              loading={queueLoading || dashboardLoading}
              statusFilter={statusFilter}
              programFilter={programFilter}
              search={search}
              onStatusChange={setStatusFilter}
              onProgramChange={setProgramFilter}
              onSearchChange={setSearch}
              onOpen={openApplication}
            />
          )}
        </div>
      </section>
      {notice && (
        <div className={`staff-toast ${notice.kind}`} role="status">
          {notice.kind === 'success' ? <CheckCircle2 size={17} /> : <CircleAlert size={17} />}
          <span>{notice.message}</span>
          <button onClick={() => setNotice(null)} type="button" aria-label="Dismiss notification"><X size={15} /></button>
        </div>
      )}
    </main>
  );
}

function greeting() {
  const hour = new Date().getHours();
  return hour < 12 ? 'morning' : hour < 18 ? 'afternoon' : 'evening';
}

function MetricCard({
  icon,
  label,
  value,
  note,
  tone
}: {
  icon: ReactNode;
  label: string;
  value: string | number;
  note?: string;
  tone: string;
}) {
  return (
    <article className={`staff-metric tone-${tone}`}>
      <div className="staff-metric-top"><span className="staff-metric-icon">{icon}</span><ArrowUpRight size={15} className="staff-metric-arrow" /></div>
      <p>{label}</p>
      <div className="staff-metric-value">{value}</div>
      {note && <small>{note}</small>}
    </article>
  );
}

function ApplicationQueue({
  applications,
  programs,
  loading,
  statusFilter,
  programFilter,
  search,
  onStatusChange,
  onProgramChange,
  onSearchChange,
  onOpen
}: {
  applications: ReviewApplication[];
  programs: Program[];
  loading: boolean;
  statusFilter: string;
  programFilter: string;
  search: string;
  onStatusChange: (value: string) => void;
  onProgramChange: (value: string) => void;
  onSearchChange: (value: string) => void;
  onOpen: (application: ReviewApplication) => void;
}) {
  return (
    <section className="staff-panel queue-panel">
      <div className="staff-panel-heading">
        <div><p className="eyebrow">REVIEW WORKLIST</p><h2>Application queue</h2><p>Open an application to review its details and documents.</p></div>
        <span className="staff-count-pill"><span /> {applications.length} applications</span>
      </div>
      <div className="queue-filters">
        <label className="queue-search">
          <Search size={16} />
          <input value={search} onChange={(event) => onSearchChange(event.target.value)} placeholder="Search name or student ID" aria-label="Search by student name or ID" />
        </label>
        <label className="queue-select"><span className="sr-only">Filter by program</span>
          <select value={programFilter} onChange={(event) => onProgramChange(event.target.value)}>
            <option value="">All programs</option>
            {programs.map((program) => <option key={program.id} value={program.id}>{program.name}</option>)}
          </select>
        </label>
        <label className="queue-select"><span className="sr-only">Filter by status</span>
          <select value={statusFilter} onChange={(event) => onStatusChange(event.target.value)}>
            <option value="">All statuses</option>
            {statuses.map((status) => <option key={status} value={status}>{statusLabels[status]}</option>)}
          </select>
        </label>
      </div>
      <div className="queue-table-wrap">
        <table className="queue-table">
          <thead><tr><th>APPLICANT</th><th>PROGRAM</th><th>DOCUMENTS</th><th>STATUS</th><th>SUBMITTED</th><th /></tr></thead>
          <tbody>
            {loading ? (
              <tr><td className="queue-empty" colSpan={6}><span className="small-spinner" /> Loading applications…</td></tr>
            ) : applications.length === 0 ? (
              <tr><td className="queue-empty" colSpan={6}><span className="queue-empty-icon"><Search size={19} /></span><strong>No applications found</strong><small>Try changing your filters or search term.</small></td></tr>
            ) : applications.map((application) => {
              const verified = (application.documents ?? []).filter((document) => document.verification_status === 'verified').length;
              return (
                <tr key={application.id} onClick={() => onOpen(application)} tabIndex={0} onKeyDown={(event) => {
                  if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); onOpen(application); }
                }}>
                  <td><div className="applicant-cell"><span className="applicant-avatar">{application.student_name.slice(0, 1).toUpperCase()}</span><span><strong>{application.student_name}</strong><small>#{application.student_id ?? application.id} · {application.student_email}</small></span></div></td>
                  <td><strong className="queue-program">{application.program_name}</strong><small className="queue-department">{application.department}</small></td>
                  <td><span className={`doc-progress ${verified === documentDefinitions.length ? 'complete' : ''}`}><FileCheck2 size={14} /> {verified}/{documentDefinitions.length} verified</span></td>
                  <td><StatusBadge status={application.status} /></td>
                  <td className="queue-date">{application.submitted_at ? new Date(application.submitted_at).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }) : '—'}</td>
                  <td><button className="queue-open" type="button" aria-label={`Review ${application.student_name}`} onClick={(event) => { event.stopPropagation(); onOpen(application); }}><ChevronRight size={17} /></button></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <div className="queue-table-footer"><span>Showing {applications.length} application{applications.length === 1 ? '' : 's'}</span><span><span className="queue-live-dot" /> Updated just now</span></div>
    </section>
  );
}

function StatusBadge({ status }: { status: ApplicationStatus }) {
  return <span className={`status-badge status-${status}`}><span />{statusLabels[status]}</span>;
}

function ApplicationReview({
  application,
  eligibilityPass,
  hasPercentage,
  minimumPercentage,
  previewUrl,
  previewContentType,
  previewError,
  previewLoading,
  selectedDocumentId,
  reviewerNotes,
  onReviewerNotesChange,
  rejectReasons,
  onRejectReasonChange,
  busyAction,
  finalized,
  requiredDocsVerified,
  onSelectDocument,
  onVerify,
  onRejectDocument,
  onDecision
}: {
  application: ReviewApplication;
  eligibilityPass: boolean;
  hasPercentage: boolean;
  minimumPercentage?: number;
  previewUrl: string | null;
  previewContentType: string;
  previewError: string | null;
  previewLoading: boolean;
  selectedDocumentId: string;
  reviewerNotes: string;
  onReviewerNotesChange: (value: string) => void;
  rejectReasons: Record<string, string>;
  onRejectReasonChange: (id: string, value: string) => void;
  busyAction: string | null;
  finalized: boolean;
  requiredDocsVerified: boolean;
  onSelectDocument: (id: string | number) => void;
  onVerify: (id: string | number) => void;
  onRejectDocument: (id: string | number) => void;
  onDecision: (decision: 'approved' | 'waitlisted' | 'rejected') => void;
}) {
  const personal = application.personal_details_json ?? {};
  const academic = application.academic_details_json ?? {};
  const docs = application.documents ?? [];
  const docForPreview = docs.find((doc) => String(doc.id) === selectedDocumentId);
  const canDecide = !finalized && ['submitted', 'under_review'].includes(application.status);
  const isPdf = previewContentType.includes('pdf');
  const isImage = previewContentType.startsWith('image/');
  const isWaitingForStudent = application.status === 'action_required';

  return (
    <section className="review-workspace">
      <div className="review-summary">
        <div><span className="review-app-id">APPLICATION #{application.id}</span><StatusBadge status={application.status} /></div>
        <div className="review-summary-student">
          <span className="review-large-avatar">{application.student_name.slice(0, 1).toUpperCase()}</span>
          <span><strong>{application.student_name}</strong><small>{application.student_email} <i /> Student ID {application.student_id ?? '—'}</small></span>
        </div>
        <div className="review-program-chip"><GraduationCap size={15} /><span>{application.program_name}<small>{application.department}</small></span></div>
      </div>

      {isWaitingForStudent && (
        <div className="review-waiting-banner"><CircleAlert size={17} /><span><strong>Waiting for student resubmission</strong> Review the existing documents, but a decision is available after the student resubmits.</span></div>
      )}

      <div className="review-columns">
        <section className="review-details">
          <div className="review-section-heading"><div><p className="eyebrow">APPLICANT PROFILE</p><h2>Student details</h2></div><span className="review-detail-tag">ID #{application.student_id ?? application.id}</span></div>
          <div className="review-detail-group">
            <h3>Personal information</h3>
            <DetailRow label="Full name" value={personal.full_name || application.student_name} />
            <DetailRow label="Date of birth" value={personal.date_of_birth ? new Date(personal.date_of_birth).toLocaleDateString() : 'Not provided'} />
            <DetailRow label="Phone" value={personal.phone || 'Not provided'} />
            <DetailRow label="Email" value={application.student_email} />
            <DetailRow label="Address" value={personal.address || 'Not provided'} />
          </div>
          <div className="review-detail-group academic-group">
            <div className="review-subheading"><h3>Academic information</h3>
              <span className={`eligibility-pill ${!hasPercentage ? 'unknown' : eligibilityPass ? 'pass' : 'fail'}`}>
                {hasPercentage ? eligibilityPass ? <CheckCircle2 size={13} /> : <CircleAlert size={13} /> : null}
                {!hasPercentage ? 'Eligibility unknown' : eligibilityPass ? 'Eligible' : 'Below requirement'}
              </span>
            </div>
            <DetailRow label="School / institution" value={academic.school || 'Not provided'} />
            <DetailRow label="Board" value={academic.board || 'Not provided'} />
            <DetailRow label="Graduation year" value={academic.graduation_year || 'Not provided'} />
            <DetailRow label="Percentage" value={hasPercentage ? `${academic.percentage}%` : 'Not provided'} />
            <DetailRow label="Program minimum" value={minimumPercentage === undefined ? '—' : `${minimumPercentage}%`} />
          </div>
          <div className="review-application-meta">
            <span><small>Submitted</small><strong>{application.submitted_at ? new Date(application.submitted_at).toLocaleDateString(undefined, { month: 'long', day: 'numeric', year: 'numeric' }) : 'Not submitted'}</strong></span>
            <span><small>Last updated</small><strong>{new Date(application.updated_at).toLocaleDateString(undefined, { month: 'long', day: 'numeric', year: 'numeric' })}</strong></span>
          </div>
        </section>

        <section className="staff-review-documents">
          <div className="review-section-heading"><div><p className="eyebrow">DOCUMENT VERIFICATION</p><h2>Submitted documents</h2></div><span className="doc-summary">{docs.filter((doc) => doc.verification_status === 'verified').length}/{documentDefinitions.length} verified</span></div>
          <div className="document-review-list">
            {documentDefinitions.map((definition) => {
              const document = docs.find((doc) => doc.doc_type === definition.type);
              const docSelected = document && String(document.id) === selectedDocumentId;
              return (
                <article className={`document-review-card ${docSelected ? 'selected' : ''}`} key={definition.type}>
                  <button className="document-review-select" type="button" onClick={() => document && onSelectDocument(document.id)} disabled={!document}>
                    <span className={`document-type-icon ${document?.verification_status ?? 'missing'}`}><FileText size={17} /></span>
                    <span className="document-review-name"><strong>{definition.shortLabel}</strong><small>{document ? `Document #${document.id}` : 'Not uploaded'}</small></span>
                    <span className={`doc-status-tag ${document?.verification_status ?? 'missing'}`}>{document?.verification_status ?? 'missing'}</span>
                  </button>
                  {document?.remarks && <p className={`document-remark ${document.verification_status}`}>“{document.remarks}”</p>}
                  {document && !finalized && (
                    <div className="document-review-actions">
                      <button
                        className="doc-verify-button"
                        type="button"
                        disabled={busyAction === `document-${document.id}` || document.verification_status === 'verified'}
                        onClick={() => onVerify(document.id)}
                      >
                        <Check size={13} /> {document.verification_status === 'verified' ? 'Verified' : 'Verify'}
                      </button>
                      <div className="doc-reject-control">
                        <input
                          aria-label={`Reason for rejecting ${definition.shortLabel}`}
                          placeholder="Reason for rejection"
                          value={rejectReasons[String(document.id)] ?? ''}
                          onChange={(event) => onRejectReasonChange(String(document.id), event.target.value)}
                          disabled={busyAction === `document-${document.id}`}
                        />
                        <button className="doc-reject-button" type="button" disabled={busyAction === `document-${document.id}`} onClick={() => onRejectDocument(document.id)}>Reject</button>
                      </div>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
          <div className="document-preview">
            <div className="preview-heading"><span><FileText size={15} /> Preview</span><small>{docForPreview ? documentDefinitions.find((item) => item.type === docForPreview.doc_type)?.shortLabel : 'Select a document'}</small></div>
            <div className="preview-canvas">
              {previewLoading ? <div className="preview-message"><span className="small-spinner" /> Loading private document…</div>
                : previewError ? <div className="preview-message preview-error"><CircleAlert size={17} />{previewError}</div>
                  : previewUrl && isPdf ? <iframe title="Application document PDF preview" src={previewUrl} />
                    : previewUrl && isImage ? <img src={previewUrl} alt={`${docForPreview?.doc_type.replaceAll('_', ' ')} preview`} />
                      : previewUrl ? <a className="preview-download" href={previewUrl} download>Download selected document</a>
                        : <div className="preview-message"><FileText size={20} /><span>{docForPreview ? 'Preview is unavailable for this file.' : 'Choose an uploaded document above to preview it.'}</span></div>}
            </div>
          </div>
        </section>
      </div>

      <section className="review-decision-bar">
        <label className="review-notes-field"><span>Reviewer notes <small>(optional)</small></span><textarea value={reviewerNotes} onChange={(event) => onReviewerNotesChange(event.target.value)} placeholder="Add a note for the admissions record…" maxLength={4000} disabled={finalized} /></label>
        <div className="review-decision-actions">
          {!requiredDocsVerified && <span className="decision-hint"><CircleAlert size={14} /> Verify all 4 documents before approval or waitlisting.</span>}
          {finalized ? (
            <span className="decision-finalized"><CheckCircle2 size={16} /> Decision recorded: {statusLabels[application.status]}</span>
          ) : (
            <>
              <button className="staff-button staff-button-outline decision-reject" type="button" onClick={() => onDecision('rejected')} disabled={!canDecide || Boolean(busyAction)}>
                {busyAction === 'decision-rejected' ? 'Saving…' : 'Reject application'}
              </button>
              <button className="staff-button staff-button-outline decision-waitlist" type="button" onClick={() => onDecision('waitlisted')} disabled={!canDecide || !requiredDocsVerified || Boolean(busyAction)}>
                {busyAction === 'decision-waitlisted' ? 'Saving…' : 'Waitlist'}
              </button>
              <button className="staff-button staff-button-primary" type="button" onClick={() => onDecision('approved')} disabled={!canDecide || !requiredDocsVerified || Boolean(busyAction)}>
                {busyAction === 'decision-approved' ? 'Saving…' : 'Approve admission'} <CheckCircle2 size={15} />
              </button>
            </>
          )}
        </div>
      </section>
    </section>
  );
}

function DetailRow({ label, value }: { label: string; value: string | number }) {
  return <div className="review-detail-row"><span>{label}</span><strong>{value}</strong></div>;
}

function ProgramManager({
  programs,
  loading,
  onEdit,
  formOpen,
  editing,
  form,
  setForm,
  saving,
  onSubmit,
  onClose
}: {
  programs: Program[];
  loading: boolean;
  onEdit: (program: Program) => void;
  formOpen: boolean;
  editing: boolean;
  form: ProgramForm;
  setForm: (value: ProgramForm) => void;
  saving: boolean;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  onClose: () => void;
}) {
  return (
    <section className="staff-panel program-panel">
      <div className="staff-panel-heading">
        <div><p className="eyebrow">PROGRAM ADMINISTRATION</p><h2>Programs & seat capacity</h2><p>Add offerings, update eligibility and manage open seats.</p></div>
        <span className="program-total-pill"><BookOpen size={15} /> {programs.length} programs</span>
      </div>
      {formOpen && (
        <form className="program-form" onSubmit={onSubmit}>
          <div className="program-form-heading"><div><strong>{editing ? 'Edit program' : 'Add a program'}</strong><small>Program details are visible to applicants.</small></div><button type="button" className="program-close" aria-label="Close form" onClick={onClose}><X size={17} /></button></div>
          <div className="program-form-grid">
            <label>Program name<input required minLength={2} maxLength={160} value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} placeholder="e.g. Bachelor of Computer Science" /></label>
            <label>Department<input required minLength={2} maxLength={160} value={form.department} onChange={(event) => setForm({ ...form, department: event.target.value })} placeholder="e.g. School of Computing" /></label>
            <label>Total seats<input required type="number" min="0" step="1" value={form.total_seats} onChange={(event) => setForm({ ...form, total_seats: event.target.value })} /></label>
            <label>Minimum percentage<input required type="number" min="0" max="100" step="0.1" value={form.min_percentage} onChange={(event) => setForm({ ...form, min_percentage: event.target.value })} /></label>
          </div>
          <div className="program-form-actions"><button type="button" className="staff-button staff-button-outline" onClick={onClose}>Cancel</button><button type="submit" className="staff-button staff-button-primary" disabled={saving}>{saving ? 'Saving…' : editing ? 'Save changes' : 'Create program'}</button></div>
        </form>
      )}
      <div className="program-table-wrap">
        <table className="program-table">
          <thead><tr><th>PROGRAM</th><th>DEPARTMENT</th><th>MIN. ELIGIBILITY</th><th>SEAT CAPACITY</th><th>OPEN SEATS</th><th /></tr></thead>
          <tbody>
            {loading ? <tr><td colSpan={6} className="program-empty"><span className="small-spinner" /> Loading programs…</td></tr>
              : programs.length === 0 ? <tr><td colSpan={6} className="program-empty">No programs have been added yet.</td></tr>
                : programs.map((program) => {
                  const occupied = Number(program.total_seats) - Number(program.available_seats);
                  const progress = Number(program.total_seats) > 0 ? Math.min(100, Math.round(occupied / Number(program.total_seats) * 100)) : 0;
                  return (
                    <tr key={program.id}>
                      <td><strong className="program-table-name">{program.name}</strong><small>Program #{program.id}</small></td>
                      <td>{program.department}</td>
                      <td><span className="minimum-pill">{program.min_percentage}% <small>minimum</small></span></td>
                      <td><span className="capacity-text">{occupied} <small>occupied</small> / {program.total_seats}</span><div className="capacity-track"><span style={{ width: `${progress}%` }} /></div></td>
                      <td><span className={`seat-count ${Number(program.available_seats) === 0 ? 'full' : ''}`}>{program.available_seats}<small> seats</small></span></td>
                      <td><button className="program-edit-button" type="button" onClick={() => onEdit(program)}>Edit</button></td>
                    </tr>
                  );
                })}
          </tbody>
        </table>
      </div>
      <div className="program-footnote"><ShieldCheck size={15} /> Seat capacity updates preserve occupied seats. A program cannot be reduced below its current occupancy.</div>
    </section>
  );
}

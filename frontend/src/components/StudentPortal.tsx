import { useEffect, useMemo, useState, type ChangeEvent, type ReactNode } from 'react';
import {
  ArrowDownRight,
  ArrowRight,
  Bell,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronDown,
  CircleHelp,
  Clock3,
  Download,
  FileCheck2,
  FileText,
  GraduationCap,
  Home,
  LogOut,
  Menu,
  Plus,
  Search,
  ShieldCheck,
  Sparkles,
  Upload,
  X
} from 'lucide-react';
import ApplicationWizard from './ApplicationWizard';
import AdmissionOfferLetter from './AdmissionOfferLetter';
import ProgramCard from './ProgramCard';
import StatusTracker from './StatusTracker';
import ThemeToggle, { type Theme } from './ThemeToggle';
import { api } from '../lib/api';
import type { DocumentPrecheckState } from '../lib/document-precheck';
import type {
  AcademicDetails,
  Application,
  DocumentType,
  PersonalDetails,
  Program,
  User
} from '../lib/types';
import { documentDefinitions } from '../lib/types';

const emptyPersonal: PersonalDetails = {
  full_name: '',
  date_of_birth: '',
  phone: '',
  address: ''
};

const emptyAcademic: AcademicDetails = {
  school: '',
  board: '',
  graduation_year: '',
  percentage: ''
};

type PortalSection = 'overview' | 'applications' | 'programs';
type Toast = { kind: 'success' | 'error'; message: string } | null;

interface StudentPortalProps {
  user: User;
  theme: Theme;
  onToggleTheme: () => void;
  onSignOut: () => void;
}

export default function StudentPortal({ user, theme, onToggleTheme, onSignOut }: StudentPortalProps) {
  const [section, setSection] = useState<PortalSection>('overview');
  const [programs, setPrograms] = useState<Program[]>([]);
  const [applications, setApplications] = useState<Application[]>([]);
  const [selectedApplicationId, setSelectedApplicationId] = useState<string | null>(null);
  const [editingApplication, setEditingApplication] = useState<Application | null>(null);
  const [selectedProgramId, setSelectedProgramId] = useState<string | null>(null);
  const [personal, setPersonal] = useState<PersonalDetails>(emptyPersonal);
  const [academic, setAcademic] = useState<AcademicDetails>(emptyAcademic);
  const [prechecks, setPrechecks] = useState<Partial<Record<DocumentType, DocumentPrecheckState>>>({});
  const [offerApplication, setOfferApplication] = useState<Application | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [pageLoading, setPageLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [uploadingType, setUploadingType] = useState<DocumentType | null>(null);
  const [toast, setToast] = useState<Toast>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const selectedProgram = programs.find((program) => String(program.id) === selectedProgramId) ?? null;
  const activeApplication = applications.find((application) => String(application.id) === selectedApplicationId)
    ?? applications[0]
    ?? null;
  const applicationProgram = activeApplication
    ? programs.find((program) => String(program.id) === String(activeApplication.program_id))
    : null;

  useEffect(() => {
    let active = true;
    setPageLoading(true);
    Promise.all([api.programs(), api.myApplications()])
      .then(([programResult, applicationResult]) => {
        if (!active) return;
        setPrograms(programResult.programs);
        setApplications(applicationResult.applications);
        setSelectedApplicationId((current) =>
          current && applicationResult.applications.some((item) => String(item.id) === current)
            ? current
            : applicationResult.applications[0] ? String(applicationResult.applications[0].id) : null
        );
        setLoadError(null);
      })
      .catch((error: unknown) => {
        if (!active) return;
        setLoadError(error instanceof Error ? error.message : 'Could not load your admissions dashboard.');
      })
      .finally(() => {
        if (active) setPageLoading(false);
      });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 4200);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const academicPercentage = useMemo(() => {
    const current = activeApplication?.academic_details_json.percentage;
    if (typeof current === 'number') return current;
    return undefined;
  }, [activeApplication]);

  function showError(error: unknown) {
    setToast({
      kind: 'error',
      message: error instanceof Error ? error.message : 'Something went wrong. Please try again.'
    });
  }

  async function refreshApplications(preferredId?: string | number) {
    const result = await api.myApplications();
    setApplications(result.applications);
    const preferred = preferredId === undefined ? selectedApplicationId : String(preferredId);
    setSelectedApplicationId(
      preferred && result.applications.some((item) => String(item.id) === preferred)
        ? preferred
        : result.applications[0] ? String(result.applications[0].id) : null
    );
    return result.applications;
  }

  function beginApplication(program: Program, existing?: Application) {
    setSection('overview');
    setSelectedProgramId(String(program.id));
    setEditingApplication(existing ?? null);
    setPersonal({ ...emptyPersonal, ...(existing?.personal_details_json ?? {}) });
    setAcademic({
      ...emptyAcademic,
      ...(existing?.academic_details_json ?? {}),
      graduation_year: existing?.academic_details_json.graduation_year ?? '',
      percentage: existing?.academic_details_json.percentage ?? ''
    });
    setPrechecks({});
    setFormOpen(true);
    setToast(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function chooseProgram(program: Program) {
    const existing = applications.find((application) => String(application.program_id) === String(program.id));
    beginApplication(program, existing);
  }

  async function saveDraft(showConfirmation = true): Promise<Application | null> {
    if (!selectedProgramId) {
      setToast({ kind: 'error', message: 'Choose a program before saving your application.' });
      return null;
    }
    if (editingApplication && !['draft', 'action_required'].includes(editingApplication.status)) {
      setToast({ kind: 'error', message: 'This application has already been submitted and cannot be edited.' });
      return null;
    }

    setBusy(true);
    try {
      const { application: saved } = await api.saveDraft(selectedProgramId, personal, academic);
      const updated: Application = {
        id: saved.id,
        program_id: saved.program_id,
        status: saved.status,
        personal_details_json: personal,
        academic_details_json: academic,
        reviewer_notes: editingApplication?.reviewer_notes ?? null,
        submitted_at: editingApplication?.submitted_at ?? null,
        updated_at: new Date().toISOString(),
        documents: editingApplication?.documents ?? []
      };
      setEditingApplication(updated);
      setSelectedApplicationId(String(updated.id));
      setApplications((current) => [
        updated,
        ...current.filter((item) => String(item.id) !== String(updated.id))
      ]);
      if (showConfirmation) setToast({ kind: 'success', message: 'Your draft has been saved.' });
      return updated;
    } catch (error) {
      showError(error);
      return null;
    } finally {
      setBusy(false);
    }
  }

  async function uploadFile(type: DocumentType, file: File, applicationOverride?: Application) {
    setUploadingType(type);
    try {
      let target = applicationOverride ?? editingApplication;
      if (!target) {
        target = await saveDraft(false);
      }
      if (!target) return;
      if (!['draft', 'action_required'].includes(target.status)) {
        throw new Error('Documents cannot be changed after the application is submitted.');
      }

      await api.uploadDocument(target.id, type, file);
      const freshApplications = await refreshApplications(target.id);
      const fresh = freshApplications.find((item) => String(item.id) === String(target?.id));
      if (fresh && !applicationOverride) setEditingApplication(fresh);
      setToast({
        kind: 'success',
        message: `${documentDefinitions.find((item) => item.type === type)?.shortLabel ?? 'Document'} uploaded successfully.`
      });
    } catch (error) {
      showError(error);
      throw error;
    } finally {
      setUploadingType(null);
    }
  }

  async function submitApplication() {
    const target = await saveDraft(false);
    if (!target) return;

    setBusy(true);
    try {
      await api.submitApplication(target.id);
      await refreshApplications(target.id);
      setFormOpen(false);
      setSection('overview');
      setToast({ kind: 'success', message: 'Application submitted. We’ll keep you updated on what happens next.' });
    } catch (error) {
      showError(error);
    } finally {
      setBusy(false);
    }
  }

  async function quickReupload(application: Application, type: DocumentType, event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    try {
      await uploadFile(type, file, application);
    } catch {
      // The upload handler has already surfaced the API error in the portal.
    }
  }

  function openCurrentApplication(application: Application) {
    const program = programs.find((item) => String(item.id) === String(application.program_id));
    if (program) beginApplication(program, application);
  }

  if (pageLoading) {
    return (
      <div className="boot-screen">
        <span className="boot-mark"><GraduationCap size={24} /></span>
        <span>Gathering your application details…</span>
      </div>
    );
  }

  if (loadError && programs.length === 0) {
    return (
      <main className="offline-page">
        <div className="offline-card">
          <span className="offline-icon"><CircleHelp size={22} /></span>
          <p className="eyebrow">CAN’T REACH THE PORTAL</p>
          <h1>We’re having trouble loading your space.</h1>
          <p>{loadError}</p>
          <button className="button button-primary" onClick={() => window.location.reload()} type="button">Try again <ArrowRight size={16} /></button>
          <button className="text-back" onClick={onSignOut} type="button"><LogOut size={15} /> Sign out</button>
        </div>
      </main>
    );
  }

  if (formOpen && selectedProgram) {
    return (
      <div className="portal-shell">
        <PortalSidebar
          active="applications"
          mobileMenuOpen={mobileMenuOpen}
          onClose={() => setMobileMenuOpen(false)}
          onNavigate={(target) => { setSection(target); setFormOpen(false); }}
          onSignOut={onSignOut}
          user={user}
        />
        <div className="portal-main">
          <PortalHeader onMenu={() => setMobileMenuOpen(true)} user={user} theme={theme} onToggleTheme={onToggleTheme} />
          {toast && <ToastMessage toast={toast} onClose={() => setToast(null)} />}
          <ApplicationWizard
            academic={academic}
            application={editingApplication}
            busy={busy}
            documents={editingApplication?.documents ?? []}
            email={user.email}
            onAcademicChange={(field, value) => setAcademic((current) => ({ ...current, [field]: value }))}
            onClose={() => setFormOpen(false)}
            onError={(message) => setToast({ kind: 'error', message })}
            onPersonalChange={(field, value) => setPersonal((current) => ({ ...current, [field]: value }))}
            onPrecheck={(type, result) => setPrechecks((current) => {
              const next = { ...current };
              if (result) next[type] = result;
              else delete next[type];
              return next;
            })}
            onSaveDraft={() => saveDraft(true)}
            onSubmit={submitApplication}
            onUpload={(type, file) => uploadFile(type, file)}
            personal={personal}
            prechecks={prechecks}
            program={selectedProgram}
            uploadingType={uploadingType}
          />
        </div>
      </div>
    );
  }

  const openCount = applications.filter((application) =>
    ['draft', 'submitted', 'under_review', 'action_required'].includes(application.status)
  ).length;
  const completedCount = applications.filter((application) =>
    ['approved', 'waitlisted', 'rejected'].includes(application.status)
  ).length;

  return (
    <div className="portal-shell">
      <PortalSidebar
        active={section}
        mobileMenuOpen={mobileMenuOpen}
        onClose={() => setMobileMenuOpen(false)}
        onNavigate={(target) => setSection(target)}
        onSignOut={onSignOut}
        user={user}
      />
      <div className="portal-main">
        <PortalHeader onMenu={() => setMobileMenuOpen(true)} user={user} theme={theme} onToggleTheme={onToggleTheme} />
        {toast && <ToastMessage toast={toast} onClose={() => setToast(null)} />}
        {loadError && <div className="load-warning"><CircleHelp size={16} /> {loadError} <button onClick={() => window.location.reload()} type="button">Retry</button></div>}
        <main className="portal-content">
          <div className="page-heading-row">
            <div>
              <p className="eyebrow">{section === 'overview' ? 'STUDENT OVERVIEW' : section === 'programs' ? 'FIND YOUR FIT' : 'YOUR APPLICATIONS'}</p>
              <h1>{section === 'overview' ? `Good morning, ${user.name.split(' ')[0]}.` : section === 'programs' ? 'Find a program that feels right.' : 'Your applications'}</h1>
              <p className="page-subtitle">
                {section === 'overview'
                  ? 'Your next chapter is taking shape. Here’s where things stand.'
                  : section === 'programs'
                    ? 'Explore your options and find the path that fits your goals.'
                    : 'Everything you’ve started, submitted or heard back on.'}
              </p>
            </div>
            <div className="heading-date"><span className="date-icon"><Clock3 size={16} /></span><span><small>Application cycle</small><strong>Fall 2026 intake</strong></span></div>
          </div>

          {section === 'overview' && (
            <>
              <section className="welcome-hero">
                <div className="hero-copy">
                  <span className="hero-kicker"><Sparkles size={14} /> YOUR FUTURE, IN FOCUS</span>
                  <h2>{activeApplication?.status === 'action_required' ? 'One small step to keep moving.' : activeApplication ? 'You’re making good progress.' : 'A new chapter begins with one step.'}</h2>
                  <p>
                    {activeApplication?.status === 'action_required'
                      ? 'Your admissions team left a note. Take a look and send us an updated document.'
                      : activeApplication
                        ? `Your ${applicationProgram?.name ?? 'program'} application is on its way. We’ll keep you updated here.`
                        : 'Explore programs, start an application and keep every important detail in one place.'}
                  </p>
                  <button
                    className="button button-light"
                    onClick={() => activeApplication && applicationProgram
                      ? openCurrentApplication(activeApplication)
                      : setSection('programs')}
                    type="button"
                  >
                    {activeApplication?.status === 'action_required' ? 'Continue application' : activeApplication ? 'View application' : 'Explore programs'}
                    <ArrowRight size={16} />
                  </button>
                </div>
                <div className="hero-illustration" aria-hidden="true">
                  <div className="hero-orbit hero-orbit-a" />
                  <div className="hero-orbit hero-orbit-b" />
                  <div className="hero-moon" />
                  <div className="hero-plant"><span /><i /><b /></div>
                  <div className="hero-paper">
                    <span className="paper-mark"><GraduationCap size={20} /></span>
                    <span className="paper-line line-one" /><span className="paper-line line-two" /><span className="paper-line line-three" />
                    <span className="paper-stamp"><Check size={12} /></span>
                  </div>
                  <span className="hero-star star-a">✦</span><span className="hero-star star-b">✳</span>
                </div>
                <span className="hero-number">01<span> / 04</span></span>
              </section>

              <section className="quick-stats">
                <StatCard icon={<FileText size={17} />} label="Applications in progress" value={String(openCount).padStart(2, '0')} tone="green" />
                <StatCard icon={<GraduationCap size={17} />} label="Programs to explore" value={String(programs.length).padStart(2, '0')} tone="blue" />
                <StatCard icon={<CheckCircle2 size={17} />} label="Decisions received" value={String(completedCount).padStart(2, '0')} tone="gold" />
              </section>

              {activeApplication && (
                <section className="application-progress-card">
                  <div className="section-title-row">
                    <div><p className="eyebrow">YOUR APPLICATION</p><h2>{applicationProgram?.name ?? activeApplication.program_name ?? 'Program application'}</h2><p>{applicationProgram?.department ?? activeApplication.department ?? 'Admissions'} · Updated {formatDate(activeApplication.updated_at)}</p></div>
                    <div className="application-picker">
                      <label htmlFor="application-select">Showing</label>
                      <select id="application-select" value={String(activeApplication.id)} onChange={(event) => setSelectedApplicationId(event.target.value)}>
                        {applications.map((application) => {
                          const program = programs.find((item) => String(item.id) === String(application.program_id));
                          return <option key={application.id} value={String(application.id)}>{program?.name ?? application.program_name ?? 'Application'}</option>;
                        })}
                      </select>
                      <ChevronDown size={14} />
                    </div>
                  </div>
                  <StatusTracker status={activeApplication.status} />
                  {activeApplication.status === 'approved' && (
                    <button className="offer-letter-trigger" type="button" onClick={() => setOfferApplication(activeApplication)}>
                      <Download size={15} /> Download Provisional Admission Letter
                    </button>
                  )}
                </section>
              )}

              {activeApplication?.status === 'action_required' && (
                <ResubmissionBanner
                  application={activeApplication}
                  busyType={uploadingType}
                  onReupload={quickReupload}
                />
              )}

              <section className="program-section">
                <div className="section-title-row">
                  <div><p className="eyebrow">A FEW PLACES TO BEGIN</p><h2>Explore programs</h2><p>Find a course that matches where you want to go.</p></div>
                  <button className="section-link" onClick={() => setSection('programs')} type="button">View all programs <ArrowRight size={15} /></button>
                </div>
                {programs.length ? (
                  <div className="program-grid">
                    {programs.slice(0, 3).map((program) => (
                      <ProgramCard
                        existingStatus={applications.find((application) => String(application.program_id) === String(program.id))?.status}
                        key={program.id}
                        onChoose={chooseProgram}
                        percentage={academicPercentage}
                        program={program}
                      />
                    ))}
                  </div>
                ) : <EmptyState title="Programs are on their way" text="Please check back soon for available courses." />}
              </section>

              <section className="application-list-section">
                <div className="section-title-row">
                  <div><p className="eyebrow">YOUR SPACE</p><h2>Recent applications</h2></div>
                  {applications.length > 2 && <button className="section-link" onClick={() => setSection('applications')} type="button">See all <ArrowRight size={15} /></button>}
                </div>
                {applications.length ? (
                  <div className="application-list">
                    {applications.slice(0, 2).map((application) => (
                      <ApplicationRow
                        application={application}
                        key={application.id}
                        onOpen={() => openCurrentApplication(application)}
                        program={programs.find((item) => String(item.id) === String(application.program_id))}
                      />
                    ))}
                  </div>
                ) : (
                  <div className="empty-applications">
                    <span className="empty-app-icon"><FileCheck2 size={20} /></span>
                    <span><strong>Your application journey starts here.</strong><small>Choose a program and save your first draft.</small></span>
                    <button className="button button-outline" onClick={() => setSection('programs')} type="button">Find a program <ArrowRight size={15} /></button>
                  </div>
                )}
              </section>
            </>
          )}

          {section === 'programs' && (
            <section className="program-section full-program-list">
              <div className="programs-intro">
                <span className="programs-intro-icon"><BookOpen size={19} /></span>
                <span><strong>Every path starts somewhere.</strong><small>Compare entry requirements and available places before you apply.</small></span>
                <span className="program-count">{programs.length} programs</span>
              </div>
              {programs.length ? (
                <div className="program-grid">
                  {programs.map((program) => (
                    <ProgramCard
                      existingStatus={applications.find((application) => String(application.program_id) === String(program.id))?.status}
                      key={program.id}
                      onChoose={chooseProgram}
                      percentage={academicPercentage}
                      program={program}
                    />
                  ))}
                </div>
              ) : <EmptyState title="No programs available yet" text="The admissions team will add programs soon." />}
            </section>
          )}

          {section === 'applications' && (
            <section className="application-list-section full-application-list">
              <div className="section-title-row">
                <div><p className="eyebrow">APPLICATION HISTORY</p><h2>Everything in one place</h2><p>Choose an application to see its current status and any review notes.</p></div>
                <button className="button button-primary" onClick={() => setSection('programs')} type="button"><Plus size={16} /> New application</button>
              </div>
              {applications.length ? (
                <div className="application-list">
                  {applications.map((application) => (
                    <ApplicationRow
                      application={application}
                      key={application.id}
                      onOpen={() => openCurrentApplication(application)}
                      program={programs.find((item) => String(item.id) === String(application.program_id))}
                    />
                  ))}
                </div>
              ) : <EmptyState title="No applications yet" text="Start by choosing a program that feels right for you." />}
            </section>
          )}
        </main>
        <footer className="portal-footer">
          <span>EnrollHub Admissions <span>·</span> Thoughtful admissions, made simple.</span>
          <a href="mailto:admissions@example.com"><CircleHelp size={14} /> Need help?</a>
        </footer>
        <nav className="mobile-nav">
          <MobileNavButton active={section === 'overview'} icon={<Home size={18} />} label="Home" onClick={() => setSection('overview')} />
          <MobileNavButton active={section === 'applications'} icon={<FileCheck2 size={18} />} label="Applications" onClick={() => setSection('applications')} />
          <MobileNavButton active={section === 'programs'} icon={<BookOpen size={18} />} label="Programs" onClick={() => setSection('programs')} />
        </nav>
      </div>
      {offerApplication && (
        <AdmissionOfferLetter
          application={offerApplication}
          department={programs.find((program) => String(program.id) === String(offerApplication.program_id))?.department ?? offerApplication.department}
          onClose={() => setOfferApplication(null)}
          programName={programs.find((program) => String(program.id) === String(offerApplication.program_id))?.name ?? offerApplication.program_name ?? 'Program'}
          user={user}
        />
      )}
    </div>
  );
}

function PortalSidebar({
  active,
  mobileMenuOpen,
  onClose,
  onNavigate,
  onSignOut,
  user
}: {
  active: PortalSection;
  mobileMenuOpen: boolean;
  onClose: () => void;
  onNavigate: (section: PortalSection) => void;
  onSignOut: () => void;
  user: User;
}) {
  return (
    <>
      {mobileMenuOpen && <button className="sidebar-backdrop" onClick={onClose} aria-label="Close navigation" type="button" />}
      <aside className={`portal-sidebar ${mobileMenuOpen ? 'mobile-open' : ''}`}>
        <div className="sidebar-top">
          <a className="brand brand-light" href="/" aria-label="EnrollHub">
            <span className="brand-mark"><GraduationCap size={21} /></span><span>EnrollHub<span className="brand-dot">.</span></span>
          </a>
          <button className="sidebar-mobile-close" onClick={onClose} type="button" aria-label="Close menu"><X size={19} /></button>
        </div>
        <div className="sidebar-cycle"><span className="cycle-spark"><Sparkles size={14} /></span><span><small>ADMISSIONS CYCLE</small><strong>Fall 2026</strong></span><ChevronDown size={14} /></div>
        <p className="sidebar-label">YOUR SPACE</p>
        <nav className="sidebar-nav">
          <SideNavButton active={active === 'overview'} icon={<Home size={18} />} label="Overview" onClick={() => { onNavigate('overview'); onClose(); }} />
          <SideNavButton active={active === 'applications'} icon={<FileCheck2 size={18} />} label="My applications" onClick={() => { onNavigate('applications'); onClose(); }} />
          <SideNavButton active={active === 'programs'} icon={<BookOpen size={18} />} label="Explore programs" onClick={() => { onNavigate('programs'); onClose(); }} />
        </nav>
        <div className="sidebar-help">
          <span className="sidebar-help-icon"><CircleHelp size={17} /></span>
          <strong>Need a hand?</strong>
          <small>We’re here if you need us.</small>
          <a href="mailto:admissions@example.com">Talk to admissions <ArrowRight size={13} /></a>
        </div>
        <div className="sidebar-bottom">
          <div className="sidebar-user">
            <span className="user-avatar">{initials(user.name)}</span>
            <span><strong>{user.name}</strong><small>Student account</small></span>
            <button onClick={onSignOut} type="button" title="Sign out" aria-label="Sign out"><LogOut size={16} /></button>
          </div>
        </div>
      </aside>
    </>
  );
}

function PortalHeader({
  onMenu,
  user,
  theme,
  onToggleTheme
}: {
  onMenu: () => void;
  user: User;
  theme: Theme;
  onToggleTheme: () => void;
}) {
  return (
    <header className="portal-header">
      <div className="header-mobile-brand">
        <button className="mobile-menu-button" onClick={onMenu} type="button" aria-label="Open menu"><Menu size={20} /></button>
        <a className="brand brand-dark" href="/"><span className="brand-mark"><GraduationCap size={19} /></span><span>EnrollHub<span className="brand-dot">.</span></span></a>
      </div>
      <div className="header-breadcrumb"><span>Student portal</span><span>/</span><strong>Admissions</strong></div>
      <div className="header-actions">
        <span className="header-cycle"><span /> Fall 2026 intake</span>
        <button className="header-icon-button" type="button" title="Notifications"><Bell size={18} /><i /></button>
        <ThemeToggle theme={theme} onToggle={onToggleTheme} />
        <span className="header-divider" />
        <button className="header-profile" type="button">
          <span className="profile-avatar">{initials(user.name)}</span>
          <span><strong>{user.name}</strong><small>Student</small></span>
          <ChevronDown size={14} />
        </button>
      </div>
    </header>
  );
}

function SideNavButton({ active, icon, label, onClick }: { active: boolean; icon: ReactNode; label: string; onClick: () => void }) {
  return <button className={`side-nav-button ${active ? 'active' : ''}`} onClick={onClick} type="button">{icon}<span>{label}</span>{active && <span className="nav-active-mark" />}</button>;
}

function MobileNavButton({ active, icon, label, onClick }: { active: boolean; icon: ReactNode; label: string; onClick: () => void }) {
  return <button className={active ? 'active' : ''} onClick={onClick} type="button">{icon}<span>{label}</span></button>;
}

function StatCard({ icon, label, value, tone }: { icon: ReactNode; label: string; value: string; tone: string }) {
  return (
    <div className="stat-card">
      <span className={`stat-icon ${tone}`}>{icon}</span>
      <span><small>{label}</small><strong>{value}</strong></span>
      <span className="stat-tick"><ArrowDownRight size={15} /></span>
    </div>
  );
}

function ApplicationRow({ application, program, onOpen }: { application: Application; program?: Program; onOpen: () => void }) {
  const status = application.status.replaceAll('_', ' ');
  const statusClass = application.status;
  return (
    <button className="application-row" onClick={onOpen} type="button">
      <span className={`application-row-icon ${application.status}`}><FileText size={18} /></span>
      <span className="application-row-main">
        <strong>{program?.name ?? application.program_name ?? 'Program application'}</strong>
        <small>{program?.department ?? application.department ?? 'Admissions'} · {application.submitted_at ? `Submitted ${formatDate(application.submitted_at)}` : 'Draft saved'}</small>
      </span>
      <span className={`status-pill ${statusClass}`}><i />{status}</span>
      <span className="application-row-arrow"><ArrowRight size={17} /></span>
    </button>
  );
}

function ResubmissionBanner({
  application,
  busyType,
  onReupload
}: {
  application: Application;
  busyType: DocumentType | null;
  onReupload: (application: Application, type: DocumentType, event: ChangeEvent<HTMLInputElement>) => void;
}) {
  const rejectedDocuments = (application.documents ?? []).filter((document) => document.verification_status === 'rejected');
  const missingDocuments = documentDefinitions.filter((definition) =>
    !(application.documents ?? []).some((document) => document.doc_type === definition.type)
  );
  const needsUpdate = [...rejectedDocuments.map((document) => ({
    type: document.doc_type,
    label: documentDefinitions.find((item) => item.type === document.doc_type)?.shortLabel ?? document.doc_type,
    remark: document.remarks
  })), ...missingDocuments.map((definition) => ({
    type: definition.type,
    label: definition.shortLabel,
    remark: null
  }))];

  return (
    <section className="resubmission-banner">
      <div className="resubmission-head">
        <span className="resubmit-alert-icon"><FileText size={18} /></span>
        <div><span className="eyebrow">ACTION NEEDED</span><h3>Your application needs a little update.</h3></div>
        <span className="attention-pill"><i /> Action required</span>
      </div>
      {application.reviewer_notes && <p className="reviewer-note"><span>REVIEWER NOTE</span>{application.reviewer_notes}</p>}
      <div className="resubmission-items">
        {needsUpdate.length ? needsUpdate.map((item) => {
          const definition = documentDefinitions.find((entry) => entry.type === item.type);
          return (
            <div className="resubmission-item" key={item.type}>
              <span className="resubmission-item-icon"><CircleHelp size={16} /></span>
              <span className="resubmission-copy"><strong>{item.label}</strong><small>{item.remark || (rejectedDocuments.some((document) => document.doc_type === item.type) ? 'Please upload a clearer or corrected file.' : 'This document is still needed for your application.')}</small></span>
              {definition && (
                <label className="button button-alert resubmit-button">
                  {busyType === item.type ? <span className="small-spinner" /> : <Upload size={14} />}
                  {busyType === item.type ? 'Uploading…' : rejectedDocuments.some((document) => document.doc_type === item.type) ? 'Re-upload document' : 'Upload document'}
                  <input
                    accept={definition.accept}
                    className="visually-hidden"
                    disabled={busyType !== null}
                    onChange={(event) => onReupload(application, item.type, event)}
                    type="file"
                  />
                </label>
              )}
            </div>
          );
        }) : <p className="resubmission-clear"><CheckCircle2 size={16} /> Required documents are present. Review and submit your application again.</p>}
      </div>
      <p className="resubmit-footer"><ShieldCheck size={14} /> Your place is saved while you make these updates.</p>
    </section>
  );
}

function EmptyState({ title, text }: { title: string; text: string }) {
  return <div className="empty-state"><span><Search size={19} /></span><strong>{title}</strong><small>{text}</small></div>;
}

function ToastMessage({ toast, onClose }: { toast: NonNullable<Toast>; onClose: () => void }) {
  return (
    <div className={`toast-message ${toast.kind}`} role={toast.kind === 'error' ? 'alert' : 'status'}>
      {toast.kind === 'success' ? <CheckCircle2 size={17} /> : <CircleHelp size={17} />}
      <span>{toast.message}</span>
      <button onClick={onClose} type="button" aria-label="Dismiss notification"><X size={15} /></button>
    </div>
  );
}

function initials(name: string): string {
  return name.split(/\s+/).slice(0, 2).map((part) => part[0] ?? '').join('').toUpperCase();
}

function formatDate(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? 'recently'
    : new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric' }).format(date);
}

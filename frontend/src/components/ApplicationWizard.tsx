import { useRef, useState, type ChangeEvent, type DragEvent, type ReactNode } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  Check,
  CheckCircle2,
  CircleAlert,
  CloudUpload,
  FileCheck2,
  FileText,
  GraduationCap,
  Info,
  LockKeyhole,
  Save,
  Send,
  ShieldCheck,
  Sparkles,
  Upload,
  X
} from 'lucide-react';
import type {
  AcademicDetails,
  Application,
  ApplicationDocument,
  DocumentType,
  PersonalDetails,
  Program
} from '../lib/types';
import { documentDefinitions } from '../lib/types';
import { precheckDocument, type DocumentPrecheckState } from '../lib/document-precheck';

const steps = [
  { title: 'Personal', caption: 'About you', icon: BadgeCheck },
  { title: 'Academics', caption: 'Your education', icon: FileCheck2 },
  { title: 'Documents', caption: 'Upload files', icon: CloudUpload },
  { title: 'Review', caption: 'Ready to submit', icon: Send }
];

interface ApplicationWizardProps {
  application: Application | null;
  email: string;
  program: Program;
  personal: PersonalDetails;
  academic: AcademicDetails;
  documents: ApplicationDocument[];
  prechecks: Partial<Record<DocumentType, DocumentPrecheckState>>;
  busy: boolean;
  uploadingType: DocumentType | null;
  onPersonalChange: (field: keyof PersonalDetails, value: string) => void;
  onAcademicChange: (field: keyof AcademicDetails, value: string | number) => void;
  onSaveDraft: () => Promise<Application | null>;
  onUpload: (type: DocumentType, file: File) => Promise<void>;
  onPrecheck: (type: DocumentType, result: DocumentPrecheckState | null) => void;
  onSubmit: () => Promise<void>;
  onClose: () => void;
  onError: (message: string) => void;
}

export default function ApplicationWizard(props: ApplicationWizardProps) {
  const [step, setStep] = useState(0);
  const editable = !props.application || ['draft', 'action_required'].includes(props.application.status);
  const precheckBusy = Object.values(props.prechecks).some((result) => result?.status === 'checking');
  const busy = props.busy || precheckBusy;

  function canContinue(): boolean {
    if (step === 0) {
      const { full_name, date_of_birth, phone, address } = props.personal;
      if (!full_name.trim() || !date_of_birth || !phone.trim() || !address.trim()) {
        props.onError('Add your name, date of birth, phone number and address to continue.');
        return false;
      }
    }
    if (step === 1) {
      const { school, board, graduation_year, percentage } = props.academic;
      if (!school.trim() || !board.trim() || !graduation_year || percentage === '') {
        props.onError('Complete the school, board, graduation year and final percentage fields.');
        return false;
      }
    }
    return true;
  }

  async function submitApplication() {
    if (
      !props.personal.full_name.trim() ||
      !props.personal.date_of_birth ||
      !props.personal.phone.trim() ||
      !props.personal.address.trim()
    ) {
      props.onError('Complete your personal details before submitting.');
      setStep(0);
      return;
    }
    if (
      !props.academic.school.trim() ||
      !props.academic.board.trim() ||
      !props.academic.graduation_year ||
      props.academic.percentage === ''
    ) {
      props.onError('Complete your academic details before submitting.');
      setStep(1);
      return;
    }
    const missingDocuments = documentDefinitions.filter(
      (definition) => !props.documents.some((document) => document.doc_type === definition.type)
    );
    if (missingDocuments.length) {
      props.onError(`Add all required documents before submitting: ${missingDocuments.map((item) => item.shortLabel).join(', ')}.`);
      setStep(2);
      return;
    }
    if (props.documents.some((document) => document.verification_status === 'rejected')) {
      props.onError('Replace rejected documents before submitting your application.');
      setStep(2);
      return;
    }
    await props.onSubmit();
  }

  return (
    <section className="wizard-page">
      <div className="wizard-topline">
        <button className="text-back" onClick={props.onClose} type="button"><ArrowLeft size={16} /> Back to dashboard</button>
        <span className="save-state"><ShieldCheck size={14} /> Your details are private</span>
      </div>

      <div className="wizard-title-row">
        <div>
          <div className="eyebrow">APPLICATION WORKSPACE</div>
          <h1>{props.application ? 'Your application' : 'Start your application'}</h1>
          <p>Take it one step at a time. You can save your progress and come back whenever you’re ready.</p>
        </div>
        <div className="wizard-program-chip"><span className="program-chip-icon"><FileText size={17} /></span><span><small>Applying to</small><strong>{props.program.name}</strong></span></div>
      </div>

      <div className="wizard-stepper" aria-label="Application steps">
        {steps.map((item, index) => {
          const Icon = item.icon;
          return (
            <button
              aria-label={`${item.title}, ${item.caption}`}
              aria-current={index === step ? 'step' : undefined}
              className={`wizard-step ${index === step ? 'active' : ''} ${index < step ? 'complete' : ''}`}
              key={item.title}
              onClick={() => setStep(index)}
              type="button"
            >
              <span className="wizard-step-number">{index < step ? <Check size={15} /> : <Icon size={16} />}</span>
              <span className="wizard-step-text"><strong>{item.title}</strong><small>{item.caption}</small></span>
              {index < steps.length - 1 && <span className={`wizard-step-connector ${index < step ? 'complete' : ''}`} />}
            </button>
          );
        })}
      </div>

      <div className="wizard-content">
        <div className="wizard-form-column">
          {step === 0 && (
            <section className="form-panel">
              <div className="panel-heading">
                <span className="panel-icon"><BadgeCheck size={18} /></span>
                <div><h2>Personal details</h2><p>Tell us a little about yourself.</p></div>
              </div>
              <div className="form-grid">
                <Field label="Full name" required hint="Enter your name as it appears on official records">
                  <input disabled={!editable} autoComplete="name" value={props.personal.full_name} onChange={(event) => props.onPersonalChange('full_name', event.target.value)} placeholder="e.g. Aarav Sharma" />
                </Field>
                <Field label="Date of birth" required>
                  <input disabled={!editable} type="date" value={props.personal.date_of_birth} onChange={(event) => props.onPersonalChange('date_of_birth', event.target.value)} />
                </Field>
                <Field label="Phone number" required>
                  <input disabled={!editable} type="tel" autoComplete="tel" value={props.personal.phone} onChange={(event) => props.onPersonalChange('phone', event.target.value)} placeholder="+91 98765 01010" />
                </Field>
                <Field label="Email address">
                  <div className="readonly-field"><span>{props.email}</span><LockKeyhole size={14} /></div>
                </Field>
                <Field label="Current address" required className="field-full">
                  <textarea disabled={!editable} autoComplete="street-address" rows={3} value={props.personal.address} onChange={(event) => props.onPersonalChange('address', event.target.value)} placeholder="Street, city, state and postal code" />
                </Field>
              </div>
              <div className="privacy-note"><ShieldCheck size={15} /> Your personal information is only shared with the admissions team.</div>
            </section>
          )}

          {step === 1 && (
            <section className="form-panel">
              <div className="panel-heading">
                <span className="panel-icon panel-icon-blue"><GraduationIcon /></span>
                <div><h2>Academic details</h2><p>Share your most recent school results.</p></div>
              </div>
              <div className="form-grid">
                <Field label="School or institution" required className="field-full">
                  <input disabled={!editable} value={props.academic.school} onChange={(event) => props.onAcademicChange('school', event.target.value)} placeholder="Name of your school" />
                </Field>
                <Field label="Board or curriculum" required>
                  <input disabled={!editable} value={props.academic.board} onChange={(event) => props.onAcademicChange('board', event.target.value)} placeholder="e.g. CBSE, ISC, State Board" />
                </Field>
                <Field label="Graduation year" required>
                  <input disabled={!editable} type="number" min={1900} max={2200} value={props.academic.graduation_year} onChange={(event) => props.onAcademicChange('graduation_year', event.target.value ? Number(event.target.value) : '')} placeholder="2025" />
                </Field>
                <Field label="Overall percentage" required hint="Enter your final aggregate score">
                  <div className="percentage-input">
                    <input disabled={!editable} type="number" min={0} max={100} step={0.01} value={props.academic.percentage} onChange={(event) => props.onAcademicChange('percentage', event.target.value ? Number(event.target.value) : '')} placeholder="e.g. 86.5" />
                    <span>%</span>
                  </div>
                </Field>
                <div className={`eligibility-panel field-full ${props.academic.percentage !== '' && Number(props.academic.percentage) >= Number(props.program.min_percentage) ? 'eligible' : props.academic.percentage !== '' ? 'below' : ''}`}>
                  <span className="eligibility-icon">{props.academic.percentage !== '' && Number(props.academic.percentage) >= Number(props.program.min_percentage) ? <CheckCircle2 size={19} /> : <Info size={19} />}</span>
                  <span>
                    <strong>
                      {props.academic.percentage === ''
                        ? `Entry requirement: ${Number(props.program.min_percentage)}%`
                        : Number(props.academic.percentage) >= Number(props.program.min_percentage)
                          ? 'You meet the academic entry requirement'
                          : 'Your current score is below the entry requirement'}
                    </strong>
                    <small>
                      {props.academic.percentage === ''
                        ? `Enter your score to check eligibility for ${props.program.name}.`
                        : `Your score: ${props.academic.percentage}% · Required: ${Number(props.program.min_percentage)}%`}
                    </small>
                  </span>
                  {props.academic.percentage !== '' && Number(props.academic.percentage) >= Number(props.program.min_percentage) && <Check size={17} />}
                </div>
              </div>
              <div className="info-note"><Info size={15} /> Eligibility is an initial check. Final admission is confirmed after document review.</div>
            </section>
          )}

          {step === 2 && (
            <section className="form-panel">
              <div className="panel-heading">
                <span className="panel-icon panel-icon-violet"><CloudUpload size={19} /></span>
                <div><h2>Your documents</h2><p>Clear photos or scans help us review your application sooner.</p></div>
              </div>
              {props.application?.status === 'action_required' && (
                <div className="inline-resubmit-note"><CircleAlert size={16} /><span>Replace the flagged file(s) or add missing documents below, then submit again.</span></div>
              )}
              {!props.application && (
                <div className="inline-resubmit-note"><Info size={16} /><span>Save your draft first to unlock secure document uploads.</span></div>
              )}
              <div className="document-list">
                {documentDefinitions.map((definition) => {
                  const document = props.documents.find((item) => item.doc_type === definition.type);
                  const canUpload = editable && (
                    props.application?.status !== 'action_required' ||
                    !document ||
                    document.verification_status === 'rejected'
                  );
                  return (
                    <DocumentUploadCard
                      canUpload={canUpload}
                      definition={definition}
                      document={document}
                      key={definition.type}
                      precheck={props.prechecks[definition.type]}
                      onPrecheck={(result) => props.onPrecheck(definition.type, result)}
                      onUpload={(file) => props.onUpload(definition.type, file)}
                      uploading={props.uploadingType === definition.type}
                    />
                  );
                })}
              </div>
              <div className="upload-privacy"><ShieldCheck size={15} /> Files are encrypted and only visible to the admissions team.</div>
            </section>
          )}

          {step === 3 && (
            <section className="form-panel review-panel">
              <div className="panel-heading">
                <span className="panel-icon panel-icon-gold"><FileCheck2 size={19} /></span>
                <div><h2>Take one last look</h2><p>Make sure everything is right before you submit.</p></div>
              </div>
              <div className="review-section">
                <div className="review-section-title"><span>01</span><strong>Personal details</strong><button disabled={!editable} onClick={() => setStep(0)} type="button">Edit</button></div>
                <div className="review-grid">
                  <ReviewValue label="Full name" value={props.personal.full_name} />
                  <ReviewValue label="Date of birth" value={props.personal.date_of_birth} />
                  <ReviewValue label="Phone" value={props.personal.phone} />
                  <ReviewValue label="Address" value={props.personal.address} />
                </div>
              </div>
              <div className="review-section">
                <div className="review-section-title"><span>02</span><strong>Academic details</strong><button disabled={!editable} onClick={() => setStep(1)} type="button">Edit</button></div>
                <div className="review-grid">
                  <ReviewValue label="School" value={props.academic.school} />
                  <ReviewValue label="Board" value={props.academic.board} />
                  <ReviewValue label="Graduation year" value={props.academic.graduation_year} />
                  <ReviewValue label="Overall percentage" value={props.academic.percentage === '' ? '' : `${props.academic.percentage}%`} />
                </div>
                <div className={`review-eligibility ${Number(props.academic.percentage) >= Number(props.program.min_percentage) ? 'eligible' : 'below'}`}>
                  {Number(props.academic.percentage) >= Number(props.program.min_percentage) ? <CheckCircle2 size={15} /> : <CircleAlert size={15} />}
                  {Number(props.academic.percentage) >= Number(props.program.min_percentage)
                    ? `Meets ${Number(props.program.min_percentage)}% minimum for ${props.program.name}`
                    : `Below the ${Number(props.program.min_percentage)}% minimum for ${props.program.name}`}
                </div>
              </div>
              <div className="review-section">
                <div className="review-section-title"><span>03</span><strong>Documents</strong><button disabled={!editable} onClick={() => setStep(2)} type="button">Edit</button></div>
                <div className="review-documents">
                  {documentDefinitions.map((definition) => {
                    const document = props.documents.find((item) => item.doc_type === definition.type);
                    return (
                      <div className="review-document" key={definition.type}>
                        <span className="review-doc-icon"><FileText size={15} /></span>
                        <span className="review-document-name">
                          {definition.shortLabel}
                          <small className={`review-precheck ${props.prechecks[definition.type]?.status ?? 'not-run'}`}>
                            {props.prechecks[definition.type]?.status === 'passed'
                              ? 'Pre-Check Passed'
                              : props.prechecks[definition.type]?.status === 'warning'
                                ? 'Warning: check file'
                                : props.prechecks[definition.type]?.status === 'checking'
                                  ? 'Pre-check in progress'
                                  : 'Pre-check not run'}
                          </small>
                        </span>
                        <span className={`mini-doc-status ${document?.verification_status || 'missing'}`}>
                          {document?.verification_status === 'verified' ? <CheckCircle2 size={13} /> : document?.verification_status === 'rejected' ? <CircleAlert size={13} /> : document ? <Info size={13} /> : <X size={13} />}
                          {document?.verification_status || 'missing'}
                        </span>
                      </div>
                    );
                  })}
                </div>
                <p className="precheck-review-note">
                  Pre-checks assess readability and clarity locally. Text-keyword checks are best-effort for text-based PDFs; scans and photos still need visual review.
                </p>
              </div>
              <div className="review-consent"><ShieldCheck size={17} /><span>By submitting, I confirm that all information and documents provided are accurate and belong to me.</span></div>
              {!editable && <div className="inline-resubmit-note"><Info size={16} /> This application has already been submitted and can no longer be changed.</div>}
            </section>
          )}
        </div>

        <aside className="wizard-aside">
          <div className="aside-card program-summary">
            <div className="aside-card-heading"><span className="program-chip-icon"><FileText size={16} /></span><span>Application for</span></div>
            <h3>{props.program.name}</h3>
            <p>{props.program.department}</p>
            <div className="aside-fact"><span>Minimum score</span><strong>{Number(props.program.min_percentage)}%</strong></div>
            <div className="aside-fact"><span>Available seats</span><strong>{props.program.available_seats}</strong></div>
            {props.application && <div className={`aside-current-status ${props.application.status}`}>{props.application.status.replaceAll('_', ' ')}</div>}
          </div>
          <div className="aside-card checklist-card">
            <div className="checklist-heading"><Sparkles size={16} /><strong>Your checklist</strong></div>
            <ChecklistItem complete={Boolean(props.personal.full_name && props.personal.date_of_birth && props.personal.phone && props.personal.address)} label="Personal details" />
            <ChecklistItem complete={Boolean(props.academic.school && props.academic.board && props.academic.graduation_year && props.academic.percentage !== '')} label="Academic details" />
            <ChecklistItem complete={documentDefinitions.every((definition) => props.documents.some((document) => document.doc_type === definition.type))} label="Required documents" />
            <ChecklistItem complete={props.application?.status === 'submitted' || props.application?.status === 'under_review'} label="Application submitted" />
          </div>
          <div className="help-note"><span className="help-note-icon"><Info size={16} /></span><span><strong>Need a hand?</strong><small>Our admissions team is happy to help.</small><a href="mailto:admissions@example.com">Contact us <ArrowRight size={13} /></a></span></div>
        </aside>
      </div>

      <div className="wizard-footer">
        <button className="button button-outline" disabled={!editable || busy} onClick={() => void props.onSaveDraft()} type="button">
          <Save size={16} /> Save draft
        </button>
        <div className="wizard-footer-right">
          <button className="button button-quiet" disabled={step === 0} onClick={() => setStep(Math.max(0, step - 1))} type="button"><ArrowLeft size={16} /> Back</button>
          {step < 3 ? (
            <button className="button button-primary" onClick={() => canContinue() && setStep(step + 1)} type="button">
              Continue <ArrowRight size={16} />
            </button>
          ) : editable ? (
            <button className="button button-primary" disabled={busy} onClick={() => void submitApplication()} type="button">
              {busy ? 'Submitting…' : 'Final submit'} {!busy && <Send size={16} />}
            </button>
          ) : (
            <button className="button button-primary" onClick={props.onClose} type="button">Done <Check size={16} /></button>
          )}
        </div>
      </div>
    </section>
  );
}

function Field({
  label,
  required = false,
  hint,
  className = '',
  children
}: {
  label: string;
  required?: boolean;
  hint?: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <label className={`field ${className}`}>
      <span>{label}{required && <i>*</i>}</span>
      {children}
      {hint && <small className="field-hint">{hint}</small>}
    </label>
  );
}

function ReviewValue({ label, value }: { label: string; value: string | number }) {
  return <div><small>{label}</small><strong>{value || 'Not added'}</strong></div>;
}

function ChecklistItem({ complete, label }: { complete: boolean; label: string }) {
  return (
    <div className={`checklist-item ${complete ? 'done' : ''}`}>
      <span>{complete ? <Check size={12} /> : <span className="checklist-empty" />}</span>
      <small>{label}</small>
      {complete && <CheckCircle2 size={14} />}
    </div>
  );
}

function DocumentUploadCard({
  canUpload,
  definition,
  document,
  precheck,
  onPrecheck,
  onUpload,
  uploading
}: {
  canUpload: boolean;
  definition: (typeof documentDefinitions)[number];
  document?: ApplicationDocument;
  precheck?: DocumentPrecheckState;
  onPrecheck: (result: DocumentPrecheckState | null) => void;
  onUpload: (file: File) => Promise<void>;
  uploading: boolean;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [prechecking, setPrechecking] = useState(false);
  const rejected = document?.verification_status === 'rejected';

  async function validateAndUpload(file?: File) {
    if (!file || prechecking || uploading) return;
    setLocalError(null);
    setDone(false);
    onPrecheck(null);
    const photoOnly = definition.type === 'passport_photo';
    const allowed = photoOnly
      ? ['image/jpeg', 'image/png']
      : ['application/pdf', 'image/jpeg', 'image/png'];
    if (!allowed.includes(file.type)) {
      setLocalError(photoOnly ? 'Choose a JPG or PNG image.' : 'Choose a PDF, JPG or PNG file.');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setLocalError('Files must be 10 MB or smaller.');
      return;
    }
    setPrechecking(true);
    onPrecheck({ status: 'checking', details: [] });
    try {
      const result = await precheckDocument(file, definition.type);
      onPrecheck(result);
      await onUpload(file);
      setDone(true);
    } catch (error: unknown) {
      onPrecheck(null);
      setLocalError(error instanceof Error ? error.message : 'Upload failed. Please try again.');
    } finally {
      setPrechecking(false);
    }
  }

  function onFileChange(event: ChangeEvent<HTMLInputElement>) {
    void validateAndUpload(event.target.files?.[0]);
    event.target.value = '';
  }

  function onDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setDragging(false);
    void validateAndUpload(event.dataTransfer.files[0]);
  }

  const statusLabel = document?.verification_status === 'verified'
    ? 'Verified'
    : document?.verification_status === 'rejected'
      ? 'Needs attention'
      : document
        ? 'Uploaded'
        : 'Required';

  return (
    <div
      className={`document-upload-card ${rejected ? 'document-rejected' : ''} ${dragging ? 'is-dragging' : ''}`}
      onDragEnter={(event) => { event.preventDefault(); setDragging(true); }}
      onDragLeave={(event) => { event.preventDefault(); setDragging(false); }}
      onDragOver={(event) => event.preventDefault()}
      onDrop={onDrop}
    >
      <div className={`document-type-icon ${rejected ? 'rejected' : document?.verification_status === 'verified' ? 'verified' : ''}`}>
        {rejected ? <CircleAlert size={18} /> : document?.verification_status === 'verified' ? <CheckCircle2 size={18} /> : <FileText size={18} />}
      </div>
      <div className="document-copy">
        <div className="document-title-row"><strong>{definition.label}</strong><span className={`document-status ${rejected ? 'rejected' : document?.verification_status || 'missing'}`}>{statusLabel}</span></div>
        {document?.remarks && <p className="document-remark">{document.remarks}</p>}
        {!document?.remarks && <p>{definition.hint} · Up to 10 MB</p>}
        {localError && <p className="upload-error" role="alert">{localError}</p>}
        {done && <p className="upload-success"><CheckCircle2 size={13} /> Upload complete</p>}
        {prechecking && <p className="precheck-inline is-loading"><span className="small-spinner" /> Running local pre-check…</p>}
        {precheck?.status === 'checking' && !prechecking && <p className="precheck-inline is-loading"><span className="small-spinner" /> Running local pre-check…</p>}
        {precheck && precheck.status !== 'checking' && !prechecking && (
          <div className={`precheck-inline ${precheck.status}`} role="status">
            {precheck.status === 'passed' ? <CheckCircle2 size={14} /> : <CircleAlert size={14} />}
            <span>
              <strong>{precheck.status === 'passed' ? 'Pre-Check Passed' : 'Warning: Low Clarity / Check File'}</strong>
              <small>{precheck.details.join(' ')}</small>
            </span>
          </div>
        )}
      </div>
      {canUpload ? (
        <div className="upload-button-wrap">
          <input
            accept={definition.accept}
            className="visually-hidden"
            onChange={onFileChange}
            ref={inputRef}
            type="file"
          />
          <button className={`button ${rejected ? 'button-alert' : 'button-outline'} upload-action`} disabled={uploading || prechecking} onClick={() => inputRef.current?.click()} type="button">
            {uploading || prechecking ? <span className="small-spinner" /> : rejected ? <Upload size={15} /> : document ? <Upload size={15} /> : <CloudUpload size={15} />}
            {prechecking ? 'Checking' : uploading ? 'Uploading' : rejected ? 'Re-upload' : document ? 'Replace' : 'Choose file'}
          </button>
          <span className="drop-hint">or drop file</span>
        </div>
      ) : (
        <div className="document-locked"><LockKeyhole size={14} /><span>{document?.verification_status === 'verified' ? 'Looks good' : 'Unavailable'}</span></div>
      )}
    </div>
  );
}

function GraduationIcon() {
  return <GraduationCap size={19} />;
}

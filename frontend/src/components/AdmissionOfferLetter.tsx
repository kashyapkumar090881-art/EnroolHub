import { useEffect } from 'react';
import { CheckCircle2, GraduationCap, Printer, X } from 'lucide-react';
import type { Application, User } from '../lib/types';

interface AdmissionOfferLetterProps {
  application: Application;
  department?: string;
  programName: string;
  user: User;
  onClose: () => void;
}

export default function AdmissionOfferLetter({
  application,
  department,
  programName,
  user,
  onClose
}: AdmissionOfferLetterProps) {
  const personal = application.personal_details_json;
  const studentName = personal.full_name || user.name;
  const decisionDate = new Date(application.updated_at);
  const issuedTimestamp = new Intl.DateTimeFormat(undefined, {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    timeZoneName: 'short'
  }).format(decisionDate);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  return (
    <div className="offer-letter-modal" role="presentation" onMouseDown={(event) => {
      if (event.target === event.currentTarget) onClose();
    }}>
      <section className="offer-letter-dialog" role="dialog" aria-modal="true" aria-labelledby="offer-letter-title">
        <div className="offer-letter-toolbar">
          <div><CheckCircle2 size={17} /><span>Your provisional offer is ready</span></div>
          <div>
            <button className="offer-letter-print-button" type="button" onClick={() => window.print()}><Printer size={15} /> Print / Save as PDF</button>
            <button className="offer-letter-close" type="button" onClick={onClose} aria-label="Close offer letter"><X size={18} /></button>
          </div>
        </div>
        <article className="offer-letter-sheet">
          <header className="offer-letter-brand">
            <span className="offer-letter-mark"><GraduationCap size={24} /></span>
            <span><strong>ENROLLHUB</strong><small>ADMISSIONS OFFICE</small></span>
            <span className="offer-letter-document-label">PROVISIONAL<br />ADMISSION OFFER</span>
          </header>
          <div className="offer-letter-rule" />
          <div className="offer-letter-date">Issued {issuedTimestamp}</div>
          <p className="offer-letter-kicker">APPLICATION #{application.id}</p>
          <h1 id="offer-letter-title">A place for your next chapter.</h1>
          <p className="offer-letter-greeting">Dear {studentName},</p>
          <p className="offer-letter-copy">
            We are pleased to offer you provisional admission to <strong>{programName}</strong>
            {department ? <> in the <strong>{department}</strong></> : null}. Your application has been approved by the admissions team.
          </p>
          <div className="offer-letter-details">
            <div><small>STUDENT</small><strong>{studentName}</strong></div>
            <div><small>EMAIL</small><strong>{user.email}</strong></div>
            <div><small>PROGRAM</small><strong>{programName}</strong></div>
            {department && <div><small>DEPARTMENT</small><strong>{department}</strong></div>}
            <div><small>APPLICATION ID</small><strong>#{application.id}</strong></div>
            <div><small>DECISION TIMESTAMP</small><strong>{issuedTimestamp}</strong></div>
          </div>
          <p className="offer-letter-copy offer-letter-conditions">
            This provisional offer is subject to completion of enrollment formalities and confirmation of original credentials at registration. Please keep this letter with your admission records.
          </p>
          <p className="offer-letter-closing">We look forward to welcoming you to EnrollHub.</p>
          <div className="offer-letter-signature">
            <span className="offer-letter-signature-mark">EnrollHub</span>
            <strong>Office of Admissions</strong>
            <small>EnrollHub Admissions</small>
          </div>
          <footer className="offer-letter-footer">
            <span>EnrollHub Admissions · Thoughtful admissions, made simple.</span>
            <span>Provisional offer · Application #{application.id}</span>
          </footer>
        </article>
      </section>
    </div>
  );
}

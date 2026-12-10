import { ArrowUpRight, BadgeCheck, BookOpen, CheckCircle2, GraduationCap, UsersRound } from 'lucide-react';
import type { Program } from '../lib/types';

interface ProgramCardProps {
  program: Program;
  percentage?: number;
  existingStatus?: string;
  onChoose: (program: Program) => void;
}

export default function ProgramCard({ program, percentage, existingStatus, onChoose }: ProgramCardProps) {
  const meetsEligibility = percentage !== undefined && percentage >= Number(program.min_percentage);
  const seatsOpen = Number(program.available_seats) > 0;
  const label = existingStatus
    ? existingStatus.replaceAll('_', ' ')
    : 'Explore program';

  return (
    <article className="program-card">
      <div className="program-card-top">
        <span className="program-icon"><BookOpen size={19} /></span>
        <span className={`seat-label ${seatsOpen ? '' : 'seat-full'}`}>
          <span /> {seatsOpen ? `${program.available_seats} seats left` : 'Currently full'}
        </span>
      </div>
      <h3>{program.name}</h3>
      <p className="program-department">{program.department}</p>
      <div className="program-rule" />
      <div className="program-facts">
        <div>
          <span className="fact-icon"><GraduationCap size={15} /></span>
          <span><small>Minimum score</small><strong>{Number(program.min_percentage)}%</strong></span>
        </div>
        <div>
          <span className="fact-icon fact-icon-blue"><UsersRound size={15} /></span>
          <span><small>Class size</small><strong>{program.total_seats} seats</strong></span>
        </div>
      </div>
      {percentage !== undefined && (
        <div className={`eligibility-note ${meetsEligibility ? 'eligible' : 'not-eligible'}`}>
          {meetsEligibility ? <CheckCircle2 size={14} /> : <BadgeCheck size={14} />}
          {meetsEligibility
            ? `Your ${percentage}% meets the entry requirement`
            : `You need ${Number(program.min_percentage)}% to qualify`}
        </div>
      )}
      <button className="program-action" onClick={() => onChoose(program)} type="button">
        <span>{label}</span><ArrowUpRight size={17} />
      </button>
    </article>
  );
}

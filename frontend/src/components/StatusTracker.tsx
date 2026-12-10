import { Check, Circle, FileCheck2, Flag, Hourglass, RotateCcw, Send } from 'lucide-react';
import type { ApplicationStatus } from '../lib/types';

const stages = [
  { key: 'draft', label: 'Draft', icon: FileCheck2 },
  { key: 'submitted', label: 'Submitted', icon: Send },
  { key: 'under_review', label: 'Under review', icon: Hourglass },
  { key: 'action_required', label: 'Action required', icon: RotateCcw },
  { key: 'decision', label: 'Decision', icon: Flag }
];

const finalStatuses = ['approved', 'waitlisted', 'rejected'];

interface StatusTrackerProps {
  status?: ApplicationStatus;
  compact?: boolean;
}

export default function StatusTracker({ status, compact = false }: StatusTrackerProps) {
  const activeIndex = status
    ? finalStatuses.includes(status)
      ? 4
      : stages.findIndex((stage) => stage.key === status)
    : -1;
  const decisionLabel = status === 'approved'
    ? 'Approved'
    : status === 'waitlisted'
      ? 'Waitlisted'
      : status === 'rejected'
      ? 'Rejected'
        : 'Decision';
  const actionIndex = status === 'action_required' ? 3 : -1;

  return (
    <div className={`status-tracker ${compact ? 'status-tracker-compact' : ''}`}>
      {stages.map((stage, index) => {
        const Icon = stage.icon;
        const isCurrent = index === activeIndex;
        const isComplete = index < activeIndex;
        const isAction = index === actionIndex;
        const label = stage.key === 'decision' ? decisionLabel : stage.label;
        return (
          <div
            className={`tracker-step ${isCurrent ? 'is-current' : ''} ${isComplete ? 'is-complete' : ''} ${isAction ? 'is-attention' : ''}`}
            key={stage.key}
          >
            <div className="tracker-node">
              {isComplete ? <Check size={14} strokeWidth={2.6} /> : <Icon size={14} strokeWidth={1.9} />}
            </div>
            <span className="tracker-label">{label}</span>
            {index < stages.length - 1 && <span className={`tracker-connector ${index < activeIndex ? 'connector-complete' : ''}`} />}
          </div>
        );
      })}
      {!status && <span className="tracker-empty"><Circle size={12} /> Choose a program to begin.</span>}
    </div>
  );
}

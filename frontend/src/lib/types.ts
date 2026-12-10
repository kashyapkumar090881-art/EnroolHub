export type UserRole = 'student' | 'reviewer' | 'admin';
export type ApplicationStatus =
  | 'draft'
  | 'submitted'
  | 'under_review'
  | 'action_required'
  | 'approved'
  | 'rejected'
  | 'waitlisted';
export type VerificationStatus = 'pending' | 'verified' | 'rejected';
export type DocumentType =
  | 'id_proof'
  | 'grade_10_marksheet'
  | 'grade_12_marksheet'
  | 'passport_photo';

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  created_at?: string;
}

export interface Program {
  id: string | number;
  name: string;
  department: string;
  total_seats: number;
  available_seats: number;
  min_percentage: number;
}

export interface ApplicationDocument {
  id: string | number;
  doc_type: DocumentType;
  verification_status: VerificationStatus;
  remarks: string | null;
  verified_at?: string | null;
}

export interface PersonalDetails {
  full_name: string;
  date_of_birth: string;
  phone: string;
  address: string;
}

export interface AcademicDetails {
  school: string;
  board: string;
  graduation_year: number | '';
  percentage: number | '';
}

export interface Application {
  id: string | number;
  student_id?: string | number;
  program_id: string | number;
  program_name?: string;
  department?: string;
  status: ApplicationStatus;
  personal_details_json: Partial<PersonalDetails>;
  academic_details_json: Partial<AcademicDetails>;
  reviewer_notes?: string | null;
  submitted_at?: string | null;
  updated_at: string;
  documents?: ApplicationDocument[];
}

export interface LoginResponse {
  user: User;
  access_token: string;
}

export interface ApplicationDraftResponse {
  application: Pick<Application, 'id' | 'program_id' | 'status'> & Partial<Application>;
}

export interface ProgramListResponse {
  programs: Program[];
}

export interface ApplicationListResponse {
  applications: Application[];
}

export interface ReviewApplication extends Application {
  student_name: string;
  student_email: string;
}

export interface AnalyticsSummary {
  total_applications: number;
  counts_by_status: Record<ApplicationStatus, number>;
  seat_occupancy: (Program & {
    occupied_seats: number;
    approved_applications: number;
    occupancy_percentage: number;
  })[];
}

export const documentDefinitions: {
  type: DocumentType;
  label: string;
  shortLabel: string;
  accept: string;
  hint: string;
}[] = [
  {
    type: 'id_proof',
    label: 'Government ID proof',
    shortLabel: 'ID proof',
    accept: '.pdf,.jpg,.jpeg,.png',
    hint: 'Passport, Aadhaar or other government-issued ID'
  },
  {
    type: 'grade_10_marksheet',
    label: '10th marksheet',
    shortLabel: '10th marksheet',
    accept: '.pdf,.jpg,.jpeg,.png',
    hint: 'Final marksheet or certificate'
  },
  {
    type: 'grade_12_marksheet',
    label: '12th marksheet',
    shortLabel: '12th marksheet',
    accept: '.pdf,.jpg,.jpeg,.png',
    hint: 'Final marksheet or predicted grades'
  },
  {
    type: 'passport_photo',
    label: 'Passport photo',
    shortLabel: 'Photo',
    accept: '.jpg,.jpeg,.png,image/jpeg,image/png',
    hint: 'Recent colour photo · JPG or PNG'
  }
];

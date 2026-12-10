PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS database_metadata (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    email TEXT NOT NULL,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL CHECK (role IN ('student', 'reviewer', 'admin')),
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE UNIQUE INDEX IF NOT EXISTS users_email_lower_uq
    ON users (LOWER(email));
CREATE INDEX IF NOT EXISTS users_role_idx
    ON users (role);

CREATE TABLE IF NOT EXISTS programs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    department TEXT NOT NULL,
    total_seats INTEGER NOT NULL CHECK (total_seats >= 0),
    available_seats INTEGER NOT NULL CHECK (
        available_seats >= 0 AND available_seats <= total_seats
    ),
    min_percentage REAL NOT NULL CHECK (min_percentage >= 0 AND min_percentage <= 100),
    CONSTRAINT programs_name_department_uq UNIQUE (name, department)
);

CREATE INDEX IF NOT EXISTS programs_department_idx
    ON programs (department);

CREATE TABLE IF NOT EXISTS applications (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    student_id INTEGER NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    program_id INTEGER NOT NULL REFERENCES programs(id) ON DELETE RESTRICT,
    status TEXT NOT NULL CHECK (
        status IN (
            'draft',
            'submitted',
            'under_review',
            'action_required',
            'approved',
            'rejected',
            'waitlisted'
        )
    ),
    personal_details_json TEXT NOT NULL DEFAULT '{}' CHECK (json_valid(personal_details_json)),
    academic_details_json TEXT NOT NULL DEFAULT '{}' CHECK (json_valid(academic_details_json)),
    reviewer_notes TEXT,
    submitted_at TEXT,
    updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    CONSTRAINT applications_student_program_uq UNIQUE (student_id, program_id)
);

CREATE INDEX IF NOT EXISTS applications_student_idx
    ON applications (student_id);
CREATE INDEX IF NOT EXISTS applications_program_status_idx
    ON applications (program_id, status);
CREATE INDEX IF NOT EXISTS applications_status_idx
    ON applications (status);
CREATE INDEX IF NOT EXISTS applications_submitted_at_idx
    ON applications (submitted_at DESC);

CREATE TABLE IF NOT EXISTS application_documents (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    application_id INTEGER NOT NULL REFERENCES applications(id) ON DELETE CASCADE,
    doc_type TEXT NOT NULL,
    file_path TEXT NOT NULL,
    verification_status TEXT NOT NULL DEFAULT 'pending' CHECK (
        verification_status IN ('pending', 'verified', 'rejected')
    ),
    remarks TEXT,
    verified_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
    verified_at TEXT,
    CONSTRAINT application_documents_app_type_uq UNIQUE (application_id, doc_type)
);

CREATE INDEX IF NOT EXISTS application_documents_application_status_idx
    ON application_documents (application_id, verification_status);
CREATE INDEX IF NOT EXISTS application_documents_verified_by_idx
    ON application_documents (verified_by);

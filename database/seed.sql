-- Demo-only credentials: every account uses the password "password".
-- The bcrypt hash below is for that password; replace it before deployment.

INSERT INTO users (name, email, password_hash, role)
VALUES
    ('System Administrator', 'admin@admissions.example.com', '$2b$10$Pq/nONpP7iNqr8.o0yGvJe6dye6gelGk1zrqGsL.WS3UXU2P4pQzW', 'admin'),
    ('Meera Nair', 'meera.reviewer@admissions.example.com', '$2b$10$Pq/nONpP7iNqr8.o0yGvJe6dye6gelGk1zrqGsL.WS3UXU2P4pQzW', 'reviewer'),
    ('Arjun Rao', 'arjun.reviewer@admissions.example.com', '$2b$10$Pq/nONpP7iNqr8.o0yGvJe6dye6gelGk1zrqGsL.WS3UXU2P4pQzW', 'reviewer'),
    ('Aarav Sharma', 'aarav.sharma@student.example.com', '$2b$10$Pq/nONpP7iNqr8.o0yGvJe6dye6gelGk1zrqGsL.WS3UXU2P4pQzW', 'student'),
    ('Diya Iyer', 'diya.iyer@student.example.com', '$2b$10$Pq/nONpP7iNqr8.o0yGvJe6dye6gelGk1zrqGsL.WS3UXU2P4pQzW', 'student'),
    ('Kabir Menon', 'kabir.menon@student.example.com', '$2b$10$Pq/nONpP7iNqr8.o0yGvJe6dye6gelGk1zrqGsL.WS3UXU2P4pQzW', 'student'),
    ('Ananya Reddy', 'ananya.reddy@student.example.com', '$2b$10$Pq/nONpP7iNqr8.o0yGvJe6dye6gelGk1zrqGsL.WS3UXU2P4pQzW', 'student'),
    ('Ishaan Kapoor', 'ishaan.kapoor@student.example.com', '$2b$10$Pq/nONpP7iNqr8.o0yGvJe6dye6gelGk1zrqGsL.WS3UXU2P4pQzW', 'student'),
    ('Sana Ahmed', 'sana.ahmed@student.example.com', '$2b$10$Pq/nONpP7iNqr8.o0yGvJe6dye6gelGk1zrqGsL.WS3UXU2P4pQzW', 'student')
ON CONFLICT DO UPDATE
SET name = excluded.name,
    password_hash = excluded.password_hash,
    role = excluded.role;

INSERT INTO programs (name, department, total_seats, available_seats, min_percentage)
VALUES
    ('BSc Computer Science', 'Computer Science', 120, 120, 60.00),
    ('BBA', 'Business Administration', 80, 80, 55.00),
    ('BSc Data Science', 'Computer Science', 60, 59, 65.00),
    ('BCom', 'Commerce', 100, 100, 50.00)
ON CONFLICT (name, department) DO UPDATE
SET total_seats = excluded.total_seats,
    available_seats = excluded.available_seats,
    min_percentage = excluded.min_percentage;

WITH sample (
    student_email,
    program_name,
    status,
    personal_details_json,
    academic_details_json,
    reviewer_notes,
    submitted_at
) AS (
    VALUES
        (
            'aarav.sharma@student.example.com',
            'BSc Computer Science',
            'submitted',
            '{"full_name":"Aarav Sharma","date_of_birth":"2007-02-14","phone":"+91-9876501001","address":"Indiranagar, Bengaluru, Karnataka"}',
            '{"school":"National Public School","board":"CBSE","graduation_year":2025,"percentage":88.40}',
            NULL,
            strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-5 days')
        ),
        (
            'diya.iyer@student.example.com',
            'BBA',
            'under_review',
            '{"full_name":"Diya Iyer","date_of_birth":"2006-11-03","phone":"+91-9876501002","address":"Mylapore, Chennai, Tamil Nadu"}',
            '{"school":"Vidya Mandir Senior Secondary School","board":"CBSE","graduation_year":2025,"percentage":84.20}',
            NULL,
            strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-8 days')
        ),
        (
            'kabir.menon@student.example.com',
            'BSc Data Science',
            'action_required',
            '{"full_name":"Kabir Menon","date_of_birth":"2007-06-22","phone":"+91-9876501003","address":"Kakkanad, Kochi, Kerala"}',
            '{"school":"Rajagiri Public School","board":"CBSE","graduation_year":2025,"percentage":79.60}',
            'Please upload a clearer copy of the Grade 12 marksheet.',
            strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-10 days')
        ),
        (
            'ananya.reddy@student.example.com',
            'BSc Data Science',
            'approved',
            '{"full_name":"Ananya Reddy","date_of_birth":"2006-09-17","phone":"+91-9876501004","address":"Gachibowli, Hyderabad, Telangana"}',
            '{"school":"Oakridge International School","board":"CBSE","graduation_year":2025,"percentage":93.10}',
            'Meets eligibility requirements; documents verified.',
            strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-14 days')
        ),
        (
            'ishaan.kapoor@student.example.com',
            'BCom',
            'rejected',
            '{"full_name":"Ishaan Kapoor","date_of_birth":"2007-01-08","phone":"+91-9876501005","address":"Civil Lines, Jaipur, Rajasthan"}',
            '{"school":"St. Xavier''s Senior Secondary School","board":"RBSE","graduation_year":2025,"percentage":47.80}',
            'Does not meet the minimum percentage requirement for this program.',
            strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-12 days')
        ),
        (
            'sana.ahmed@student.example.com',
            'BBA',
            'waitlisted',
            '{"full_name":"Sana Ahmed","date_of_birth":"2006-12-29","phone":"+91-9876501006","address":"Park Circus, Kolkata, West Bengal"}',
            '{"school":"Modern High School for Girls","board":"ISC","graduation_year":2025,"percentage":86.70}',
            'Eligible applicant; placed on the waitlist pending seat availability.',
            strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-7 days')
        )
)
INSERT INTO applications (
    student_id,
    program_id,
    status,
    personal_details_json,
    academic_details_json,
    reviewer_notes,
    submitted_at,
    updated_at
)
SELECT
    student.id,
    program.id,
    sample.status,
    sample.personal_details_json,
    sample.academic_details_json,
    sample.reviewer_notes,
    sample.submitted_at,
    strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
FROM sample
JOIN users AS student ON LOWER(student.email) = sample.student_email
JOIN programs AS program ON program.name = sample.program_name
WHERE student.role = 'student'
ON CONFLICT (student_id, program_id) DO UPDATE
SET status = excluded.status,
    personal_details_json = excluded.personal_details_json,
    academic_details_json = excluded.academic_details_json,
    reviewer_notes = excluded.reviewer_notes,
    submitted_at = excluded.submitted_at,
    updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now');

WITH sample (
    student_email,
    program_name,
    doc_type,
    file_path,
    verification_status,
    remarks,
    reviewer_email,
    verified_at
) AS (
    VALUES
        ('aarav.sharma@student.example.com', 'BSc Computer Science', 'grade_10_marksheet', '/uploads/demo/aarav-grade-10.pdf', 'pending', NULL, NULL, NULL),
        ('aarav.sharma@student.example.com', 'BSc Computer Science', 'grade_12_marksheet', '/uploads/demo/aarav-grade-12.pdf', 'pending', NULL, NULL, NULL),
        ('diya.iyer@student.example.com', 'BBA', 'grade_12_marksheet', '/uploads/demo/diya-grade-12.pdf', 'verified', 'Name and marks are legible.', 'meera.reviewer@admissions.example.com', strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-2 days')),
        ('kabir.menon@student.example.com', 'BSc Data Science', 'grade_12_marksheet', '/uploads/demo/kabir-grade-12-blurry.pdf', 'rejected', 'Image is too blurry to verify.', 'arjun.reviewer@admissions.example.com', strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-1 day')),
        ('ananya.reddy@student.example.com', 'BSc Data Science', 'grade_12_marksheet', '/uploads/demo/ananya-grade-12.pdf', 'verified', 'Verified against application details.', 'meera.reviewer@admissions.example.com', strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-3 days')),
        ('ishaan.kapoor@student.example.com', 'BCom', 'grade_12_marksheet', '/uploads/demo/ishaan-grade-12.pdf', 'verified', 'Marks verified; eligibility threshold not met.', 'arjun.reviewer@admissions.example.com', strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-2 days')),
        ('sana.ahmed@student.example.com', 'BBA', 'grade_12_marksheet', '/uploads/demo/sana-grade-12.pdf', 'verified', 'Verified and complete.', 'meera.reviewer@admissions.example.com', strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-1 day'))
)
INSERT INTO application_documents (
    application_id,
    doc_type,
    file_path,
    verification_status,
    remarks,
    verified_by,
    verified_at
)
SELECT
    application.id,
    sample.doc_type,
    sample.file_path,
    sample.verification_status,
    sample.remarks,
    reviewer.id,
    sample.verified_at
FROM sample
JOIN users AS student ON LOWER(student.email) = sample.student_email
JOIN programs AS program ON program.name = sample.program_name
JOIN applications AS application
    ON application.student_id = student.id AND application.program_id = program.id
LEFT JOIN users AS reviewer ON LOWER(reviewer.email) = sample.reviewer_email
WHERE student.role = 'student'
ON CONFLICT (application_id, doc_type) DO UPDATE
SET file_path = excluded.file_path,
    verification_status = excluded.verification_status,
    remarks = excluded.remarks,
    verified_by = excluded.verified_by,
    verified_at = excluded.verified_at;

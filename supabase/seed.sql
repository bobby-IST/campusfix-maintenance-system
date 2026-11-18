-- ====================================================================
-- College Maintenance Complaint and Tracking System
-- Demo Seed Script (Optional for testing Supabase database)
-- ====================================================================

-- 1. Insert Sample Profiles (These match the demo accounts)
-- Note: Replace with actual auth.users UUIDs once users sign up via Supabase Auth
INSERT INTO public.profiles (id, email, full_name, role, department, phone, student_id, employee_id)
VALUES
    ('a0000000-0000-0000-0000-000000000001', 'aarav.sharma@college.edu', 'Aarav Sharma', 'student', 'Computer Science & Engineering', '+91 98765 43210', 'CS2023-042', NULL),
    ('a0000000-0000-0000-0000-000000000002', 'priya.patel@college.edu', 'Priya Patel', 'student', 'Electronics & Communication', '+91 98123 45678', 'EC2023-118', NULL),
    ('b0000000-0000-0000-0000-000000000001', 'suresh.nair@staff.college.edu', 'Suresh Nair', 'staff', 'Plumbing & Sanitation', '+91 98456 78901', NULL, 'EMP-PLUMB-02'),
    ('b0000000-0000-0000-0000-000000000002', 'ramesh.kumar@staff.college.edu', 'Ramesh Kumar', 'staff', 'Electrical Maintenance', '+91 98345 67890', NULL, 'EMP-ELEC-04'),
    ('c0000000-0000-0000-0000-000000000001', 'ananya.sen@college.edu', 'Dr. Ananya Sen', 'admin', 'Campus Estate & Facility Management', '+91 99000 11223', NULL, 'ADM-EST-01')
ON CONFLICT (id) DO NOTHING;

-- 2. Insert Sample Complaints
INSERT INTO public.complaints (
    id,
    ticket_number,
    student_id,
    title,
    description,
    category,
    priority,
    status,
    building,
    block,
    floor,
    room_number,
    image_urls,
    ai_suggested_category,
    ai_suggested_priority,
    ai_summary,
    assigned_to
)
VALUES
    (
        'd0000000-0000-0000-0000-000000000001',
        'CMP-2026-101',
        'a0000000-0000-0000-0000-000000000001',
        'Water pipe rupture causing corridor flooding',
        'A primary washroom pipe has cracked and high pressure water is spilling across the corridor outside Lab 4. Floor is extremely slippery.',
        'plumbing',
        'high',
        'in_progress',
        'Dr. APJ Abdul Kalam Block',
        'Block B',
        '2nd Floor',
        'Washroom Near Lab 4',
        ARRAY['https://images.unsplash.com/photo-1584622650111-993a426fbf0a?auto=format&fit=crop&w=600&q=80'],
        'plumbing',
        'high',
        'High pressure pipe rupture creating hazardous corridor flooding near Lab 4.',
        'b0000000-0000-0000-0000-000000000001'
    ),
    (
        'd0000000-0000-0000-0000-000000000002',
        'CMP-2026-102',
        'a0000000-0000-0000-0000-000000000002',
        'Sparks emitting from distribution switchboard',
        'Wall switchboard on the eastern wall of Computer Lab 3 started sparking and emitting a pungent burning plastic smell.',
        'electrical',
        'critical',
        'in_progress',
        'Sir CV Raman Tech Center',
        'Block A',
        '3rd Floor',
        'Room 304 (Lab 3)',
        ARRAY['https://images.unsplash.com/photo-1544717305-2782549b5136?auto=format&fit=crop&w=600&q=80'],
        'electrical',
        'critical',
        'Electrical arc sparking and burning odor in computer lab switchboard under load.',
        'b0000000-0000-0000-0000-000000000002'
    )
ON CONFLICT (id) DO NOTHING;

-- 3. Insert Complaint Updates
INSERT INTO public.complaint_updates (
    complaint_id,
    user_id,
    previous_status,
    new_status,
    remarks,
    is_internal
)
VALUES
    (
        'd0000000-0000-0000-0000-000000000001',
        'a0000000-0000-0000-0000-000000000001',
        'pending',
        'pending',
        'Complaint registered with photo evidence.',
        false
    ),
    (
        'd0000000-0000-0000-0000-000000000001',
        'b0000000-0000-0000-0000-000000000001',
        'pending',
        'in_progress',
        'Arrived at site. Isolated main floor water supply valve. Procuring compression coupling.',
        false
    );


-- ====================================================================
-- College Maintenance Complaint and Tracking System
-- Comprehensive Supabase PostgreSQL Schema, RLS & Storage Configuration
-- ====================================================================

-- 1. EXTENSIONS
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 2. ENUMS
DO $$ BEGIN
    CREATE TYPE user_role AS ENUM ('student', 'staff', 'admin');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    CREATE TYPE complaint_category AS ENUM (
        'electrical',
        'plumbing',
        'furniture',
        'cleaning',
        'internet',
        'classroom_equipment',
        'other'
    );
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    CREATE TYPE complaint_priority AS ENUM ('low', 'medium', 'high', 'critical');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    CREATE TYPE complaint_status AS ENUM (
        'pending',
        'assigned',
        'in_progress',
        'resolved',
        'closed'
    );
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

-- 3. SEQUENCES
CREATE SEQUENCE IF NOT EXISTS complaint_ticket_seq START WITH 101;

-- 4. TABLES

-- Table 1: profiles (Linked to auth.users)
CREATE TABLE IF NOT EXISTS public.profiles (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    email TEXT NOT NULL UNIQUE,
    full_name TEXT NOT NULL,
    role user_role NOT NULL DEFAULT 'student',
    department TEXT DEFAULT 'General',
    phone TEXT,
    student_id TEXT,
    employee_id TEXT,
    avatar_url TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Table 2: complaints
CREATE TABLE IF NOT EXISTS public.complaints (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    ticket_number TEXT NOT NULL UNIQUE,
    student_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    description TEXT NOT NULL,
    category complaint_category NOT NULL DEFAULT 'other',
    priority complaint_priority NOT NULL DEFAULT 'medium',
    status complaint_status NOT NULL DEFAULT 'pending',
    building TEXT NOT NULL,
    block TEXT NOT NULL,
    floor TEXT NOT NULL,
    room_number TEXT NOT NULL,
    image_urls TEXT[] DEFAULT '{}',
    ai_suggested_category TEXT,
    ai_suggested_priority TEXT,
    ai_summary TEXT,
    ai_suggested_actions JSONB DEFAULT '[]'::jsonb,
    assigned_to UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    resolved_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Table 3: complaint_assignments
CREATE TABLE IF NOT EXISTS public.complaint_assignments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    complaint_id UUID NOT NULL REFERENCES public.complaints(id) ON DELETE CASCADE,
    staff_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    assigned_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    notes TEXT,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    assigned_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Table 4: complaint_updates (Audit timeline and diagnostic remarks)
CREATE TABLE IF NOT EXISTS public.complaint_updates (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    complaint_id UUID NOT NULL REFERENCES public.complaints(id) ON DELETE CASCADE,
    user_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    previous_status complaint_status NOT NULL,
    new_status complaint_status NOT NULL,
    remarks TEXT NOT NULL,
    is_internal BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Table 5: notifications
CREATE TABLE IF NOT EXISTS public.notifications (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    complaint_id UUID REFERENCES public.complaints(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    message TEXT NOT NULL,
    is_read BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Table 6: api_keys (For external college systems & IoT)
CREATE TABLE IF NOT EXISTS public.api_keys (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL,
    key_hash TEXT NOT NULL UNIQUE,
    key_prefix TEXT NOT NULL,
    created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    last_used_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Table 7: webhook_subscriptions
CREATE TABLE IF NOT EXISTS public.webhook_subscriptions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    url TEXT NOT NULL,
    secret TEXT NOT NULL,
    event_types TEXT[] NOT NULL DEFAULT '{"complaint.created", "complaint.status_updated", "complaint.resolved"}',
    created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Table 8: webhook_logs
CREATE TABLE IF NOT EXISTS public.webhook_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    webhook_id UUID NOT NULL REFERENCES public.webhook_subscriptions(id) ON DELETE CASCADE,
    event TEXT NOT NULL,
    payload JSONB NOT NULL,
    response_status INTEGER,
    response_body TEXT,
    error_message TEXT,
    dispatched_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. AUTOMATIC TICKET NUMBER TRIGGER
CREATE OR REPLACE FUNCTION public.set_complaint_ticket_number()
RETURNS TRIGGER AS $$
BEGIN
    IF NEW.ticket_number IS NULL OR NEW.ticket_number = '' THEN
        NEW.ticket_number := 'CMP-' || TO_CHAR(NOW(), 'YYYY') || '-' || LPAD(NEXTVAL('public.complaint_ticket_seq')::TEXT, 4, '0');
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trigger_set_complaint_ticket_number ON public.complaints;
CREATE TRIGGER trigger_set_complaint_ticket_number
    BEFORE INSERT ON public.complaints
    FOR EACH ROW
    EXECUTE FUNCTION public.set_complaint_ticket_number();

-- 6. AUTOMATIC AUTH PROFILE CREATION TRIGGER
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
    INSERT INTO public.profiles (id, email, full_name, role, department, student_id)
    VALUES (
        NEW.id,
        NEW.email,
        COALESCE(NEW.raw_user_meta_data->>'full_name', 'Campus User'),
        COALESCE((NEW.raw_user_meta_data->>'role')::user_role, 'student'::user_role),
        COALESCE(NEW.raw_user_meta_data->>'department', 'General'),
        NEW.raw_user_meta_data->>'student_id'
    )
    ON CONFLICT (id) DO UPDATE SET
        full_name = EXCLUDED.full_name,
        department = EXCLUDED.department,
        updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
    AFTER INSERT ON auth.users
    FOR EACH ROW
    EXECUTE FUNCTION public.handle_new_user();

-- 7. HELPER FUNCTIONS FOR ROW LEVEL SECURITY (RLS)
CREATE OR REPLACE FUNCTION public.current_user_role()
RETURNS user_role AS $$
    SELECT role FROM public.profiles WHERE id = auth.uid();
$$ LANGUAGE sql STABLE SECURITY DEFINER;

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN AS $$
    SELECT EXISTS (
        SELECT 1 FROM public.profiles
        WHERE id = auth.uid() AND role = 'admin'::user_role
    );
$$ LANGUAGE sql STABLE SECURITY DEFINER;

CREATE OR REPLACE FUNCTION public.is_staff_or_admin()
RETURNS BOOLEAN AS $$
    SELECT EXISTS (
        SELECT 1 FROM public.profiles
        WHERE id = auth.uid() AND role IN ('staff'::user_role, 'admin'::user_role)
    );
$$ LANGUAGE sql STABLE SECURITY DEFINER;

-- 8. ENABLE ROW LEVEL SECURITY
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.complaints ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.complaint_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.complaint_updates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.api_keys ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.webhook_subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.webhook_logs ENABLE ROW LEVEL SECURITY;

-- 9. RLS POLICIES

-- === PROFILES POLICIES ===
DROP POLICY IF EXISTS "Profiles are readable by authenticated users" ON public.profiles;
CREATE POLICY "Profiles are readable by authenticated users"
    ON public.profiles FOR SELECT
    TO authenticated
    USING (TRUE);

DROP POLICY IF EXISTS "Users can update their own profile" ON public.profiles;
CREATE POLICY "Users can update their own profile"
    ON public.profiles FOR UPDATE
    TO authenticated
    USING (id = auth.uid() OR public.is_admin());

-- === COMPLAINTS POLICIES ===
-- 1. Student can view their own complaints
-- 2. Staff can view assigned complaints (or unassigned in the maintenance pool)
-- 3. Admin can view all complaints
DROP POLICY IF EXISTS "Role-based complaint read policy" ON public.complaints;
CREATE POLICY "Role-based complaint read policy"
    ON public.complaints FOR SELECT
    TO authenticated
    USING (
        student_id = auth.uid()
        OR assigned_to = auth.uid()
        OR public.is_staff_or_admin()
    );

-- Students can insert complaints
DROP POLICY IF EXISTS "Students can create complaints" ON public.complaints;
CREATE POLICY "Students can create complaints"
    ON public.complaints FOR INSERT
    TO authenticated
    WITH CHECK (student_id = auth.uid() OR public.is_admin());

-- Staff & Admin can update complaints
DROP POLICY IF EXISTS "Staff and Admin can update complaints" ON public.complaints;
CREATE POLICY "Staff and Admin can update complaints"
    ON public.complaints FOR UPDATE
    TO authenticated
    USING (
        assigned_to = auth.uid()
        OR public.is_staff_or_admin()
    );

-- Only Admin can delete complaints
DROP POLICY IF EXISTS "Only admin can delete complaints" ON public.complaints;
CREATE POLICY "Only admin can delete complaints"
    ON public.complaints FOR DELETE
    TO authenticated
    USING (public.is_admin());

-- === COMPLAINT ASSIGNMENTS POLICIES ===
DROP POLICY IF EXISTS "Staff and admin can view assignments" ON public.complaint_assignments;
CREATE POLICY "Staff and admin can view assignments"
    ON public.complaint_assignments FOR SELECT
    TO authenticated
    USING (staff_id = auth.uid() OR public.is_admin());

DROP POLICY IF EXISTS "Only admin can assign complaints" ON public.complaint_assignments;
CREATE POLICY "Only admin can assign complaints"
    ON public.complaint_assignments FOR ALL
    TO authenticated
    USING (public.is_admin());

-- === COMPLAINT UPDATES POLICIES ===
-- Students see public remarks for their complaint; Staff and Admins see all
DROP POLICY IF EXISTS "Complaint updates read policy" ON public.complaint_updates;
CREATE POLICY "Complaint updates read policy"
    ON public.complaint_updates FOR SELECT
    TO authenticated
    USING (
        (NOT is_internal AND EXISTS (
            SELECT 1 FROM public.complaints c
            WHERE c.id = complaint_updates.complaint_id AND c.student_id = auth.uid()
        ))
        OR public.is_staff_or_admin()
    );

DROP POLICY IF EXISTS "Staff and Admin can insert updates" ON public.complaint_updates;
CREATE POLICY "Staff and Admin can insert updates"
    ON public.complaint_updates FOR INSERT
    TO authenticated
    WITH CHECK (
        public.is_staff_or_admin()
        OR EXISTS (
            SELECT 1 FROM public.complaints c
            WHERE c.id = complaint_updates.complaint_id AND c.student_id = auth.uid()
        )
    );

-- === NOTIFICATIONS POLICIES ===
DROP POLICY IF EXISTS "Users can view and manage their own notifications" ON public.notifications;
CREATE POLICY "Users can view and manage their own notifications"
    ON public.notifications FOR ALL
    TO authenticated
    USING (user_id = auth.uid())
    WITH CHECK (user_id = auth.uid());

-- === API KEYS & WEBHOOKS POLICIES (Admin Only) ===
DROP POLICY IF EXISTS "Admin full control on api_keys" ON public.api_keys;
CREATE POLICY "Admin full control on api_keys"
    ON public.api_keys FOR ALL
    TO authenticated
    USING (public.is_admin());

DROP POLICY IF EXISTS "Admin full control on webhooks" ON public.webhook_subscriptions;
CREATE POLICY "Admin full control on webhooks"
    ON public.webhook_subscriptions FOR ALL
    TO authenticated
    USING (public.is_admin());

DROP POLICY IF EXISTS "Admin full control on webhook_logs" ON public.webhook_logs;
CREATE POLICY "Admin full control on webhook_logs"
    ON public.webhook_logs FOR ALL
    TO authenticated
    USING (public.is_admin());

-- 10. STORAGE BUCKET CONFIGURATION (Complaint Images)
INSERT INTO storage.buckets (id, name, public)
VALUES ('complaint-images', 'complaint-images', true)
ON CONFLICT (id) DO UPDATE SET public = true;

-- Storage RLS
DROP POLICY IF EXISTS "Public can view complaint images" ON storage.objects;
CREATE POLICY "Public can view complaint images"
    ON storage.objects FOR SELECT
    USING (bucket_id = 'complaint-images');

DROP POLICY IF EXISTS "Authenticated users can upload complaint images" ON storage.objects;
CREATE POLICY "Authenticated users can upload complaint images"
    ON storage.objects FOR INSERT
    TO authenticated
    WITH CHECK (bucket_id = 'complaint-images');


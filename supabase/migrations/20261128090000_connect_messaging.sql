-- ZAWY-040 — CONNECT conversations and messages. Access is defined by
-- explicit participant relationships, never by a broad tenant-wide grant.

BEGIN;

CREATE TABLE IF NOT EXISTS public.conversations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  student_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  class_id UUID REFERENCES public.classes(id) ON DELETE SET NULL,
  topic TEXT NOT NULL,
  conversation_type TEXT NOT NULL DEFAULT 'parent_teacher'
    CHECK (conversation_type IN ('parent_teacher', 'specialist', 'class')),
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'archived')),
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.conversation_participants (
  conversation_id UUID NOT NULL REFERENCES public.conversations(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  tenant_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  participant_role TEXT NOT NULL
    CHECK (participant_role IN ('parent', 'student', 'teacher', 'specialist', 'admin')),
  can_write BOOLEAN NOT NULL DEFAULT true,
  last_read_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (conversation_id, user_id)
);

CREATE TABLE IF NOT EXISTS public.messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  conversation_id UUID NOT NULL REFERENCES public.conversations(id) ON DELETE CASCADE,
  sender_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  body TEXT NOT NULL CHECK (char_length(btrim(body)) BETWEEN 1 AND 8000),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  edited_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS conversations_tenant_status_idx
  ON public.conversations (tenant_id, status);
CREATE INDEX IF NOT EXISTS conversation_participants_user_idx
  ON public.conversation_participants (user_id, tenant_id);
CREATE INDEX IF NOT EXISTS messages_conversation_created_idx
  ON public.messages (conversation_id, created_at);

DO $$
DECLARE
  target_table TEXT;
BEGIN
  FOREACH target_table IN ARRAY ARRAY['conversations', 'messages']
  LOOP
    EXECUTE format(
      'DROP TRIGGER IF EXISTS trg_set_updated_at ON public.%I', target_table
    );
    EXECUTE format(
      'CREATE TRIGGER trg_set_updated_at BEFORE UPDATE ON public.%I
       FOR EACH ROW EXECUTE FUNCTION public.set_updated_at()', target_table
    );
  END LOOP;
END $$;

CREATE OR REPLACE FUNCTION public.can_access_conversation(p_conversation UUID)
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1
      FROM public.conversation_participants cp
     WHERE cp.conversation_id = p_conversation
       AND cp.user_id = auth.uid()
       AND cp.tenant_id = (SELECT tenant_id FROM public.conversations WHERE id = p_conversation)
  );
$$;

CREATE OR REPLACE FUNCTION public.can_write_conversation(p_conversation UUID)
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1
      FROM public.conversation_participants cp
     WHERE cp.conversation_id = p_conversation
       AND cp.user_id = auth.uid()
       AND cp.can_write
       AND cp.tenant_id = (SELECT tenant_id FROM public.conversations WHERE id = p_conversation)
  );
$$;

INSERT INTO public.permissions (code, module, description) VALUES
  ('conversation:read', 'CONNECT', 'Read conversations where the user is a participant'),
  ('message:write', 'CONNECT', 'Send messages in conversations where the user is a participant')
ON CONFLICT (code) DO NOTHING;

INSERT INTO public.role_permissions (role_id, permission_id)
SELECT r.id, p.id
  FROM public.roles r
  CROSS JOIN public.permissions p
 WHERE r.code IN ('owner', 'org_admin', 'teacher', 'student', 'parent', 'specialist')
   AND p.code IN ('conversation:read', 'message:write')
ON CONFLICT DO NOTHING;

ALTER TABLE public.conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.conversation_participants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.conversations FROM anon;
REVOKE ALL ON public.conversation_participants FROM anon;
REVOKE ALL ON public.messages FROM anon;
GRANT SELECT, INSERT, UPDATE ON public.conversations TO authenticated;
GRANT SELECT, UPDATE ON public.conversation_participants TO authenticated;
GRANT SELECT, INSERT ON public.messages TO authenticated;

DROP POLICY IF EXISTS "Participants can read conversations" ON public.conversations;
CREATE POLICY "Participants can read conversations" ON public.conversations
  FOR SELECT TO authenticated
  USING (public.can_access_conversation(id));

DROP POLICY IF EXISTS "Participants can create conversations" ON public.conversations;
CREATE POLICY "Participants can create conversations" ON public.conversations
  FOR INSERT TO authenticated
  WITH CHECK (
    public.has_tenant_permission(tenant_id, 'conversation:read') AND
    created_by = auth.uid()
  );

DROP POLICY IF EXISTS "Participants can archive conversations" ON public.conversations;
CREATE POLICY "Participants can archive conversations" ON public.conversations
  FOR UPDATE TO authenticated
  USING (public.can_write_conversation(id))
  WITH CHECK (public.can_write_conversation(id));

DROP POLICY IF EXISTS "Users can read their participant records" ON public.conversation_participants;
CREATE POLICY "Users can read their participant records" ON public.conversation_participants
  FOR SELECT TO authenticated
  USING (user_id = auth.uid());

DROP POLICY IF EXISTS "Users can update their read state" ON public.conversation_participants;
CREATE POLICY "Users can update their read state" ON public.conversation_participants
  FOR UPDATE TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS "Participants can read messages" ON public.messages;
CREATE POLICY "Participants can read messages" ON public.messages
  FOR SELECT TO authenticated
  USING (public.can_access_conversation(conversation_id));

DROP POLICY IF EXISTS "Writers can send messages" ON public.messages;
CREATE POLICY "Writers can send messages" ON public.messages
  FOR INSERT TO authenticated
  WITH CHECK (
    public.can_write_conversation(conversation_id) AND
    public.has_tenant_permission(tenant_id, 'message:write') AND
    sender_id = auth.uid()
  );

COMMIT;

-- Rollback note: drop messages, participants and conversations together. Message
-- history is a retained record and must follow the retention policy on deletion.

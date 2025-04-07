-- Enable Row Level Security for all tables
ALTER TABLE achievements ENABLE ROW LEVEL SECURITY;
ALTER TABLE assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE courses ENABLE ROW LEVEL SECURITY;
ALTER TABLE exams ENABLE ROW LEVEL SECURITY;
ALTER TABLE feedback ENABLE ROW LEVEL SECURITY;
ALTER TABLE group_channels ENABLE ROW LEVEL SECURITY;
ALTER TABLE group_folders ENABLE ROW LEVEL SECURITY;
ALTER TABLE group_invitations ENABLE ROW LEVEL SECURITY;
ALTER TABLE group_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE group_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE groups ENABLE ROW LEVEL SECURITY;
ALTER TABLE invite_code ENABLE ROW LEVEL SECURITY;
ALTER TABLE lessons ENABLE ROW LEVEL SECURITY;
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE topic_exams ENABLE ROW LEVEL SECURITY;
ALTER TABLE topics ENABLE ROW LEVEL SECURITY;

-- Achievements policies
CREATE POLICY "Achievements are viewable by all authenticated users"
ON achievements
FOR SELECT
TO public
USING (true);

-- Assignments policies
CREATE POLICY "True to All"
ON assignments
FOR SELECT
TO public
USING (true);

-- Courses policies
CREATE POLICY "Users can delete their own courses"
ON courses
FOR DELETE
TO public
USING (auth.uid() = uid);

CREATE POLICY "Users can insert their own courses"
ON courses
FOR INSERT
TO public
WITH CHECK (auth.uid() = uid);

CREATE POLICY "Users can view their own courses and courses with shared exams"
ON courses
FOR SELECT
TO public
USING (
    (auth.uid() = uid) OR (
        EXISTS (
            SELECT 1
            FROM topics t
            JOIN topic_exams et ON t.id = et.topic_id
            JOIN exams e ON et.exam_id = e.id
            WHERE t.course_id = courses.id 
            AND (e.uid = auth.uid() OR auth.uid()::text = ANY (e.shared_list))
        )
    )
);

CREATE POLICY "update"
ON courses
FOR UPDATE
TO public
USING (auth.uid() = uid);

-- Exams policies
CREATE POLICY "Shared users can update matching ranks"
ON exams
FOR UPDATE
TO public
USING (auth.uid()::text = ANY (shared_list))
WITH CHECK (auth.uid()::text = ANY (shared_list));

CREATE POLICY "Users can delete their own exams"
ON exams
FOR DELETE
TO public
USING (uid = auth.uid());

-- Feedback policies
CREATE POLICY "Users can view their own feedback"
ON feedback
FOR SELECT
TO public
USING (auth.uid() = uid);

CREATE POLICY "Users can insert their own feedback"
ON feedback
FOR INSERT
TO public
WITH CHECK (auth.uid() = uid);

-- Group Channels policies
CREATE POLICY "Members can view group channels"
ON group_channels
FOR SELECT
TO public
USING (
    EXISTS (
        SELECT 1 FROM group_members
        WHERE group_members.group_id = group_channels.group_id
        AND group_members.user_id = auth.uid()
    )
);

CREATE POLICY "Group admins can manage channels"
ON group_channels
FOR ALL
TO public
USING (
    EXISTS (
        SELECT 1 FROM group_members
        WHERE group_members.group_id = group_channels.group_id
        AND group_members.user_id = auth.uid()
        AND group_members.role = 'admin'
    )
);

-- Group Folders policies
CREATE POLICY "Members can view group folders"
ON group_folders
FOR SELECT
TO public
USING (
    EXISTS (
        SELECT 1 FROM group_members
        WHERE group_members.group_id = group_folders.group_id
        AND group_members.user_id = auth.uid()
    )
);

CREATE POLICY "Group admins can manage folders"
ON group_folders
FOR ALL
TO public
USING (
    EXISTS (
        SELECT 1 FROM group_members
        WHERE group_members.group_id = group_folders.group_id
        AND group_members.user_id = auth.uid()
        AND group_members.role = 'admin'
    )
);

-- Group Invitations policies
CREATE POLICY "Users can view their invitations"
ON group_invitations
FOR SELECT
TO public
USING (invitee_id = auth.uid());

CREATE POLICY "Group admins can create invitations"
ON group_invitations
FOR INSERT
TO public
WITH CHECK (
    EXISTS (
        SELECT 1 FROM group_members
        WHERE group_members.group_id = group_invitations.group_id
        AND group_members.user_id = auth.uid()
        AND group_members.role = 'admin'
    )
);

-- Group Members policies
CREATE POLICY "Members can view group members"
ON group_members
FOR SELECT
TO public
USING (
    EXISTS (
        SELECT 1 FROM group_members gm
        WHERE gm.group_id = group_members.group_id
        AND gm.user_id = auth.uid()
    )
);

CREATE POLICY "Group admins can manage members"
ON group_members
FOR ALL
TO public
USING (
    EXISTS (
        SELECT 1 FROM group_members gm
        WHERE gm.group_id = group_members.group_id
        AND gm.user_id = auth.uid()
        AND gm.role = 'admin'
    )
);

-- Group Messages policies
CREATE POLICY "Members can view group messages"
ON group_messages
FOR SELECT
TO public
USING (
    EXISTS (
        SELECT 1 FROM group_members
        WHERE group_members.group_id = group_messages.group_id
        AND group_members.user_id = auth.uid()
    )
);

CREATE POLICY "Members can send messages"
ON group_messages
FOR INSERT
TO public
WITH CHECK (
    EXISTS (
        SELECT 1 FROM group_members
        WHERE group_members.group_id = group_messages.group_id
        AND group_members.user_id = auth.uid()
    )
);

CREATE POLICY "Users can delete their own messages"
ON group_messages
FOR DELETE
TO public
USING (user_id = auth.uid());

-- Groups policies
CREATE POLICY "Users can view their groups"
ON groups
FOR SELECT
TO public
USING (
    EXISTS (
        SELECT 1 FROM group_members
        WHERE group_members.group_id = groups.id
        AND group_members.user_id = auth.uid()
    )
);

CREATE POLICY "Users can create groups"
ON groups
FOR INSERT
TO public
WITH CHECK (creator_id = auth.uid());

CREATE POLICY "Group admins can manage groups"
ON groups
FOR UPDATE
TO public
USING (
    EXISTS (
        SELECT 1 FROM group_members
        WHERE group_members.group_id = groups.id
        AND group_members.user_id = auth.uid()
        AND group_members.role = 'admin'
    )
);

-- Invite Code policies
CREATE POLICY "Users can view their invite codes"
ON invite_code
FOR SELECT
TO public
USING (uid = auth.uid());

CREATE POLICY "Users can create their invite codes"
ON invite_code
FOR INSERT
TO public
WITH CHECK (uid = auth.uid());

-- Lessons policies
CREATE POLICY "Users can view lessons in their courses"
ON lessons
FOR SELECT
TO public
USING (
    EXISTS (
        SELECT 1 FROM topics t
        JOIN courses c ON t.course_id = c.id
        WHERE t.id = lessons.topic_id
        AND c.uid = auth.uid()
    )
);

CREATE POLICY "Users can manage their lessons"
ON lessons
FOR ALL
TO public
USING (
    EXISTS (
        SELECT 1 FROM topics t
        JOIN courses c ON t.course_id = c.id
        WHERE t.id = lessons.topic_id
        AND c.uid = auth.uid()
    )
);

-- Profiles policies
CREATE POLICY "Users can view all profiles"
ON profiles
FOR SELECT
TO public
USING (true);

CREATE POLICY "Users can update their own profile"
ON profiles
FOR UPDATE
TO public
USING (id = auth.uid());

-- Topic Exams policies
CREATE POLICY "Users can view topic exams they have access to"
ON topic_exams
FOR SELECT
TO public
USING (
    EXISTS (
        SELECT 1 FROM exams e
        WHERE e.id = topic_exams.exam_id
        AND (e.uid = auth.uid() OR auth.uid()::text = ANY (e.shared_list))
    )
);

CREATE POLICY "Users can manage their topic exams"
ON topic_exams
FOR ALL
TO public
USING (
    EXISTS (
        SELECT 1 FROM exams e
        WHERE e.id = topic_exams.exam_id
        AND e.uid = auth.uid()
    )
);

-- Topics policies
CREATE POLICY "Users can view topics in their courses"
ON topics
FOR SELECT
TO public
USING (
    EXISTS (
        SELECT 1 FROM courses
        WHERE courses.id = topics.course_id
        AND (courses.uid = auth.uid() OR
            EXISTS (
                SELECT 1 FROM topic_exams te
                JOIN exams e ON te.exam_id = e.id
                WHERE te.topic_id = topics.id
                AND (e.uid = auth.uid() OR auth.uid()::text = ANY (e.shared_list))
            )
        )
    )
);

CREATE POLICY "Users can manage their topics"
ON topics
FOR ALL
TO public
USING (
    EXISTS (
        SELECT 1 FROM courses
        WHERE courses.id = topics.course_id
        AND courses.uid = auth.uid()
    )
);

-- Note: Make sure to run this file after creating the tables and before inserting any data
-- This file will set up all Row Level Security policies for your Supabase database 
-- Policy for senders to manage their invitations
CREATE POLICY sender_policy 
ON public.game_invitations 
FOR ALL 
USING (auth.uid() = sender_id);

-- Policy for receivers to manage invitations sent to them
CREATE POLICY receiver_policy
ON public.game_invitations
FOR ALL
USING (auth.uid() = receiver_id); 
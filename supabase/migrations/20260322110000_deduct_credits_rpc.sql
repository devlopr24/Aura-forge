-- RPC function to deduct credits and record transaction
CREATE OR REPLACE FUNCTION public.deduct_credits(
  p_user_id UUID,
  p_amount INTEGER,
  p_generation_id UUID,
  p_description TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_current_balance INTEGER;
  v_new_balance INTEGER;
  v_total_used INTEGER;
BEGIN
  -- Get current balance
  SELECT credits_balance, total_credits_used
  INTO v_current_balance, v_total_used
  FROM public.profiles
  WHERE id = p_user_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'User profile not found');
  END IF;

  -- Check if enough credits
  IF v_current_balance < p_amount THEN
    RETURN jsonb_build_object('success', false, 'error', 'Insufficient credits');
  END IF;

  v_new_balance := v_current_balance - p_amount;

  -- Deduct from profile
  UPDATE public.profiles
  SET
    credits_balance = v_new_balance,
    total_credits_used = v_total_used + p_amount,
    updated_at = now()
  WHERE id = p_user_id;

  -- Record transaction
  INSERT INTO public.credit_transactions (
    user_id,
    transaction_type,
    amount,
    balance_after,
    description,
    generation_id
  )
  VALUES (
    p_user_id,
    'usage',
    -p_amount,
    v_new_balance,
    p_description,
    p_generation_id
  );

  RETURN jsonb_build_object(
    'success', true,
    'new_balance', v_new_balance,
    'credits_used', p_amount
  );
END;
$$;

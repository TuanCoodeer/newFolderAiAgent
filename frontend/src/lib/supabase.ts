import { createClient } from '@supabase/supabase-js';

// Retrieve environment variables safely and normalize URL
const rawSupabaseUrl = (import.meta.env.VITE_SUPABASE_URL as string) || '';
const supabaseUrl = rawSupabaseUrl.replace(/\/rest\/v1\/?$/, '').replace(/\/+$/, '');
const supabaseAnonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY as string) || '';

export const isSupabaseConfigured = Boolean(
  supabaseUrl && 
  supabaseAnonKey && 
  supabaseUrl !== 'https://your-project.supabase.co' &&
  !supabaseUrl.includes('your-project')
);

if (!isSupabaseConfigured) {
  console.warn(
    '[Supabase] Warning: VITE_SUPABASE_URL and/or VITE_SUPABASE_ANON_KEY are missing or set to placeholder values. Submissions will fall back to local backend API.'
  );
}

// Initialize Supabase Client with fallback dummy URL to avoid runtime crashes before env is loaded
export const supabase = createClient(
  supabaseUrl || 'https://placeholder.supabase.co',
  supabaseAnonKey || 'placeholder-anon-key'
);

/**
 * Direct sync helper to persist Quiz Submission to Supabase Cloud
 */
export async function syncSubmissionToSupabase(data: {
  quizId: string;
  studentId?: string;
  sessionId?: string;
  score: number;
  passed: boolean;
  timeSpentSeconds?: number;
  attemptNumber?: number;
  metadata?: Record<string, any>;
}) {
  if (!isSupabaseConfigured) {
    return { success: false, reason: 'Supabase credentials not configured' };
  }

  try {
    const { data: inserted, error } = await supabase
      .from('quiz_submissions')
      .insert([
        {
          quiz_id: data.quizId,
          student_id: data.studentId || null,
          session_id: data.sessionId || null,
          score: data.score,
          passed: data.passed,
          time_spent_seconds: data.timeSpentSeconds || 0,
          attempt_number: data.attemptNumber || 1,
          metadata: data.metadata || {},
          submitted_at: new Date().toISOString(),
        },
      ])
      .select();

    if (error) {
      console.error('[Supabase Sync Error]:', error);
      return { success: false, error };
    }

    return { success: true, data: inserted };
  } catch (err) {
    console.error('[Supabase Sync Exception]:', err);
    return { success: false, error: err };
  }
}

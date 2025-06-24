import { AnalysisSession, ScheduleSummary } from '@/types/analysis';
import { createClient } from '@/lib/supabase/server';
import { redis } from '@/lib/redis';

export class SessionManager {
  private cachePrefix = 'session';
  private cacheTTL = 1800; // 30 minutes

  async getSession(sessionId: string): Promise<AnalysisSession | null> {
    try {
      // Try cache first
      const cacheKey = `${this.cachePrefix}:${sessionId}`;
      const cached = await redis.get(cacheKey);
      
      if (cached) {
        return JSON.parse(cached);
      }

      // Fallback to database
      const supabase = await createClient();
      const { data, error } = await supabase
        .from('analysis_sessions')
        .select('*')
        .eq('id', sessionId)
        .single();

      if (error || !data) return null;

      const session: AnalysisSession = {
        id: data.id,
        scheduleFileUrl: data.schedule_file_url,
        scheduleFileName: data.schedule_file_name,
        scheduleFileSize: data.schedule_file_size,
        scheduleSummary: data.schedule_summary,
        currentStep: data.current_step,
        createdAt: new Date(data.created_at)
      };

      // Cache for future requests
      await redis.setex(cacheKey, this.cacheTTL, JSON.stringify(session));

      return session;
    } catch (error) {
      console.error('Error getting session:', error);
      return null;
    }
  }

  async updateSession(sessionId: string, updates: Partial<AnalysisSession>): Promise<boolean> {
    try {
      const supabase = await createClient();
      const { error } = await supabase
        .from('analysis_sessions')
        .update({
          schedule_file_url: updates.scheduleFileUrl,
          schedule_file_name: updates.scheduleFileName,
          schedule_file_size: updates.scheduleFileSize,
          schedule_summary: updates.scheduleSummary,
          current_step: updates.currentStep,
          updated_at: new Date().toISOString()
        })
        .eq('id', sessionId);

      if (error) {
        console.error('Error updating session:', error);
        return false;
      }

      // Invalidate cache
      const cacheKey = `${this.cachePrefix}:${sessionId}`;
      await redis.del(cacheKey);

      return true;
    } catch (error) {
      console.error('Error updating session:', error);
      return false;
    }
  }

  async createSession(initialData: Partial<AnalysisSession>): Promise<string | null> {
    try {
      const supabase = await createClient();
      const { data, error } = await supabase
        .from('analysis_sessions')
        .insert({
          schedule_file_name: initialData.scheduleFileName || '',
          schedule_file_size: initialData.scheduleFileSize || 0,
          schedule_file_url: initialData.scheduleFileUrl || '',
          schedule_summary: initialData.scheduleSummary,
          current_step: initialData.currentStep || 'upload-schedule'
        })
        .select('id')
        .single();

      if (error) {
        console.error('Error creating session:', error);
        return null;
      }

      return data.id;
    } catch (error) {
      console.error('Error creating session:', error);
      return null;
    }
  }
}

export const sessionManager = new SessionManager();
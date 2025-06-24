'use client';

import { ScheduleSummary, ImpactAnalysis, ExtractedDelayData } from '@/types/analysis';

export interface UploadResponse {
  sessionId: string;
  summary: ScheduleSummary;
  criticalPathCount: number;
  parseTime: number;
}

export interface AnalysisResponse {
  analysisId: string;
  extracted: ExtractedDelayData;
  impact: ImpactAnalysis;
  requiresConfirmation: boolean;
}

export interface ClaimResponse {
  claimUrl: string;
  pages: number;
  generatedAt: string;
}

class APIClient {
  private baseUrl = '/api';

  async uploadSchedule(file: File, onProgress?: (progress: number) => void): Promise<UploadResponse> {
    return new Promise((resolve, reject) => {
      const formData = new FormData();
      formData.append('file', file);

      const xhr = new XMLHttpRequest();

      if (onProgress) {
        xhr.upload.addEventListener('progress', (e) => {
          if (e.lengthComputable) {
            const progress = (e.loaded / e.total) * 100;
            onProgress(progress);
          }
        });
      }

      xhr.addEventListener('load', () => {
        if (xhr.status >= 200 && xhr.status < 300) {
          try {
            const response = JSON.parse(xhr.responseText);
            resolve(response);
          } catch (error) {
            reject(new Error('Invalid response format'));
          }
        } else {
          try {
            const errorResponse = JSON.parse(xhr.responseText);
            // Include helpText if available for better user guidance
            const errorMessage = errorResponse.helpText 
              ? `${errorResponse.error}\n\n${errorResponse.helpText}`
              : errorResponse.error || 'Upload failed';
            reject(new Error(errorMessage));
          } catch {
            reject(new Error(`Upload failed with status ${xhr.status}`));
          }
        }
      });

      xhr.addEventListener('error', () => {
        reject(new Error('Network error during upload'));
      });

      xhr.addEventListener('abort', () => {
        reject(new Error('Upload was aborted'));
      });

      xhr.open('POST', `${this.baseUrl}/schedule/upload`);
      xhr.send(formData);
    });
  }

  async analyzeDelay(sessionId: string, description: string, scheduleSummary: ScheduleSummary): Promise<AnalysisResponse> {
    const response = await fetch(`${this.baseUrl}/analysis/delay`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        sessionId,
        description,
        scheduleSummary
      })
    });

    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.error?.message || 'Analysis failed');
    }

    return response.json();
  }

  async generateClaim(
    analysisId: string, 
    contractType = 'fidic_red',
    analysisData?: {
      extractedData: any;
      impactAnalysis: any;
      sessionData: {
        sessionId: string;
        description: string;
        scheduleSummary: any;
      };
    }
  ): Promise<ClaimResponse> {
    const response = await fetch(`${this.baseUrl}/claim/generate`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        analysisId,
        contractType,
        ...(analysisData && { analysisData })
      })
    });

    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.error?.message || 'Claim generation failed');
    }

    return response.json();
  }

  async getAnalysis(analysisId: string): Promise<{ 
    impact: ImpactAnalysis; 
    extracted: ExtractedDelayData; 
    session: any 
  }> {
    const response = await fetch(`${this.baseUrl}/analysis/${analysisId}`);
    
    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.error?.message || 'Failed to get analysis');
    }

    const data = await response.json();
    
    // Transform the response to match expected format
    return {
      impact: data.analysis.impactAnalysis,
      extracted: data.analysis.extractedData,
      session: data.session
    };
  }

  // Streaming analysis for real-time feedback
  async analyzeDelayStream(
    sessionId: string, 
    description: string,
    scheduleSummary: ScheduleSummary,
    onChunk: (chunk: string) => void
  ): Promise<void> {
    const response = await fetch(`${this.baseUrl}/analysis/stream`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        sessionId,
        description,
        scheduleSummary
      })
    });

    if (!response.ok) {
      throw new Error('Stream analysis failed');
    }

    const reader = response.body?.getReader();
    if (!reader) throw new Error('No response body');

    const decoder = new TextDecoder();

    try {
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;

        const chunk = decoder.decode(value);
        onChunk(chunk);
      }
    } finally {
      reader.releaseLock();
    }
  }
}

export const apiClient = new APIClient();
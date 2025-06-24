'use client';

import { useState, useCallback } from 'react';
import { ExtractedDelayData, ImpactAnalysis } from '@/types/analysis';

interface StreamingAnalysisState {
  isLoading: boolean;
  error: string | null;
  extractedData: Partial<ExtractedDelayData> | null;
  impactAnalysis: Partial<ImpactAnalysis> | null;
  metadata: {
    analysisId?: string;
    sessionId?: string;
    timestamp?: string;
    duration?: number;
  };
}

interface UseStreamingAnalysisOptions {
  onComplete?: (data: { extractedData: ExtractedDelayData; impactAnalysis: ImpactAnalysis }) => void;
  onError?: (error: string) => void;
}

export function useStreamingAnalysis(options?: UseStreamingAnalysisOptions) {
  const [state, setState] = useState<StreamingAnalysisState>({
    isLoading: false,
    error: null,
    extractedData: null,
    impactAnalysis: null,
    metadata: {},
  });

  const startAnalysis = useCallback(async (
    sessionId: string,
    description: string,
    scheduleSummary: any
  ) => {
    setState({
      isLoading: true,
      error: null,
      extractedData: null,
      impactAnalysis: null,
      metadata: {},
    });

    try {
      const response = await fetch('/api/analysis/stream', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          sessionId,
          description,
          scheduleSummary,
        }),
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const reader = response.body?.getReader();
      const decoder = new TextDecoder();

      if (!reader) {
        throw new Error('No response body');
      }

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        const chunk = decoder.decode(value);
        const lines = chunk.split('\n');

        for (const line of lines) {
          if (line.startsWith('data: ')) {
            try {
              const data = JSON.parse(line.slice(6));

              switch (data.type) {
                case 'metadata':
                  setState(prev => ({
                    ...prev,
                    metadata: {
                      analysisId: data.analysisId,
                      sessionId: data.sessionId,
                      timestamp: data.timestamp,
                    },
                  }));
                  break;

                case 'partial':
                  setState(prev => ({
                    ...prev,
                    extractedData: data.data.extractedData || prev.extractedData,
                    impactAnalysis: data.data.impactAnalysis || prev.impactAnalysis,
                  }));
                  break;

                case 'complete':
                  setState(prev => {
                    const finalState = {
                      ...prev,
                      isLoading: false,
                      metadata: {
                        ...prev.metadata,
                        duration: data.duration,
                      },
                    };

                    // Call onComplete if both data parts are available
                    if (prev.extractedData && prev.impactAnalysis && options?.onComplete) {
                      options.onComplete({
                        extractedData: prev.extractedData as ExtractedDelayData,
                        impactAnalysis: prev.impactAnalysis as ImpactAnalysis,
                      });
                    }

                    return finalState;
                  });
                  break;

                case 'error':
                  setState(prev => ({
                    ...prev,
                    isLoading: false,
                    error: data.error,
                  }));
                  options?.onError?.(data.error);
                  break;
              }
            } catch (e) {
              console.error('Failed to parse SSE data:', e);
            }
          }
        }
      }
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      setState(prev => ({
        ...prev,
        isLoading: false,
        error: errorMessage,
      }));
      options?.onError?.(errorMessage);
    }
  }, [options]);

  return {
    ...state,
    startAnalysis,
  };
}
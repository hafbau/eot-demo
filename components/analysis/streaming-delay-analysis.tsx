'use client';

import { useState } from 'react';
import { useStreamingAnalysis } from '@/lib/hooks/use-streaming-analysis';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Loader2, CheckCircle2, AlertCircle } from 'lucide-react';
import { ScheduleSummary } from '@/types/analysis';

interface StreamingDelayAnalysisProps {
  sessionId: string;
  description: string;
  scheduleSummary: ScheduleSummary;
  onComplete?: (analysisId: string) => void;
}

export function StreamingDelayAnalysis({
  sessionId,
  description,
  scheduleSummary,
  onComplete,
}: StreamingDelayAnalysisProps) {
  const [hasStarted, setHasStarted] = useState(false);
  
  const {
    isLoading,
    error,
    extractedData,
    impactAnalysis,
    metadata,
    startAnalysis,
  } = useStreamingAnalysis({
    onComplete: (data) => {
      if (metadata.analysisId) {
        onComplete?.(metadata.analysisId);
      }
    },
  });

  const handleStartAnalysis = () => {
    setHasStarted(true);
    startAnalysis(sessionId, description, scheduleSummary);
  };

  // Calculate progress based on what data we have
  const progress = (() => {
    if (!hasStarted) return 0;
    if (error) return 0;
    
    let score = 0;
    if (metadata.analysisId) score += 10;
    if (extractedData?.delays) score += 30;
    if (extractedData?.confidence !== undefined) score += 10;
    if (impactAnalysis?.projectDelay !== undefined) score += 20;
    if (impactAnalysis?.costImpact !== undefined) score += 20;
    if (metadata.duration) score += 10;
    
    return score;
  })();

  return (
    <div className="space-y-6">
      {!hasStarted && (
        <Card>
          <CardHeader>
            <CardTitle>Ready to Analyze Delays</CardTitle>
            <CardDescription>
              Click below to start the AI-powered delay analysis. The analysis will stream in real-time.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button onClick={handleStartAnalysis} size="lg" className="w-full">
              Start Analysis
            </Button>
          </CardContent>
        </Card>
      )}

      {hasStarted && (
        <>
          {/* Progress Indicator */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                {isLoading ? (
                  <>
                    <Loader2 className="h-5 w-5 animate-spin" />
                    Analyzing Delays...
                  </>
                ) : error ? (
                  <>
                    <AlertCircle className="h-5 w-5 text-red-500" />
                    Analysis Failed
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="h-5 w-5 text-green-500" />
                    Analysis Complete
                  </>
                )}
              </CardTitle>
              <CardDescription>
                {metadata.analysisId && `Analysis ID: ${metadata.analysisId}`}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Progress value={progress} className="mb-2" />
              <p className="text-sm text-muted-foreground">{progress}% complete</p>
            </CardContent>
          </Card>

          {/* Error Display */}
          {error && (
            <Alert variant="destructive">
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          {/* Extracted Delays */}
          {extractedData?.delays && extractedData.delays.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle>Extracted Delays</CardTitle>
                <CardDescription>
                  {extractedData.delays.length} delay{extractedData.delays.length > 1 ? 's' : ''} identified
                  {extractedData.confidence && ` • Confidence: ${(extractedData.confidence * 100).toFixed(0)}%`}
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {extractedData.delays.map((delay, index) => (
                    <div key={index} className="border-l-4 border-blue-500 pl-4">
                      <h4 className="font-medium">{delay.description}</h4>
                      <p className="text-sm text-muted-foreground">
                        {new Date(delay.startDate).toLocaleDateString()} - {new Date(delay.endDate).toLocaleDateString()}
                      </p>
                      {delay.affectedActivities.length > 0 && (
                        <p className="text-sm">
                          Affects: {delay.affectedActivities.join(', ')}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}

          {/* Impact Analysis */}
          {impactAnalysis && (
            <Card>
              <CardHeader>
                <CardTitle>Impact Analysis</CardTitle>
                <CardDescription>
                  AI-powered assessment of delay impacts
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {impactAnalysis.projectDelay !== undefined && (
                  <div>
                    <h4 className="font-medium">Project Delay</h4>
                    <p className="text-2xl font-bold text-orange-600">
                      {impactAnalysis.projectDelay} days
                    </p>
                  </div>
                )}

                {impactAnalysis.criticalPathImpact && (
                  <div>
                    <h4 className="font-medium">Critical Path Impact</h4>
                    <p className="text-sm">{impactAnalysis.criticalPathImpact}</p>
                  </div>
                )}

                {impactAnalysis.costImpact !== undefined && (
                  <div>
                    <h4 className="font-medium">Estimated Cost Impact</h4>
                    <p className="text-2xl font-bold text-red-600">
                      ${impactAnalysis.costImpact.toLocaleString()}
                    </p>
                  </div>
                )}

                {impactAnalysis.recommendations && impactAnalysis.recommendations.length > 0 && (
                  <div>
                    <h4 className="font-medium mb-2">Recommendations</h4>
                    <ul className="list-disc list-inside space-y-1">
                      {impactAnalysis.recommendations.map((rec, index) => (
                        <li key={index} className="text-sm">{rec}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          {/* Completion Status */}
          {metadata.duration && (
            <div className="text-center text-sm text-muted-foreground">
              Analysis completed in {(metadata.duration / 1000).toFixed(1)} seconds
            </div>
          )}
        </>
      )}
    </div>
  );
}
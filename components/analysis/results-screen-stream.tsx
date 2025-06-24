"use client"

import type React from "react"
import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Progress } from "@/components/ui/progress"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { 
  AlertTriangle, 
  Download, 
  Loader2, 
  XCircle, 
  CheckCircle2, 
  Clock,
  DollarSign,
  Calendar,
  TrendingUp,
  FileText,
  AlertCircle
} from "lucide-react"
import { useStreamingAnalysis } from "@/lib/hooks/use-streaming-analysis"
import { ScheduleSummary, ExtractedDelayData, ImpactAnalysis } from "@/types/analysis"
import { getScheduleSummary } from "@/lib/utils/storage"

interface AnalysisResultsStreamProps {
  onBack: () => void
  onContinue: () => void
}

interface KeyFindingCardProps {
  value: string
  label: string
  badge?: string
  valueColor?: string
  badgeBg?: string
  badgeColor?: string
  icon?: React.ReactNode
  isLoading?: boolean
}

const KeyFindingCard: React.FC<KeyFindingCardProps> = ({
  value,
  label,
  badge,
  valueColor = "text-text-primary",
  badgeBg,
  badgeColor,
  icon,
  isLoading = false,
}) => (
  <div className="bg-white border border-border-neutral rounded-lg p-20 relative overflow-hidden">
    {isLoading && (
      <div className="absolute inset-0 bg-gray-50/80 flex items-center justify-center">
        <Loader2 className="w-6 h-6 animate-spin text-primary-blue" />
      </div>
    )}
    <div className="flex items-start justify-between mb-12">
      {icon && <div className="text-primary-blue">{icon}</div>}
      {badge && (
        <span className={`inline-block px-12 py-4 rounded-full text-body-sm font-semibold ${badgeBg} ${badgeColor}`}>
          {badge}
        </span>
      )}
    </div>
    {!badge && (
      <p className={`text-h1 font-bold ${valueColor} mb-4`}>
        {isLoading ? "---" : value}
      </p>
    )}
    <p className="text-body-reg text-text-secondary">{label}</p>
  </div>
)

interface DelayCardProps {
  delay: any
  index: number
  isLoading?: boolean
}

const DelayCard: React.FC<DelayCardProps> = ({ delay, index, isLoading = false }) => {
  if (isLoading) {
    return (
      <div className="border-l-4 border-gray-300 pl-4 animate-pulse">
        <div className="h-4 bg-gray-200 rounded mb-2"></div>
        <div className="h-3 bg-gray-200 rounded w-3/4 mb-2"></div>
        <div className="h-3 bg-gray-200 rounded w-1/2"></div>
      </div>
    )
  }

  const startDate = new Date(delay.startDate)
  const endDate = new Date(delay.endDate)
  const duration = Math.ceil((endDate.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24))

  return (
    <div className="border-l-4 border-blue-500 pl-4">
      <h4 className="font-medium text-text-primary">{delay.description}</h4>
      <p className="text-sm text-text-secondary mb-1">
        {startDate.toLocaleDateString()} - {endDate.toLocaleDateString()} ({duration} days)
      </p>
      {delay.affectedActivities && delay.affectedActivities.length > 0 && (
        <p className="text-sm text-primary-blue">
          Affects: {delay.affectedActivities.join(', ')}
        </p>
      )}
      {delay.category && (
        <span className="inline-block mt-2 px-2 py-1 bg-blue-100 text-blue-800 text-xs rounded">
          {delay.category}
        </span>
      )}
    </div>
  )
}

export default function AnalysisResultsStreamScreen({ onBack, onContinue }: AnalysisResultsStreamProps) {
  const [sessionData, setSessionData] = useState<{
    sessionId: string
    description: string
    scheduleSummary: ScheduleSummary
  } | null>(null)
  const [hasStarted, setHasStarted] = useState(false)
  const [finalAnalysisId, setFinalAnalysisId] = useState<string | null>(null)

  const {
    isLoading,
    error,
    extractedData,
    impactAnalysis,
    metadata,
    startAnalysis,
  } = useStreamingAnalysis({
    onComplete: (data) => {
      // The analysis is complete when we have both data parts
      console.log('Analysis completed:', data)
      if (metadata.analysisId) {
        setFinalAnalysisId(metadata.analysisId)
        localStorage.setItem('eot-analysis-id', metadata.analysisId)
      }
    },
  })

  useEffect(() => {
    const loadSessionData = async () => {
      const storedSessionId = localStorage.getItem('eot-session-id')
      const storedDescription = localStorage.getItem('eot-delay-description')

      if (!storedSessionId || !storedDescription) {
        return
      }

      try {
        // Use the unified storage utility to get the complete schedule summary
        const scheduleSummary = await getScheduleSummary()
        
        if (!scheduleSummary) {
          return
        }

        // Convert date strings back to Date objects (in case they were serialized)
        if (typeof scheduleSummary.startDate === 'string') {
          scheduleSummary.startDate = new Date(scheduleSummary.startDate)
        }
        if (typeof scheduleSummary.endDate === 'string') {
          scheduleSummary.endDate = new Date(scheduleSummary.endDate)
        }
        if (scheduleSummary.dataDate && typeof scheduleSummary.dataDate === 'string') {
          scheduleSummary.dataDate = new Date(scheduleSummary.dataDate)
        }
        
        setSessionData({
          sessionId: storedSessionId,
          description: storedDescription,
          scheduleSummary
        })
      } catch (err) {
        console.error('Failed to load session data:', err)
      }
    }

    loadSessionData()
  }, [])

  useEffect(() => {
    if (sessionData && !hasStarted) {
      setHasStarted(true)
      startAnalysis(sessionData.sessionId, sessionData.description, sessionData.scheduleSummary)
    }
  }, [sessionData, hasStarted, startAnalysis])

  // Store analysis ID and data when analysis is complete
  useEffect(() => {
    if (metadata.analysisId && extractedData && impactAnalysis && !finalAnalysisId) {
      setFinalAnalysisId(metadata.analysisId)
      localStorage.setItem('eot-analysis-id', metadata.analysisId)
      
      // Store analysis data in the format expected by claim generation
      const analysisDataForStorage = {
        extracted: extractedData,
        impact: impactAnalysis
      }
      localStorage.setItem('eot-analysis-data', JSON.stringify(analysisDataForStorage))
      
      console.log('Analysis ID and data stored:', metadata.analysisId)
    }
  }, [metadata.analysisId, extractedData, impactAnalysis, finalAnalysisId])

  // Calculate progress
  const progress = (() => {
    if (!hasStarted) return 0
    if (error) return 0
    
    let score = 0
    if (metadata.analysisId) score += 10
    if (extractedData?.delays && extractedData.delays.length > 0) score += 30
    if (extractedData?.confidence !== undefined) score += 10
    if (impactAnalysis?.projectDelay !== undefined) score += 20
    if (impactAnalysis?.costImpact !== undefined) score += 20
    if (metadata.duration) score += 10
    
    return score
  })()

  const calculateNewCompletionDate = (delayDays: number): string => {
    if (!sessionData?.scheduleSummary.endDate) return "TBD"
    
    const originalDate = new Date(sessionData.scheduleSummary.endDate)
    const newDate = new Date(originalDate.getTime() + delayDays * 24 * 60 * 60 * 1000)
    return newDate.toLocaleDateString('en-US', { 
      year: 'numeric', 
      month: 'short', 
      day: 'numeric' 
    })
  }

  // Loading state - no session data
  if (!sessionData) {
    return (
      <div className="bg-white rounded-lg p-48 shadow-card">
        <div className="flex items-center mb-16 text-orange-600">
          <AlertTriangle className="w-24 h-24 mr-12" />
          <h2 className="text-h3 font-semibold">No Analysis Data Found</h2>
        </div>
        <p className="text-body-reg text-text-secondary mb-24">
          Please go back and complete the delay description step first.
        </p>
        <Button onClick={onBack} variant="outline">
          ← Go Back
        </Button>
      </div>
    )
  }

  const isCriticalImpact = impactAnalysis?.criticalPathImpact?.toLowerCase().includes('critical')
  const isComplete = !isLoading && !error && metadata.analysisId && extractedData && impactAnalysis

  return (
    <>
      {/* Progress Card */}
      <div className="bg-white rounded-lg p-24 mb-24 shadow-card">
        <div className="flex items-center justify-between mb-16">
          <div className="flex items-center">
            {isLoading ? (
              <Loader2 className="w-6 h-6 animate-spin text-primary-blue mr-3" />
            ) : error ? (
              <XCircle className="w-6 h-6 text-red-500 mr-3" />
            ) : (
              <CheckCircle2 className="w-6 h-6 text-green-500 mr-3" />
            )}
            <h2 className="text-h3 font-semibold">
              {isLoading ? 'Analyzing Delays...' : error ? 'Analysis Failed' : 'Analysis Complete'}
            </h2>
          </div>
          {metadata.analysisId && (
            <span className="text-sm text-text-secondary">
              ID: {metadata.analysisId.slice(0, 8)}
            </span>
          )}
        </div>
        
        <Progress value={progress} className="mb-3" />
        <div className="flex justify-between text-sm text-text-secondary">
          <span>{progress}% complete</span>
          {metadata.duration && (
            <span>Completed in {(metadata.duration / 1000).toFixed(1)}s</span>
          )}
        </div>
      </div>

      {/* Error Display */}
      {error && (
        <Alert variant="destructive" className="mb-24">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>
            {error}
            <Button onClick={onBack} variant="outline" className="ml-4">
              Try Again
            </Button>
          </AlertDescription>
        </Alert>
      )}

      {/* Impact Summary Card */}
      {(impactAnalysis?.projectDelay !== undefined || isLoading) && (
        <div className={`border rounded-lg p-24 mb-24 ${
          isCriticalImpact 
            ? 'bg-gradient-to-r from-alert-yellow-start to-alert-yellow-end border-alert-yellow-border' 
            : 'bg-gradient-to-r from-blue-50 to-blue-100 border-blue-200'
        }`}>
          <div className="flex items-center">
            <AlertTriangle className={`w-24 h-24 mr-12 ${
              isCriticalImpact ? 'text-alert-yellow-icon' : 'text-blue-600'
            }`} />
            <h2 className={`text-h3 font-semibold ${
              isCriticalImpact ? 'text-alert-yellow-text' : 'text-blue-800'
            }`}>
              {isLoading ? 'Analyzing Impact...' :
               isCriticalImpact ? 'Critical Path Impact Detected' : 'Schedule Impact Analyzed'}
            </h2>
          </div>
        </div>
      )}

      {/* Key Findings Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-16 mb-24">
        <KeyFindingCard 
          value={impactAnalysis?.projectDelay?.toString() || "0"} 
          label="Days of Extension" 
          valueColor="text-primary-blue"
          icon={<Calendar className="w-6 h-6" />}
          isLoading={isLoading && !impactAnalysis?.projectDelay}
        />
        <KeyFindingCard 
          value={impactAnalysis?.projectDelay ? calculateNewCompletionDate(impactAnalysis.projectDelay) : "TBD"} 
          label="New Completion Date" 
          valueColor="text-text-primary"
          icon={<Clock className="w-6 h-6" />}
          isLoading={isLoading && !impactAnalysis?.projectDelay}
        />
        <KeyFindingCard 
          value={impactAnalysis?.costImpact ? `$${impactAnalysis.costImpact.toLocaleString()}` : "$0"} 
          label="Potential Cost Impact" 
          valueColor="text-alert-red"
          icon={<DollarSign className="w-6 h-6" />}
          isLoading={isLoading && !impactAnalysis?.costImpact}
        />
        <KeyFindingCard 
          value="" 
          label="Analysis Confidence" 
          badge={extractedData?.confidence ? `${Math.round(extractedData.confidence * 100)}% CONFIDENCE` : "ANALYZING..."}
          badgeBg={!extractedData?.confidence ? "bg-gray-500" : extractedData.confidence > 0.8 ? "bg-success-green" : "bg-yellow-500"} 
          badgeColor="text-white"
          icon={<TrendingUp className="w-6 h-6" />}
          isLoading={isLoading && !extractedData?.confidence}
        />
      </div>

      {/* Extracted Delays */}
      {(extractedData?.delays || isLoading) && (
        <div className="bg-white rounded-lg p-32 shadow-card mb-24">
          <h3 className="text-h3 font-semibold text-text-primary mb-16">Extracted Delays</h3>
          {isLoading && !extractedData?.delays ? (
            <div className="space-y-4">
              <DelayCard delay={{}} index={0} isLoading={true} />
              <DelayCard delay={{}} index={1} isLoading={true} />
            </div>
          ) : extractedData?.delays && extractedData.delays.length > 0 ? (
            <div className="space-y-4">
              {extractedData.delays.map((delay, index) => (
                <DelayCard key={index} delay={delay} index={index} />
              ))}
            </div>
          ) : (
            <p className="text-text-secondary">No delays extracted yet...</p>
          )}
        </div>
      )}

      {/* Detailed Analysis Section */}
      {(impactAnalysis || isLoading) && (
        <div className="bg-white rounded-lg p-32 shadow-card mb-24">
          <h3 className="text-h3 font-semibold text-text-primary mb-16">Impact Analysis</h3>
          <div className="space-y-16">
            
            {/* Critical Path Impact */}
            <div>
              <h4 className="text-h4 font-medium text-text-primary mb-8">Critical Path Impact</h4>
              <div className="bg-bg-neutral p-16 rounded-md">
                {isLoading && !impactAnalysis?.criticalPathImpact ? (
                  <div className="animate-pulse">
                    <div className="h-4 bg-gray-200 rounded mb-2"></div>
                    <div className="h-4 bg-gray-200 rounded w-3/4"></div>
                  </div>
                ) : (
                  <p className="text-body-reg text-text-secondary">
                    {impactAnalysis?.criticalPathImpact || "Analyzing critical path impact..."}
                  </p>
                )}
              </div>
            </div>

            {/* Cost Breakdown */}
            {impactAnalysis?.costBreakdown && (
              <div>
                <h4 className="text-h4 font-medium text-text-primary mb-8">Cost Breakdown</h4>
                <div className="bg-bg-neutral p-16 rounded-md">
                  <div className="grid grid-cols-2 gap-4 text-sm">
                    <div>
                      <span className="font-medium">Prolongation:</span> ${impactAnalysis.costBreakdown.prolongationCosts.toLocaleString()}
                    </div>
                    <div>
                      <span className="font-medium">Disruption:</span> ${impactAnalysis.costBreakdown.disruptionCosts.toLocaleString()}
                    </div>
                    <div>
                      <span className="font-medium">Acceleration:</span> ${impactAnalysis.costBreakdown.accelerationCosts.toLocaleString()}
                    </div>
                    <div>
                      <span className="font-medium">Other:</span> ${impactAnalysis.costBreakdown.otherCosts.toLocaleString()}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Recommendations */}
            <div>
              <h4 className="text-h4 font-medium text-text-primary mb-8">Recommendations</h4>
              {isLoading && !impactAnalysis?.recommendations ? (
                <div className="bg-bg-neutral p-16 rounded-md animate-pulse">
                  <div className="space-y-2">
                    <div className="h-3 bg-gray-200 rounded"></div>
                    <div className="h-3 bg-gray-200 rounded w-4/5"></div>
                    <div className="h-3 bg-gray-200 rounded w-3/5"></div>
                  </div>
                </div>
              ) : impactAnalysis?.recommendations ? (
                <ul className="list-disc list-inside text-body-reg text-text-secondary space-y-4 pl-8">
                  {impactAnalysis.recommendations.map((rec, index) => (
                    <li key={index}>{rec}</li>
                  ))}
                </ul>
              ) : (
                <p className="text-text-secondary">Generating recommendations...</p>
              )}
            </div>

            {/* AI Reasoning */}
            {extractedData?.reasoning && (
              <div>
                <h4 className="text-h4 font-medium text-text-primary mb-8">AI Analysis Reasoning</h4>
                <div className="bg-bg-neutral p-16 border-l-4 border-primary-blue rounded-r-md">
                  <p className="text-body-reg text-text-secondary">
                    {extractedData.reasoning}
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Action Buttons */}
      <div className="mt-32 flex flex-col sm:flex-row justify-end gap-12">
        <Button
          variant="outline"
          onClick={() => console.log("Download Analysis PDF clicked")}
          className="bg-white border-border-neutral text-text-secondary hover:bg-gray-50 px-24 py-12 text-body-reg font-medium rounded-md hover:translate-y-[-1px] transition-all duration-200 ease-out hover:shadow-button-hover"
          disabled={!isComplete}
        >
          <Download className="w-16 h-16 mr-8" />
          Download Analysis (PDF)
        </Button>
        <Button
          onClick={onContinue}
          className="bg-success-green text-white hover:bg-success-green-darker px-24 py-12 text-body-reg font-medium rounded-md active:scale-95 transform transition-transform hover:translate-y-[-1px] hover:shadow-button-hover"
          disabled={!isComplete}
        >
          <FileText className="w-16 h-16 mr-8" />
          Generate EOT Claim →
        </Button>
      </div>
    </>
  )
}
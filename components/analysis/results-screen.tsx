"use client"

import type React from "react"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { AlertTriangle, Download, Loader2, XCircle } from "lucide-react"
import { apiClient } from "@/lib/services/api-client"
import { ImpactAnalysis, ExtractedDelayData } from "@/types/analysis"

interface AnalysisResultsScreenProps {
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
}

const KeyFindingCard: React.FC<KeyFindingCardProps> = ({
  value,
  label,
  badge,
  valueColor = "text-text-primary",
  badgeBg,
  badgeColor,
}) => (
  <div className="bg-white border border-border-neutral rounded-lg p-20">
    {badge ? (
      <span className={`inline-block px-12 py-4 rounded-full text-body-sm font-semibold ${badgeBg} ${badgeColor}`}>
        {badge}
      </span>
    ) : (
      <p className={`text-h1 font-bold ${valueColor}`}>{value}</p>
    )}
    <p className="text-body-reg text-text-secondary mt-4">{label}</p>
  </div>
)

export default function AnalysisResultsScreen({ onBack, onContinue }: AnalysisResultsScreenProps) {
  const [analysisData, setAnalysisData] = useState<{
    impact: ImpactAnalysis;
    extracted: ExtractedDelayData;
    session: any;
  } | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [analysisId, setAnalysisId] = useState<string | null>(null)

  useEffect(() => {
    const loadAnalysisData = async () => {
      const storedAnalysisId = localStorage.getItem('eot-analysis-id')
      if (!storedAnalysisId) {
        setError("No analysis found. Please go back and analyze your delay first.")
        setIsLoading(false)
        return
      }

      setAnalysisId(storedAnalysisId)

      try {
        const response = await apiClient.getAnalysis(storedAnalysisId)
        setAnalysisData(response)
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load analysis')
      } finally {
        setIsLoading(false)
      }
    }

    loadAnalysisData()
  }, [])

  if (isLoading) {
    return (
      <div className="bg-white rounded-lg p-48 shadow-card flex flex-col items-center justify-center min-h-[400px]">
        <Loader2 className="w-48 h-48 text-primary-blue animate-spin mb-16" />
        <p className="text-body-lg font-medium text-text-primary mb-4">Loading analysis results...</p>
      </div>
    )
  }

  if (error) {
    return (
      <div className="bg-white rounded-lg p-48 shadow-card">
        <div className="flex items-center mb-16 text-red-700">
          <XCircle className="w-24 h-24 mr-12" />
          <h2 className="text-h3 font-semibold">Error Loading Analysis</h2>
        </div>
        <p className="text-body-reg text-text-secondary mb-24">{error}</p>
        <Button onClick={onBack} variant="outline">
          ← Go Back
        </Button>
      </div>
    )
  }

  if (!analysisData) {
    return null
  }

  const { impact, extracted } = analysisData
  const isCriticalImpact = impact.criticalPathImpact.toLowerCase().includes('critical')
  
  const calculateNewCompletionDate = (delayDays: number): string => {
    // Default original completion date (this would come from session data in real app)
    const originalDate = new Date("2025-03-15")
    const newDate = new Date(originalDate.getTime() + delayDays * 24 * 60 * 60 * 1000)
    return newDate.toLocaleDateString('en-US', { 
      year: 'numeric', 
      month: 'short', 
      day: 'numeric' 
    })
  }
  
  return (
    <>
      {/* Impact Summary Card */}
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
            {isCriticalImpact ? 'Critical Path Impact Detected' : 'Schedule Impact Analyzed'}
          </h2>
        </div>
      </div>

      {/* Key Findings Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-16 mb-24">
        <KeyFindingCard 
          value={impact.projectDelay.toString()} 
          label="Days of Extension" 
          valueColor="text-primary-blue" 
        />
        <KeyFindingCard 
          value={calculateNewCompletionDate(impact.projectDelay)} 
          label="New Completion Date" 
          valueColor="text-text-primary" 
        />
        <KeyFindingCard 
          value={`$${impact.costImpact.toLocaleString()}`} 
          label="Potential Cost Impact" 
          valueColor="text-alert-red" 
        />
        <KeyFindingCard 
          value="" 
          label="" 
          badge={`${Math.round(extracted.confidence * 100)}% CONFIDENCE`}
          badgeBg={extracted.confidence > 0.8 ? "bg-success-green" : "bg-yellow-500"} 
          badgeColor="text-white" 
        />
      </div>

      {/* Detailed Analysis Section */}
      <div className="bg-white rounded-lg p-32 shadow-card">
        <h3 className="text-h3 font-semibold text-text-primary mb-16">Critical Path Analysis</h3>
        <div className="space-y-16">
          <div>
            <h4 className="text-h4 font-medium text-text-primary mb-8">Delay Analysis</h4>
            <div className="bg-bg-neutral p-16 rounded-md">
              <p className="text-body-reg text-text-secondary mb-2">
                <strong>Cause:</strong> {extracted.delays[0]?.description || "No description available"}
              </p>
              <p className="text-body-reg text-text-secondary mb-2">
                <strong>Duration:</strong> {extracted.delays[0] ? 
                  Math.ceil((new Date(extracted.delays[0].endDate).getTime() - new Date(extracted.delays[0].startDate).getTime()) / (1000 * 60 * 60 * 24))
                  : 0} days
              </p>
              <p className="text-body-reg text-text-secondary">
                <strong>Period:</strong> {extracted.delays[0] ? 
                  `${new Date(extracted.delays[0].startDate).toLocaleDateString()} to ${new Date(extracted.delays[0].endDate).toLocaleDateString()}`
                  : "Not specified"}
              </p>
            </div>
          </div>
          <div>
            <h4 className="text-h4 font-medium text-text-primary mb-8">Critical Path Impact</h4>
            <div className="bg-bg-neutral p-16 rounded-md">
              <p className="text-body-reg text-text-secondary">
                {impact.criticalPathImpact}
              </p>
            </div>
          </div>
          <div>
            <h4 className="text-h4 font-medium text-text-primary mb-8">Recommendations</h4>
            <ul className="list-disc list-inside text-body-reg text-text-secondary space-y-4 pl-8">
              {impact.recommendations.map((rec, index) => (
                <li key={index}>{rec}</li>
              ))}
            </ul>
          </div>
          <div>
            <h4 className="text-h4 font-medium text-text-primary mb-8">AI Analysis Reasoning</h4>
            <div className="bg-bg-neutral p-16 border-l-4 border-primary-blue rounded-r-md">
              <p className="text-body-reg text-text-secondary italic">
                &quot;The Contractor shall be entitled subject to Sub-Clause 20.1 [Contractor’s Claims] to an extension
                of the Time for Completion if and to the extent that completion for the purposes of Sub-Clause 10.1
                [Taking Over of the Works and Sections] is or will be delayed by any of the following causes...&quot; -
                FIDIC Red Book, Clause 8.4
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Action Buttons */}
      <div className="mt-32 flex flex-col sm:flex-row justify-end gap-12">
        <Button
          variant="outline"
          onClick={() => console.log("Download Analysis PDF clicked")}
          className="bg-white border-border-neutral text-text-secondary hover:bg-gray-50 px-24 py-12 text-body-reg font-medium rounded-md hover:translate-y-[-1px] transition-all duration-200 ease-out hover:shadow-button-hover"
        >
          <Download className="w-16 h-16 mr-8" />
          Download Analysis (PDF)
        </Button>
        <Button
          onClick={onContinue}
          className="bg-success-green text-white hover:bg-success-green-darker px-24 py-12 text-body-reg font-medium rounded-md active:scale-95 transform transition-transform hover:translate-y-[-1px] hover:shadow-button-hover"
        >
          Generate EOT Claim →
        </Button>
      </div>
    </>
  )
}

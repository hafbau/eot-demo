"use client"

import { Button } from "@/components/ui/button"
import { CheckCircle2, Loader2, XCircle } from "lucide-react"
import jsPDF from "jspdf"
import { useState, useEffect, useMemo } from "react"
import PdfPreviewer from "@/components/ui/pdf-previewer"
import { apiClient, ClaimResponse, AnalysisResponse } from "@/lib/services/api-client"
import { ScheduleSummary, ImpactAnalysis, ExtractedDelayData } from "@/types/analysis"
import { getScheduleSummary } from "@/lib/utils/storage"

interface ClaimGeneratedScreenProps {
  onAnalyzeAnother: () => void
}

interface ClaimData {
  projectName: string;
  contractorName: string;
  clientName: string;
  eotDays: number;
  originalCompletion: string;
  newCompletion: string;
  delayCause: string;
  delayPeriod: string;
  impactedActivity: string;
  fidicClause: string;
  evidence: string[];
  costImpact: number;
  recommendations: string[];
}

const generateReportContent = (data: ClaimData): string => {
  return `
EXTENSION OF TIME CLAIM
------------------------------------------------------------------------------
Project: ${data.projectName}
Contractor: ${data.contractorName}
Client: ${data.clientName}
Date: ${new Date().toLocaleDateString()}
Claim Reference: EOT-001
Subject: Claim for Extension of Time - ${data.eotDays} Calendar Days
------------------------------------------------------------------------------

1. INTRODUCTION
This document constitutes a formal claim for an Extension of Time (EOT) of ${data.eotDays} calendar days to the Time for Completion for the ${data.projectName} project. This claim arises due to delays caused by ${data.delayCause}.

2. BASIS OF CLAIM
This claim is submitted in accordance with Clause ${data.fidicClause} of the Conditions of Contract. The delay event directly impacted activities on the critical path, necessitating an adjustment to the project completion date.

3. DELAY EVENT DESCRIPTION
The primary cause of delay was: ${data.delayCause}.
This delay occurred between ${data.delayPeriod}.

4. IMPACT ANALYSIS
The delay directly impacted the critical path activity: ${data.impactedActivity}.
As a result, the project's critical path has been extended by ${data.eotDays} days.
Original Completion Date: ${data.originalCompletion}
Requested New Completion Date: ${data.newCompletion}

5. EVIDENCE SUMMARY
The following evidence supports this claim:
${data.evidence.map((e) => `- ${e}`).join("\n")}
(Full evidence appended separately)

6. CONCLUSION
We formally request an Extension of Time of ${data.eotDays} calendar days, adjusting the Time for Completion to ${data.newCompletion}. We trust this claim provides sufficient detail and justification.

Sincerely,
${data.contractorName}
Project Management Team

--- Page Break (Example) ---

APPENDIX A: DETAILED TIMELINE ANALYSIS
[Placeholder for detailed timeline chart or data]

This section would typically include a Gantt chart snippet or a table showing the original vs. actual dates for key activities affected by the delay. For example:
Activity ID | Description                 | Original Start | Original Finish | Actual Start | Actual Finish | Delay (Days)
------------|-----------------------------|----------------|-----------------|--------------|---------------|-------------
A1340       | Foundation Pour Zone 3      | Mar 1, 2024    | Mar 10, 2024    | Mar 1, 2024  | Mar 25, 2024  | 15
A1350       | Rebar Installation Zone 3   | Feb 20, 2024   | Feb 28, 2024    | Feb 20, 2024 | Mar 15, 2024  | 15 (due to approval)
... more activities ...

The analysis demonstrates how the delay to A1350 (Rebar Inspection Approval) directly pushed out A1340 and subsequent critical path activities.

--- Page Break (Example) ---

APPENDIX B: SUPPORTING DOCUMENTATION LIST
1. Email from Client dated Feb 28, 2024, requesting additional design review prior to rebar inspection.
2. Site Diary Entry for March 1, 2024, noting inability to proceed with foundation pour due to pending approval.
3. Photographic evidence of site conditions during the delay period (if applicable).
4. Relevant sections of the project schedule (.xer file excerpt if needed, or critical path report).
5. Correspondence log related to the delay event.

(Actual documents would be attached in a full submission)
  `.trim()
}

export default function ClaimGeneratedScreen({ onAnalyzeAnother }: ClaimGeneratedScreenProps) {
  const [pdfBlobUrl, setPdfBlobUrl] = useState<string | null>(null)
  const [generatedAt, setGeneratedAt] = useState<Date | null>(null)
  const [isGenerating, setIsGenerating] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [claimResponse, setClaimResponse] = useState<ClaimResponse | null>(null)
  const [analysisId, setAnalysisId] = useState<string | null>(null)

  const [analysisData, setAnalysisData] = useState<{
    impact: ImpactAnalysis;
    extracted: ExtractedDelayData;
    session: any;
  } | null>(null)
  const [scheduleSummary, setScheduleSummary] = useState<ScheduleSummary | null>(null)

  const reportContent = useMemo(() => {
    if (!analysisData || !scheduleSummary) return ''
    
    const claimData: ClaimData = {
      projectName: scheduleSummary.projectName,
      contractorName: "[Contractor Name]",
      clientName: "[Client Name]", 
      eotDays: analysisData.impact.projectDelay,
      originalCompletion: scheduleSummary.endDate instanceof Date 
        ? scheduleSummary.endDate.toLocaleDateString()
        : new Date(scheduleSummary.endDate).toLocaleDateString(),
      newCompletion: (() => {
        const originalDate = scheduleSummary.endDate instanceof Date 
          ? scheduleSummary.endDate 
          : new Date(scheduleSummary.endDate)
        const newDate = new Date(originalDate.getTime() + analysisData.impact.projectDelay * 24 * 60 * 60 * 1000)
        return newDate.toLocaleDateString()
      })(),
      delayCause: analysisData.extracted.delays[0]?.description || "Unknown delay cause",
      delayPeriod: analysisData.extracted.delays[0] 
        ? `${new Date(analysisData.extracted.delays[0].startDate).toLocaleDateString()} to ${new Date(analysisData.extracted.delays[0].endDate).toLocaleDateString()}`
        : "Period not specified",
      impactedActivity: analysisData.extracted.delays[0]?.affectedActivities[0] || "Critical path activities",
      fidicClause: "8.4",
      evidence: [
        "Project schedule file (.xer format)",
        "Delay notification documentation", 
        "Impact analysis report",
        "Supporting correspondence"
      ],
      costImpact: analysisData.impact.costImpact,
      recommendations: analysisData.impact.recommendations
    }
    
    return generateReportContent(claimData)
  }, [analysisData, scheduleSummary])

  // Use page count from backend or fallback to estimate
  const pageCount = useMemo(() => 
    claimResponse?.pages || Math.max(1, Math.ceil(reportContent.split("\n").length / 50)), 
    [reportContent, claimResponse]
  )

  useEffect(() => {
    const loadDataAndGenerateClaim = async () => {
      try {
        const storedAnalysisId = localStorage.getItem('eot-analysis-id')
        const storedSessionId = localStorage.getItem('eot-session-id')
        const storedDescription = localStorage.getItem('eot-delay-description')
        
        if (!storedAnalysisId || !storedSessionId || !storedDescription) {
          setError("Missing analysis or project data. Please complete the analysis first.")
          setIsGenerating(false)
          return
        }

        setAnalysisId(storedAnalysisId)
        
        // Load schedule data using unified storage
        const schedule = await getScheduleSummary()
        if (!schedule) {
          setError("Missing schedule data. Please upload a schedule file first.")
          setIsGenerating(false)
          return
        }

        // Convert date strings back to Date objects if needed
        if (typeof schedule.startDate === 'string') {
          schedule.startDate = new Date(schedule.startDate)
        }
        if (typeof schedule.endDate === 'string') {
          schedule.endDate = new Date(schedule.endDate)
        }
        schedule.activities = schedule.activities.map((activity: any) => ({
          ...activity,
          startDate: typeof activity.startDate === 'string' ? new Date(activity.startDate) : activity.startDate,
          endDate: typeof activity.endDate === 'string' ? new Date(activity.endDate) : activity.endDate
        }))
        
        setScheduleSummary(schedule)

        // Try to get analysis data from localStorage first (regular flow)
        let analysis = null
        const storedAnalysisData = localStorage.getItem('eot-analysis-data')
        if (storedAnalysisData) {
          analysis = JSON.parse(storedAnalysisData)
          setAnalysisData(analysis)
        }

        // Prepare analysis data for the API call
        const analysisDataForAPI = analysis ? {
          extractedData: analysis.extracted,
          impactAnalysis: analysis.impact,
          sessionData: {
            sessionId: storedSessionId,
            description: storedDescription,
            scheduleSummary: schedule
          }
        } : undefined

        // Call backend to generate PDF claim with analysis data
        const response = await apiClient.generateClaim(storedAnalysisId, 'fidic_red', analysisDataForAPI)
        setClaimResponse(response)
        setGeneratedAt(new Date(response.generatedAt))

        // Use the backend-generated PDF URL
        setPdfBlobUrl(response.claimUrl)
        setIsGenerating(false)

      } catch (err) {
        console.error('Claim generation error:', err)
        setError(err instanceof Error ? err.message : 'Failed to generate claim')
        setIsGenerating(false)
        
        // Fallback to client-side PDF generation if backend fails
        if (analysisData && scheduleSummary) {
          generateClientPDF()
        }
      }
    }

    const generateClientPDF = () => {
      const doc = new jsPDF({ orientation: "p", unit: "mm", format: "a4" })
      doc.setFont("Helvetica", "normal")
      doc.setFontSize(10)

      const lines = doc.splitTextToSize(reportContent, 180)
      const pageHeight = doc.internal.pageSize.height - 20
      let y = 15

      lines.forEach((line: string, index: number) => {
        if (y + 7 > pageHeight && index < lines.length - 1) {
          doc.addPage()
          y = 15
        }
        doc.text(line, 15, y)
        y += 7
      })

      const pdfBlob = doc.output("blob")
      const url = URL.createObjectURL(pdfBlob)
      setPdfBlobUrl(url)
      setGeneratedAt(new Date())

      return () => {
        if (url) {
          URL.revokeObjectURL(url)
        }
      }
    }

    loadDataAndGenerateClaim()
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  if (isGenerating) {
    return (
      <div className="bg-white rounded-lg p-48 shadow-card flex flex-col items-center justify-center min-h-[400px]">
        <Loader2 className="w-48 h-48 text-primary-blue animate-spin mb-16" />
        <p className="text-body-lg font-medium text-text-primary mb-4">Generating your EOT claim...</p>
        <p className="text-body-reg text-text-secondary">This may take a few moments</p>
      </div>
    )
  }

  if (error) {
    return (
      <div className="bg-white rounded-lg p-48 shadow-card">
        <div className="flex items-center mb-16 text-red-700">
          <XCircle className="w-24 h-24 mr-12" />
          <h2 className="text-h3 font-semibold">Claim Generation Failed</h2>
        </div>
        <p className="text-body-reg text-text-secondary mb-24">{error}</p>
        <div className="flex gap-12">
          <Button onClick={() => window.location.reload()} variant="outline">
            Try Again
          </Button>
          <Button onClick={onAnalyzeAnother}>
            Start New Analysis
          </Button>
        </div>
      </div>
    )
  }

  return (
    <>
      {/* Success Banner */}
      <div className="bg-success-banner-bg border border-success-banner-border rounded-lg p-16 mb-24 flex items-center">
        <CheckCircle2 className="w-24 h-24 text-success-banner-text mr-12" />
        <p className="text-body-lg font-medium text-success-banner-text">
          {claimResponse ? 'Professional EOT claim generated successfully' : 'EOT claim generated successfully'}
        </p>
      </div>

      {/* PDF Previewer */}
      {pdfBlobUrl && generatedAt ? (
        <PdfPreviewer
          pdfBlobUrl={pdfBlobUrl}
          title="Extension of Time Claim"
          pageCount={pageCount}
          generatedAt={generatedAt}
          reportContentForPreview={reportContent}
        />
      ) : (
        <div className="bg-white rounded-lg p-32 shadow-card mb-24 text-center">
          <p>Loading PDF preview...</p>
        </div>
      )}

      {/* Download Section (Simplified as download is now in PdfPreviewer header) */}
      <div className="bg-white border border-border-neutral rounded-lg p-24 md:p-32 shadow-card my-24">
        <h3 className="text-h3 font-semibold text-text-primary">Your EOT Claim is Ready</h3>
        <p className="text-body-reg text-text-secondary mb-16">{pageCount}-page professional claim document</p>
        <ul className="space-y-8 mb-16">
          {[
            "FIDIC-compliant format",
            "Full contractual analysis", 
            "Detailed quantum calculation",
            "Evidence summary included",
          ].map((feature) => (
            <li key={feature} className="flex items-center text-body-reg text-text-primary">
              <CheckCircle2 className="w-16 h-16 text-success-green mr-8" />
              {feature}
            </li>
          ))}
        </ul>
        <p className="text-sm text-text-secondary">
          You can download the PDF using the &quot;Download PDF&quot; button in the document viewer above.
        </p>
      </div>

      {/* Next Steps Card */}
      <div className="bg-bg-neutral p-20 rounded-lg">
        <h4 className="text-h4 font-semibold text-text-primary mb-12">What&apos;s Next?</h4>
        <div className="flex flex-col sm:flex-row gap-12">
          <Button
            variant="link"
            onClick={onAnalyzeAnother}
            className="text-primary-blue p-0 h-auto justify-start sm:justify-center text-body-reg"
          >
            Analyze Another Delay
          </Button>
          <Button className="bg-primary-blue text-white hover:bg-primary-blue-hover px-16 py-8 text-body-reg rounded-md">
            Schedule Demo for Full Version
          </Button>
        </div>
      </div>
    </>
  )
}

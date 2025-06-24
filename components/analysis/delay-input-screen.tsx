"use client"
import { useState, useEffect, useRef } from "react"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { Switch } from "@/components/ui/switch"
import { Label } from "@/components/ui/label"
import { Lightbulb, Brain, CalendarDays, HardHat, AlertCircle, Info, Edit3, XCircle, Zap } from "lucide-react"
import { apiClient, AnalysisResponse } from "@/lib/services/api-client"
import { ScheduleSummary } from "@/types/analysis"
import { getScheduleSummary } from "@/lib/utils/storage"

interface DescribeDelayScreenProps {
  onBack: () => void // To navigate to "Upload Schedule"
  onContinue: () => void // To navigate to "Analysis Results"
  onContinueStream?: () => void // To navigate to "Streaming Analysis Results"
}

const examplePills = [
  "Client delayed foundation approval March 1-15",
  "Rain stopped critical work for 10 days",
  "Paste your delay email or notice",
  "No access to site March 3-20 awaiting permits",
]

const processingMessages = [
  "Extracting dates and timeline...",
  "Identifying affected activities...",
  "Analyzing critical path impact...",
  "Checking contractual implications...",
]

type ScreenState = "input" | "processing" | "confirmation"

interface ConfirmationData {
  delayPeriod: string
  days: number
  affectedActivity: string
  activityId: string
  isCritical: boolean
  cause: string
  fidicClause?: string
  confidence: number
}

export default function DescribeDelayScreen({ onBack, onContinue, onContinueStream }: DescribeDelayScreenProps) {
  const [description, setDescription] = useState("")
  const [screenState, setScreenState] = useState<ScreenState>("input")
  const [processingMessageIndex, setProcessingMessageIndex] = useState(0)
  const [useStreaming, setUseStreaming] = useState(true)
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const [sessionId, setSessionId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [scheduleSummary, setScheduleSummary] = useState<ScheduleSummary | null>(null)
  const [projectInfo, setProjectInfo] = useState<{
    projectName: string;
    originalCompletion: string;
    duration: number;
    criticalActivities: number;
  } | null>(null)

  // AI-generated confirmation data
  const [confirmationData, setConfirmationData] = useState<ConfirmationData | null>(null)

  // Initialize component with session data
  useEffect(() => {
    const loadSessionData = async () => {
      const storedSessionId = localStorage.getItem('eot-session-id')
      
      if (!storedSessionId) {
        setError('No session found. Please upload a schedule file first.')
        return
      }

      try {
        // Use the unified storage utility to get the complete schedule summary
        const summary = await getScheduleSummary()
        
        if (!summary) {
          setError('No project data found. Please upload a schedule file first.')
          return
        }

        setSessionId(storedSessionId)
        setScheduleSummary(summary)
        
        // Convert dates back from strings (in case they were serialized)
        if (typeof summary.startDate === 'string') {
          summary.startDate = new Date(summary.startDate)
        }
        if (typeof summary.endDate === 'string') {
          summary.endDate = new Date(summary.endDate)
        }
        if (summary.dataDate && typeof summary.dataDate === 'string') {
          summary.dataDate = new Date(summary.dataDate)
        }
        
        summary.activities = summary.activities.map(activity => ({
          ...activity,
          startDate: typeof activity.startDate === 'string' ? new Date(activity.startDate) : activity.startDate,
          endDate: typeof activity.endDate === 'string' ? new Date(activity.endDate) : activity.endDate
        }))
        
        setProjectInfo({
          projectName: summary.projectName,
          originalCompletion: summary.endDate.toLocaleDateString(),
          duration: Math.ceil((summary.endDate.getTime() - summary.startDate.getTime()) / (1000 * 60 * 60 * 24)),
          criticalActivities: summary.criticalActivities || 0
        })
      } catch (error) {
        console.error('Failed to load schedule summary:', error)
        setError('Failed to load project data. Please upload a schedule file again.')
      }
    }
    loadSessionData()
  }, [])

  useEffect(() => {
    if (screenState === "processing") {
      const interval = setInterval(() => {
        setProcessingMessageIndex((prevIndex) => (prevIndex + 1) % processingMessages.length)
      }, 2000)
      
      // Perform actual AI analysis
      const performAnalysis = async () => {
        if (!sessionId || !description.trim() || !scheduleSummary) {
          setError("Missing session data, description, or schedule information")
          setScreenState("input")
          return
        }

        try {
          const response = await apiClient.analyzeDelay(sessionId, description, scheduleSummary)
          
          // Store analysis data for next step
          localStorage.setItem('eot-analysis-id', response.analysisId)
          localStorage.setItem('eot-analysis-data', JSON.stringify(response))

          if (response.requiresConfirmation && response.extracted.confidence < 0.8) {
            // Show confirmation screen for low confidence
            const firstDelay = response.extracted.delays[0]
            if (firstDelay) {
              // Convert string dates to Date objects for processing
              const startDate = new Date(firstDelay.startDate)
              const endDate = new Date(firstDelay.endDate)
              
              // Find the actual affected activity from the schedule
              const affectedActivity = firstDelay.affectedActivities[0] || "Unknown Activity"
              const matchingActivity = scheduleSummary.activities.find(
                activity => activity.name.toLowerCase().includes(affectedActivity.toLowerCase()) ||
                           activity.taskCode === affectedActivity ||
                           affectedActivity.toLowerCase().includes(activity.name.toLowerCase())
              )
              
              setConfirmationData({
                delayPeriod: `${startDate.toLocaleDateString()} - ${endDate.toLocaleDateString()}`,
                days: Math.ceil((endDate.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24)),
                affectedActivity: matchingActivity?.name || affectedActivity,
                activityId: matchingActivity?.taskCode || "TBD",
                isCritical: matchingActivity?.isCritical || response.impact.criticalPathImpact.toLowerCase().includes('critical'),
                cause: firstDelay.description,
                fidicClause: "Contract clause TBD based on delay type",
                confidence: Math.round(response.extracted.confidence * 100),
              })
              setScreenState("confirmation")
            } else {
              onContinue()
            }
          } else {
            // High confidence, proceed directly
            onContinue()
          }
        } catch (err) {
          setError(err instanceof Error ? err.message : 'Analysis failed')
          setScreenState("input")
        } finally {
          clearInterval(interval)
        }
      }

      performAnalysis()
      return () => clearInterval(interval)
    }
  }, [screenState, sessionId, description, scheduleSummary, onContinue])

  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = "auto" // Reset height
      textareaRef.current.style.height = `${Math.min(Math.max(textareaRef.current.scrollHeight, 200), 400)}px`
    }
  }, [description])

  const handlePillClick = (text: string) => {
    if (text === "Paste your delay email or notice") {
      setDescription("")
      textareaRef.current?.focus()
    } else {
      setDescription(text)
    }
  }

  const handleAnalyzeImpact = () => {
    if (description.trim() === "" || !sessionId || !scheduleSummary) {
      setError("Please ensure a schedule file is uploaded and delay description is provided")
      return
    }
    setError(null)
    
    // Store delay description for the results screen
    localStorage.setItem('eot-delay-description', description)
    
    if (useStreaming && onContinueStream) {
      // Go directly to streaming results
      onContinueStream()
    } else {
      // Use traditional processing flow
      setScreenState("processing")
    }
  }

  const handleReviseDescription = () => {
    setScreenState("input")
  }

  const handleConfirmAndContinue = () => {
    onContinue()
  }

  const renderInputScreen = () => (
    <div className="bg-white rounded-lg p-24 md:p-48 shadow-card">
      <h2 className="text-h2 font-semibold text-text-primary mb-8">What happened?</h2>
      <p className="text-body-lg text-text-secondary mb-24">Describe the delay in your own words</p>

      <div className="mb-16 overflow-x-auto pb-4">
        <div className="flex gap-8 w-max">
          {examplePills.map((pill) => (
            <button
              key={pill}
              onClick={() => handlePillClick(pill)}
              className="bg-gray-100 px-16 py-8 rounded-full text-sm text-text-secondary hover:bg-gray-200 whitespace-nowrap"
            >
              {pill}
            </button>
          ))}
        </div>
      </div>

      <Textarea
        ref={textareaRef}
        value={description}
        onChange={(e) => setDescription(e.target.value)}
        placeholder={`You can:\n- Type a quick description\n- Paste an email or notice you've already written\n- Copy from a report or meeting minutes\n\nExample: 'The client delayed approval of the foundation rebar inspection in Zone 3 from March 1 to March 15, stating they needed additional design review. This stopped all foundation work on the critical path.'`}
        className="w-full min-h-[200px] max-h-[400px] border-2 border-border-neutral rounded-lg p-16 text-[15px] leading-6 resize-y focus:border-primary-blue focus:shadow-input-focus placeholder:text-gray-400"
        style={{ overflowY: "auto" }}
      />
      <div className="flex justify-end items-center mt-4">
        <Lightbulb className="w-12 h-12 text-gray-400 mr-4" />
        <p className="text-body-sm italic text-gray-400">Tip: Include dates and affected work areas</p>
      </div>

      {error && (
        <div className="mt-16 p-12 bg-error-banner-bg border border-error-banner-border rounded-md flex items-center text-red-700 text-body-sm">
          <XCircle className="w-16 h-16 mr-8 shrink-0" />
          {error}
        </div>
      )}

      {/* Streaming Toggle */}
      <div className="mt-24 p-16 bg-blue-50 border border-blue-200 rounded-lg">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <Zap className="w-5 h-5 text-blue-600" />
            <div>
              <Label htmlFor="streaming-mode" className="text-sm font-medium text-blue-800">
                Real-time Analysis
              </Label>
              <p className="text-xs text-blue-600">
                {useStreaming ? 'See analysis progress as it happens' : 'Traditional batch processing'}
              </p>
            </div>
          </div>
          <Switch
            id="streaming-mode"
            checked={useStreaming}
            onCheckedChange={setUseStreaming}
          />
        </div>
      </div>

      <div className="text-center mt-32">
        <Button
          onClick={handleAnalyzeImpact}
          disabled={description.trim() === "" || !sessionId || !scheduleSummary}
          className="bg-primary-blue text-white hover:bg-primary-blue-hover px-32 py-16 text-body-lg font-medium rounded-md min-w-[200px] disabled:bg-border-neutral disabled:cursor-not-allowed hover:translate-y-[-1px] hover:shadow-button-hover transition-all"
        >
          Analyze Impact →
        </Button>
      </div>
      <div className="text-center mt-16">
        <button onClick={onBack} className="text-body-reg text-text-secondary hover:text-text-primary hover:underline">
          ← Change schedule file
        </button>
      </div>
    </div>
  )

  const renderProcessingScreen = () => (
    <div className="bg-white rounded-lg p-24 md:p-48 shadow-card min-h-[400px] flex flex-col items-center justify-center">
      <Brain className="w-48 h-48 text-primary-blue animate-pulse mb-24" />
      <p className="text-h3 font-medium text-text-primary mb-12">Understanding your delay...</p>
      <p className="text-body-reg text-text-secondary">{processingMessages[processingMessageIndex]}</p>
    </div>
  )

  const renderConfirmationScreen = () => {
    if (!confirmationData) return null
    const confidenceColor = confirmationData.confidence > 80 ? "text-success-green" : "text-yellow-500"

    return (
      <div className="bg-white rounded-lg p-24 md:p-32 shadow-card relative">
        <div className="absolute top-16 right-16 md:top-24 md:right-24 flex items-center">
          <Info className={`w-14 h-14 mr-4 ${confidenceColor}`} />
          <span className={`text-body-sm font-medium ${confidenceColor}`}>
            {confirmationData.confidence}% confident
          </span>
          {/* Tooltip could be added here */}
        </div>

        <h2 className="text-h3 font-semibold text-text-primary mb-24">Let me confirm I understood correctly</h2>

        <div className="space-y-16">
          {/* Timeline Card */}
          <div className="bg-bg-neutral p-20 rounded-lg border border-border-neutral">
            <div className="flex justify-between items-center">
              <div className="flex items-center">
                <CalendarDays className="w-24 h-24 text-text-secondary mr-12" />
                <span className="text-body-reg font-medium text-text-primary">Delay Period</span>
              </div>
              <button className="text-sm text-primary-blue hover:underline">
                <Edit3 className="w-12 h-12 inline mr-2" />
                Adjust
              </button>
            </div>
            <p className="text-body-lg font-semibold text-text-primary mt-4 ml-36">
              {confirmationData.delayPeriod} ({confirmationData.days} days)
            </p>
          </div>

          {/* Affected Work Card */}
          <div className="bg-bg-neutral p-20 rounded-lg border border-border-neutral">
            <div className="flex justify-between items-center">
              <div className="flex items-center">
                <HardHat className="w-24 h-24 text-text-secondary mr-12" />
                <span className="text-body-reg font-medium text-text-primary">Affected Activity</span>
              </div>
              <button className="text-sm text-primary-blue hover:underline">
                <Edit3 className="w-12 h-12 inline mr-2" />
                Adjust
              </button>
            </div>
            <div className="mt-4 ml-36">
              <p className="text-body-lg font-semibold text-text-primary">
                {confirmationData.affectedActivity} ({confirmationData.activityId})
              </p>
              {confirmationData.isCritical && (
                <span className="mt-1 inline-block bg-red-100 text-alert-red px-8 py-2 rounded text-[11px] font-medium">
                  Critical Path
                </span>
              )}
            </div>
          </div>

          {/* Cause Card */}
          <div className="bg-bg-neutral p-20 rounded-lg border border-border-neutral">
            <div className="flex justify-between items-center">
              <div className="flex items-center">
                <AlertCircle className="w-24 h-24 text-text-secondary mr-12" />
                <span className="text-body-reg font-medium text-text-primary">Cause</span>
              </div>
              <button className="text-sm text-primary-blue hover:underline">
                <Edit3 className="w-12 h-12 inline mr-2" />
                Adjust
              </button>
            </div>
            <div className="mt-4 ml-36">
              <p className="text-body-lg font-semibold text-text-primary">{confirmationData.cause}</p>
              {confirmationData.fidicClause && (
                <p className="text-sm text-text-secondary mt-1">{confirmationData.fidicClause}</p>
              )}
            </div>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row justify-center gap-12 mt-32">
          <Button
            variant="outline"
            onClick={handleReviseDescription}
            className="bg-white border-border-neutral text-text-secondary hover:bg-gray-50 px-24 py-12 text-body-reg font-medium rounded-md"
          >
            ← Revise Description
          </Button>
          <Button
            onClick={handleConfirmAndContinue}
            className="bg-primary-blue text-white hover:bg-primary-blue-hover px-24 py-12 text-body-reg font-medium rounded-md transform hover:scale-105 transition-transform"
          >
            Looks Good, Continue →
          </Button>
        </div>
      </div>
    )
  }

  return (
    <>
      {/* Schedule Summary Card */}
      {projectInfo && (
        <div className="bg-bg-neutral p-20 rounded-lg mb-24">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center">
            <div className="mb-8 sm:mb-0">
              <p className="text-body-lg font-semibold text-text-primary">Project: {projectInfo.projectName}</p>
              <p className="text-body-reg text-text-secondary">Duration: {projectInfo.duration} days | Critical: {projectInfo.criticalActivities} activities</p>
            </div>
            <div>
              <p className="text-body-reg font-medium text-text-primary text-left sm:text-right">
                Original Completion: {projectInfo.originalCompletion}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Primary Input Card / Processing / Confirmation */}
      {screenState === "input" && renderInputScreen()}
      {screenState === "processing" && renderProcessingScreen()}
      {screenState === "confirmation" && renderConfirmationScreen()}
    </>
  )
}

"use client"

import { useParams, useRouter } from "next/navigation"
import ProgressIndicator from "@/components/layout/progress-indicator"
import UploadScheduleScreen from "@/components/screens/upload-schedule-screen"
import DescribeDelayScreen from "@/components/screens/describe-delay-screen"
import AnalysisResultsScreen from "@/components/screens/analysis-results-screen"
import ClaimGeneratedScreen from "@/components/screens/claim-generated-screen"
import { useEffect, useState } from "react"

const stepOrder = ["upload-schedule", "describe-delay", "analysis-results", "claim-generated"]

export default function EotPlatformPage() {
  const params = useParams()
  const router = useRouter()
  const [currentStepId, setCurrentStepId] = useState(1)

  useEffect(() => {
    const currentPath = params.step?.[0] || "upload-schedule"
    const stepIndex = stepOrder.indexOf(currentPath)
    if (stepIndex !== -1) {
      setCurrentStepId(stepIndex + 1)
    } else {
      // Redirect to the first step if the path is invalid
      router.replace("/upload-schedule")
    }
  }, [params.step, router])

  const navigateToStep = (stepPath: string) => {
    router.push(`/${stepPath}`)
  }

  const renderScreen = () => {
    const currentPath = params.step?.[0] || "upload-schedule"
    switch (currentPath) {
      case "upload-schedule":
        return <UploadScheduleScreen onContinue={() => navigateToStep("describe-delay")} />
      case "describe-delay":
        return (
          <DescribeDelayScreen
            onBack={() => navigateToStep("upload-schedule")}
            onContinue={() => navigateToStep("analysis-results")}
          />
        )
      case "analysis-results":
        return (
          <AnalysisResultsScreen
            onBack={() => navigateToStep("describe-delay")}
            onContinue={() => navigateToStep("claim-generated")}
          />
        )
      case "claim-generated":
        return <ClaimGeneratedScreen onAnalyzeAnother={() => navigateToStep("upload-schedule")} />
      default:
        return <UploadScheduleScreen onContinue={() => navigateToStep("describe-delay")} />
    }
  }

  return (
    <div className="pt-64">
      {" "}
      {/* Adjust for fixed header */}
      <ProgressIndicator currentStep={currentStepId} />
      <div className="container mx-auto max-w-[1200px] py-32 px-16 md:px-24 lg:px-32">{renderScreen()}</div>
    </div>
  )
}

"use client";

import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import ProgressIndicator from "@/components/layout/progress-indicator";
import FileUploadScreen from "@/components/shared/file-upload-screen";
import DelayInputScreen from "@/components/analysis/delay-input-screen";
import ResultsScreen from "@/components/analysis/results-screen";
import ResultsScreenStream from "@/components/analysis/results-screen-stream";
import ClaimDocumentScreen from "@/components/analysis/claim-document-screen";
import { AnalysisErrorBoundary } from "@/components/shared/error-boundary";

const stepOrder = ["upload-schedule", "describe-delay", "analysis-results", "analysis-results-stream", "claim-generated"];

export default function WizardClient() {
  const params = useParams();
  const router = useRouter();
  const [currentStepId, setCurrentStepId] = useState(1);

  useEffect(() => {
    const currentPath = params.step?.[0] || "upload-schedule";
    const stepIndex = stepOrder.indexOf(currentPath);
    if (stepIndex !== -1) {
      setCurrentStepId(stepIndex + 1);
    } else {
      // Redirect to the first step if the path is invalid
      router.replace("/upload-schedule");
    }
  }, [params.step, router]);

  const navigateToStep = (stepPath: string) => {
    router.push(`/${stepPath}`);
  };

  const renderScreen = () => {
    const currentPath = params.step?.[0] || "upload-schedule";
    switch (currentPath) {
      case "upload-schedule":
        return (
          <AnalysisErrorBoundary>
            <FileUploadScreen onContinue={() => navigateToStep("describe-delay")} />
          </AnalysisErrorBoundary>
        );
      case "describe-delay":
        return (
          <AnalysisErrorBoundary>
            <DelayInputScreen
              onBack={() => navigateToStep("upload-schedule")}
              onContinue={() => navigateToStep("analysis-results")}
              onContinueStream={() => navigateToStep("analysis-results-stream")}
            />
          </AnalysisErrorBoundary>
        );
      case "analysis-results":
        return (
          <AnalysisErrorBoundary>
            <ResultsScreen
              onBack={() => navigateToStep("describe-delay")}
              onContinue={() => navigateToStep("claim-generated")}
            />
          </AnalysisErrorBoundary>
        );
      case "analysis-results-stream":
        return (
          <AnalysisErrorBoundary>
            <ResultsScreenStream
              onBack={() => navigateToStep("describe-delay")}
              onContinue={() => navigateToStep("claim-generated")}
            />
          </AnalysisErrorBoundary>
        );
      case "claim-generated":
        return (
          <AnalysisErrorBoundary>
            <ClaimDocumentScreen onAnalyzeAnother={() => navigateToStep("upload-schedule")} />
          </AnalysisErrorBoundary>
        );
      default:
        return (
          <AnalysisErrorBoundary>
            <FileUploadScreen onContinue={() => navigateToStep("describe-delay")} />
          </AnalysisErrorBoundary>
        );
    }
  };

  return (
    <div className="pt-64">
      <ProgressIndicator currentStep={currentStepId} />
      <div className="container mx-auto max-w-[1200px] py-32 px-16 md:px-24 lg:px-32">
        {renderScreen()}
      </div>
    </div>
  );
}
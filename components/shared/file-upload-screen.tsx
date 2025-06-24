"use client"

import type React from "react"

import { useState, useCallback, type ChangeEvent } from "react"
import { Button } from "@/components/ui/button"
import { UploadCloud, FileText, Loader2, XCircle } from "lucide-react"
import { cn } from "@/lib/utils"
import { apiClient, UploadResponse } from "@/lib/services/api-client"
import { useRouter } from "next/navigation"
import { storeScheduleSummary } from "@/lib/utils/storage"

interface FileUploadScreenProps {
  onContinue: () => void
}

export default function FileUploadScreen({ onContinue }: FileUploadScreenProps) {
  const router = useRouter()
  const [file, setFile] = useState<File | null>(null)
  const [isDragging, setIsDragging] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [loadingMessageIndex, setLoadingMessageIndex] = useState(0)
  const [uploadProgress, setUploadProgress] = useState(0)
  const [sessionId, setSessionId] = useState<string | null>(null)
  const [uploadResponse, setUploadResponse] = useState<UploadResponse | null>(null)

  const loadingMessages = [
    "Reading schedule logic...",
    "Calculating float values...",
    "Mapping dependencies...",
    "Finding critical path...",
    "Analyzing project structure...",
    "Preparing data for analysis..."
  ]

  const handleFileChange = (selectedFile: File | null) => {
    setError(null)
    if (selectedFile) {
      if (selectedFile.name.endsWith(".xer") && selectedFile.size <= 100 * 1024 * 1024) {
        setFile(selectedFile)
      } else if (!selectedFile.name.endsWith(".xer")) {
        setError("Please upload a valid .XER file")
      } else {
        setError("Maximum file size: 100MB")
      }
    }
  }

  const handleDrop = useCallback((event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault()
    event.stopPropagation()
    setIsDragging(false)
    if (event.dataTransfer.files && event.dataTransfer.files[0]) {
      handleFileChange(event.dataTransfer.files[0])
    }
  }, [])

  const handleDragOver = useCallback((event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault()
    event.stopPropagation()
    setIsDragging(true)
  }, [])

  const handleDragLeave = useCallback((event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault()
    event.stopPropagation()
    setIsDragging(false)
  }, [])

  const handleFileInputChange = (event: ChangeEvent<HTMLInputElement>) => {
    if (event.target.files && event.target.files[0]) {
      handleFileChange(event.target.files[0])
    }
  }

  const handleRemoveFile = () => {
    setFile(null)
    setError(null)
    const fileInput = document.getElementById("file-upload") as HTMLInputElement
    if (fileInput) {
      fileInput.value = ""
    }
  }

  const handleContinue = async () => {
    if (!file) return
    
    setIsLoading(true)
    setError(null)
    setUploadProgress(0)

    // Start cycling through loading messages
    const messageInterval = setInterval(() => {
      setLoadingMessageIndex((prevIndex) => (prevIndex + 1) % loadingMessages.length)
    }, 2000)

    try {
      const response = await apiClient.uploadSchedule(file, (progress) => {
        setUploadProgress(progress)
      })

      setUploadResponse(response)
      setSessionId(response.sessionId)
      
      // Store session data using the unified storage utility
      localStorage.setItem('eot-session-id', response.sessionId)
      
      // Store the complete schedule summary (handles localStorage/IndexedDB automatically)
      await storeScheduleSummary(response.sessionId, response.summary)
      
      clearInterval(messageInterval)
      setIsLoading(false)
      
      // Navigate to next step
      onContinue()
    } catch (err) {
      console.error('Upload failed:', err)
      clearInterval(messageInterval)
      setIsLoading(false)
      setError(err instanceof Error ? err.message : 'Upload failed')
    }
  }

  if (isLoading) {
    return (
      <div className="bg-white rounded-lg p-48 shadow-card flex flex-col items-center justify-center min-h-[400px]">
        <Loader2 className="w-48 h-48 text-primary-blue animate-spin mb-16" />
        <p className="text-body-lg font-medium text-text-primary mb-4">Analyzing {file?.name}...</p>
        <p className="text-body-reg text-text-secondary mb-4">{loadingMessages[loadingMessageIndex]}</p>
        {uploadProgress > 0 && uploadProgress < 100 && (
          <div className="w-full max-w-md mb-4">
            <div className="bg-gray-200 rounded-full h-2">
              <div 
                className="bg-primary-blue h-2 rounded-full transition-all duration-300"
                style={{ width: `${uploadProgress}%` }}
              />
            </div>
            <p className="text-sm text-text-secondary mt-2 text-center">
              Uploading... {Math.round(uploadProgress)}%
            </p>
          </div>
        )}
        {uploadResponse && (
          <p className="text-sm text-success-green mt-2">
            Found {uploadResponse.criticalPathCount} critical path activities
          </p>
        )}
      </div>
    )
  }

  return (
    <div className="bg-white rounded-lg p-48 shadow-card">
      {!file ? (
        <>
          <div
            onDrop={handleDrop}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            className={cn(
              "h-240 bg-bg-neutral border-2 border-dashed border-border-neutral rounded-lg flex flex-col items-center justify-center text-center p-16 cursor-pointer",
              isDragging && "border-primary-blue bg-bg-neutral-light",
              isDragging && "border-solid border-primary-blue bg-bg-neutral-darker",
            )}
            onClick={() => document.getElementById("file-upload")?.click()}
          >
            <input type="file" id="file-upload" accept=".xer" className="hidden" onChange={handleFileInputChange} />
            <UploadCloud className={cn("w-48 h-48 mb-16", isDragging ? "text-primary-blue" : "text-text-secondary")} />
            <p className="text-body-lg font-medium text-text-primary">Drop your P6 .XER file here</p>
            <p className="text-body-reg text-text-secondary">or click to browse</p>
            <p className="text-body-sm text-text-secondary mt-4">Maximum file size: 100MB</p>
          </div>
          {error && (
            <div className="mt-16 p-16 bg-error-banner-bg border border-error-banner-border rounded-md text-red-700">
              <div className="flex items-start">
                <XCircle className="w-16 h-16 mr-8 shrink-0 mt-1" />
                <div className="flex-1">
                  <div className="text-body-sm font-medium mb-2">Upload Error</div>
                  <div className="text-body-sm whitespace-pre-line">{error}</div>
                </div>
              </div>
            </div>
          )}
        </>
      ) : (
        <div className="h-240 flex flex-col items-center justify-center text-center p-16">
          <FileText className="w-32 h-32 text-primary-blue mb-12" />
          <p className="text-body-reg font-medium text-text-primary">{file.name}</p>
          <p className="text-body-sm text-text-secondary">{(file.size / (1024 * 1024)).toFixed(1)} MB</p>
          <button onClick={handleRemoveFile} className="mt-8 text-body-sm text-alert-red hover:underline">
            Remove
          </button>
        </div>
      )}
      <div className="mt-32 flex justify-end">
        <Button
          onClick={handleContinue}
          disabled={!file || isLoading}
          className="bg-primary-blue text-white hover:bg-primary-blue-hover px-24 py-12 text-body-reg font-medium rounded-md disabled:bg-border-neutral disabled:cursor-not-allowed active:scale-95 transform transition-transform"
        >
          Analyze Schedule →
        </Button>
      </div>
    </div>
  )
}

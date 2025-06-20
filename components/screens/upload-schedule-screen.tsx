"use client"

import type React from "react"

import { useState, useCallback, type ChangeEvent } from "react"
import { Button } from "@/components/ui/button"
import { UploadCloud, FileText, Loader2, XCircle } from "lucide-react"
import { cn } from "@/lib/utils"

interface UploadScheduleScreenProps {
  onContinue: () => void
}

export default function UploadScheduleScreen({ onContinue }: UploadScheduleScreenProps) {
  const [file, setFile] = useState<File | null>(null)
  const [isDragging, setIsDragging] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [loadingMessageIndex, setLoadingMessageIndex] = useState(0)

  const loadingMessages = [
    "Reading schedule logic...",
    "Calculating float values...",
    "Mapping dependencies...",
    "Finding critical path...",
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

  const handleContinue = () => {
    if (!file) return
    setIsLoading(true)
    // Simulate loading
    const interval = setInterval(() => {
      setLoadingMessageIndex((prevIndex) => (prevIndex + 1) % loadingMessages.length)
    }, 2000)
    setTimeout(() => {
      clearInterval(interval)
      setIsLoading(false)
      onContinue()
    }, 8000) // Simulate 8 seconds of loading
  }

  if (isLoading) {
    return (
      <div className="bg-white rounded-lg p-48 shadow-card flex flex-col items-center justify-center min-h-[400px]">
        <Loader2 className="w-48 h-48 text-primary-blue animate-spin mb-16" />
        <p className="text-body-lg font-medium text-text-primary mb-4">Analyzing {file?.name}...</p>{" "}
        {/* Assuming 2,847 activities */}
        <p className="text-body-reg text-text-secondary">{loadingMessages[loadingMessageIndex]}</p>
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
            <div className="mt-16 p-12 bg-error-banner-bg border border-error-banner-border rounded-md flex items-center text-red-700 text-body-sm">
              <XCircle className="w-16 h-16 mr-8 shrink-0" />
              {error}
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

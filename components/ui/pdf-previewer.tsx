"use client"

import { useState, useEffect, useCallback } from "react"
import { motion, AnimatePresence } from "framer-motion"
import { Expand, Download, FileText, X } from "lucide-react"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"

interface PdfPreviewerProps {
  pdfBlobUrl: string | null
  title: string
  pageCount: number
  generatedAt: Date
  reportContentForPreview: string // For the thumbnail's visual representation
}

const formatGeneratedAt = (date: Date): string => {
  const now = new Date()
  const diffSeconds = Math.round((now.getTime() - date.getTime()) / 1000)
  if (diffSeconds < 60) return `${diffSeconds} seconds ago`
  const diffMinutes = Math.round(diffSeconds / 60)
  if (diffMinutes < 60) return `${diffMinutes} minutes ago`
  const diffHours = Math.round(diffMinutes / 60)
  if (diffHours < 24) return `${diffHours} hours ago`
  return date.toLocaleDateString()
}

export default function PdfPreviewer({
  pdfBlobUrl,
  title,
  pageCount,
  generatedAt,
  reportContentForPreview,
}: PdfPreviewerProps) {
  const [isOpen, setIsOpen] = useState(false)

  const openPanel = useCallback(() => {
    if (pdfBlobUrl) setIsOpen(true)
  }, [pdfBlobUrl])

  const closePanel = useCallback(() => setIsOpen(false), [])

  useEffect(() => {
    const handleEscKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        closePanel()
      }
    }
    if (isOpen) {
      document.body.style.overflow = "hidden"
      document.addEventListener("keydown", handleEscKey)
    } else {
      document.body.style.overflow = ""
    }
    return () => {
      document.body.style.overflow = ""
      document.removeEventListener("keydown", handleEscKey)
    }
  }, [isOpen, closePanel])

  const thumbnailPreviewLines = reportContentForPreview.split("\n").slice(0, 10).join("\n")

  return (
    <>
      {/* Thumbnail View */}
      <div
        className={cn(
          "group relative h-[300px] md:h-[400px] w-full bg-white border border-gray-200 rounded-lg shadow-sm overflow-hidden cursor-pointer transition-all duration-200 ease-out",
          "hover:border-primary-blue hover:shadow-md hover:-translate-y-1",
        )}
        onClick={openPanel}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && openPanel()}
        aria-label={`View document: ${title}`}
      >
        {/* Scaled-down PDF preview placeholder */}
        <div className="absolute inset-0 flex items-center justify-center p-4 md:p-8">
          <div
            className="w-full h-full bg-white shadow-lg origin-top-left md:origin-center"
            style={{ transform: "scale(0.30) translateY(-50%)", transformOrigin: "center center" }} // Adjusted for better centering
          >
            <div className="p-8 md:p-12 border border-gray-300 h-full overflow-hidden">
              <h1 className="text-lg md:text-xl font-bold mb-2 text-gray-800">{title}</h1>
              <p className="text-xs md:text-sm text-gray-600 mb-4">Pages: {pageCount}</p>
              <pre className="text-[8px] md:text-[10px] text-gray-500 whitespace-pre-wrap break-words leading-tight">
                {thumbnailPreviewLines}...
              </pre>
            </div>
          </div>
        </div>

        {/* Bottom gradient overlay */}
        <div className="absolute bottom-0 left-0 right-0 h-1/2 bg-gradient-to-t from-white via-white/80 to-transparent" />

        {/* Floating "View Full Document" button */}
        <div className="absolute bottom-6 left-1/2 -translate-x-1/2 z-10">
          <Button
            variant="default"
            className="bg-primary-blue text-white hover:bg-primary-blue-hover shadow-lg px-4 py-2 md:px-6 md:py-3"
            aria-hidden="true" // Button is part of larger clickable area
            tabIndex={-1}
          >
            <Expand className="w-4 h-4 md:w-5 md:h-5 mr-2" />
            View Full Document
          </Button>
        </div>

        {/* Page count badge */}
        <div className="absolute top-4 right-4 bg-gray-100 text-gray-700 px-3 py-1.5 rounded-full text-xs md:text-sm font-medium flex items-center shadow">
          <FileText className="w-3 h-3 md:w-4 md:h-4 mr-1.5" />
          {pageCount} pages
        </div>
      </div>

      {/* Slide-Out Canvas */}
      <AnimatePresence>
        {isOpen && pdfBlobUrl && (
          <>
            {/* Backdrop */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.3 }}
              className="fixed inset-0 z-40 bg-black/50 backdrop-blur-sm"
              onClick={closePanel}
              aria-label="Close document viewer"
            />

            {/* Panel */}
            <motion.div
              initial={{ x: "100%" }}
              animate={{ x: 0 }}
              exit={{ x: "100%" }}
              transition={{ type: "spring", stiffness: 300, damping: 30, duration: 0.3 }}
              className="fixed top-0 right-0 h-full w-full md:w-[80vw] md:max-w-[1200px] bg-white shadow-2xl z-50 flex flex-col"
              role="dialog"
              aria-modal="true"
              aria-labelledby="pdf-viewer-title"
            >
              {/* Panel Header */}
              <div className="flex items-center justify-between h-64 px-4 md:px-6 bg-white border-b border-gray-200 shrink-0">
                <div>
                  <h2 id="pdf-viewer-title" className="text-lg font-semibold text-text-primary">
                    {title}
                  </h2>
                  <p className="text-sm text-text-secondary">
                    {pageCount} pages • Generated {formatGeneratedAt(generatedAt)}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    variant="default"
                    className="bg-primary-blue text-white hover:bg-primary-blue-hover"
                    onClick={() => {
                      const link = document.createElement("a")
                      link.href = pdfBlobUrl
                      link.download = `${title.replace(/\s+/g, "_") || "EOT_Claim"}.pdf`
                      document.body.appendChild(link)
                      link.click()
                      document.body.removeChild(link)
                    }}
                  >
                    <Download className="w-4 h-4 mr-2" />
                    Download PDF
                  </Button>
                  <Button variant="ghost" size="icon" onClick={closePanel} aria-label="Close document viewer">
                    <X className="w-5 h-5 text-gray-600" />
                  </Button>
                </div>
              </div>

              {/* Panel Body (PDF Content) */}
              <div className="flex-grow bg-gray-100 overflow-y-auto p-2 md:p-4">
                <div className="w-full h-full bg-white shadow-inner">
                  <iframe src={pdfBlobUrl} title={title} className="w-full h-full border-none" />
                </div>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </>
  )
}

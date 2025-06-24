# Streaming Analysis Implementation

This document describes the real-time streaming analysis feature implementation using Vercel AI SDK.

## Overview

The streaming analysis provides real-time feedback to users as AI processes delay information, offering a much better user experience compared to traditional batch processing.

## Architecture

### 1. AI Service Layer (`/lib/services/ai-service.ts`)
- **Modern AI Integration**: Uses Vercel AI SDK with `generateObject` and `streamObject`
- **Type Safety**: Zod schemas ensure structured outputs match TypeScript types
- **Error Handling**: Automatic retries with fallback models
- **Performance**: Optimized token limits and temperature settings

### 2. Prompt Templates (`/lib/prompts/`)
- **Organized Prompts**: Separate files for different AI tasks
- **Dynamic Context**: Templates inject project data and user input
- **Consistency**: Standardized system prompts across the application
- **Maintainability**: Easy to update and test prompts independently

### 3. Streaming API Route (`/app/api/analysis/stream/route.ts`)
- **Server-Sent Events**: Real-time updates via SSE
- **Progressive Data**: Users see analysis progress as it happens
- **Error Resilience**: Proper error handling in streaming format
- **Metadata Tracking**: Analysis ID, duration, confidence scores

### 4. React Integration (`/lib/hooks/use-streaming-analysis.ts`)
- **Custom Hook**: Easy integration with React components
- **State Management**: Tracks loading, errors, and partial data
- **Event Handling**: Processes SSE events and updates UI accordingly
- **Callbacks**: onComplete and onError for custom handling

### 5. UI Components (`/components/analysis/results-screen-stream.tsx`)
- **Real-time Updates**: Visual feedback as analysis progresses
- **Progress Indicators**: Shows completion percentage and status
- **Progressive Disclosure**: UI elements appear as data becomes available
- **Error States**: Clear error handling with retry options

## Key Features

### 1. **Better Organization with Prompt Templates**
```typescript
// Before: Inline prompts mixed with logic
const prompt = `You are an expert...`

// After: Organized, reusable templates
import { createDelayExtractionPrompt } from '@/lib/prompts/delay-extraction'
const prompt = createDelayExtractionPrompt(description, scheduleSummary)
```

### 2. **Type-Safe AI Responses**
```typescript
// Zod schema ensures response matches TypeScript types
const ExtractedDelayDataSchema = z.object({
  delays: z.array(DelaySchema),
  confidence: z.number().min(0).max(1),
  reasoning: z.string()
})

// Automatic validation and type inference
const { object } = await generateObject({
  schema: ExtractedDelayDataSchema,
  // ...
})
```

### 3. **Real-time User Experience**
```typescript
// Users see progress as analysis happens
for await (const partialObject of result.partialObjectStream) {
  // Update UI with partial results
  setState(prev => ({ ...prev, data: partialObject }))
}
```

### 4. **Dual Mode Support**
- **Traditional Mode**: Existing batch processing for compatibility
- **Streaming Mode**: New real-time analysis with toggle switch
- **Seamless Integration**: Users can choose their preferred experience

## Usage

### Accessing Streaming Analysis
1. Navigate to `/describe-delay` 
2. Toggle "Real-time Analysis" switch (enabled by default)
3. Enter delay description
4. Click "Analyze Impact"
5. View real-time progress at `/analysis-results-stream`

### API Endpoints
- **Traditional**: `POST /api/analysis/delay` (batch processing)
- **Streaming**: `POST /api/analysis/stream` (real-time SSE)

### Component Integration
```tsx
// Use the custom hook
const { startAnalysis, isLoading, extractedData, impactAnalysis } = useStreamingAnalysis({
  onComplete: (data) => console.log('Analysis complete:', data),
  onError: (error) => console.error('Analysis failed:', error)
})

// Start analysis
await startAnalysis(sessionId, description, scheduleSummary)
```

## Benefits

1. **Improved User Experience**: Users see progress instead of waiting
2. **Better Error Handling**: Immediate feedback if something goes wrong
3. **Code Organization**: Clear separation of concerns with prompt templates
4. **Type Safety**: Compile-time guarantees for AI responses
5. **Performance**: Streaming reduces perceived latency
6. **Maintainability**: Easier to update and test individual components

## File Structure

```
lib/
├── services/
│   ├── ai-service.ts          # Vercel AI SDK integration
│   └── openai.ts             # Legacy service (backward compatibility)
├── prompts/
│   ├── delay-extraction.ts   # Delay extraction prompts
│   └── impact-analysis.ts    # Impact analysis prompts
└── hooks/
    └── use-streaming-analysis.ts  # React hook for streaming

app/api/analysis/
├── delay/route.ts            # Traditional batch API
└── stream/route.ts           # Streaming SSE API

components/analysis/
├── results-screen.tsx        # Traditional results view
├── results-screen-stream.tsx # Streaming results view
└── delay-input-screen.tsx    # Updated with streaming toggle
```

## Next Steps

1. **Performance Monitoring**: Add metrics to track streaming performance
2. **Caching**: Implement Redis caching for expensive operations
3. **Error Recovery**: Add automatic retry mechanisms
4. **Testing**: Comprehensive test coverage for streaming flows
5. **Documentation**: User guides and developer documentation

## Technical Considerations

- **Rate Limiting**: Streaming endpoints should have appropriate rate limits
- **Resource Management**: Monitor server resources with concurrent streams
- **Error Boundaries**: Ensure UI gracefully handles streaming errors
- **Browser Compatibility**: SSE is well-supported but consider fallbacks
- **Mobile Performance**: Test streaming performance on mobile devices
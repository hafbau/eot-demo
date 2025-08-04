# Time Impact Analysis - Strategy Pattern Integration

## Overview

The Time Impact Analysis (TIA) module has been integrated into the existing EOT platform using the Strategy pattern. This allows the `analyzeDelayImpact` function to automatically select the best analysis method based on the available data.

## How It Works

### 1. Strategy Selection

The system automatically selects the appropriate analysis strategy:

```typescript
// The existing analyzeDelayImpact function now uses strategies
const result = await analyzeDelayImpact(extractedData, scheduleSummary, {
  preferredStrategy: 'Time Impact Analysis', // Optional
  statusDate: new Date('2024-01-15'),       // For TIA
  onProgress: (progress, message) => {       // Progress tracking
    console.log(`${progress}%: ${message}`);
  }
});
```

### 2. Available Strategies

Currently implemented strategies:

1. **Time Impact Analysis (TIA)**
   - Uses CPM calculations for accurate delay impact
   - Requires: activities with durations, relationships, and specific delay dates
   - Provides: detailed critical path analysis, float consumption, affected activities

2. **AI-Based Analysis** 
   - Uses OpenAI GPT-4 for intelligent analysis
   - Always available as fallback
   - Provides: estimated impacts and recommendations

### 3. Strategy Selection Logic

The system selects strategies based on data availability:

```typescript
// Check which strategies are available for your data
const availableStrategies = getAvailableStrategies(extractedData, scheduleSummary);
console.log('Available strategies:', availableStrategies);
// Output: ['Time Impact Analysis', 'AI-Based Analysis']
```

TIA is selected when:
- Schedule has activities with durations
- Activities have predecessor/successor relationships
- Delays have specific start and end dates

## Integration Points

### 1. API Usage

No changes needed to existing API calls. The analysis endpoint automatically uses the best strategy:

```typescript
// app/api/analysis/delay/route.ts - No changes needed!
const impactAnalysis = await analyzeDelayImpact(
  extractedDelays,
  scheduleSummary
);
```

### 2. Adding Strategy Preferences

To force a specific strategy or provide TIA-specific options:

```typescript
// app/api/analysis/delay/route.ts
export async function POST(request: Request) {
  // ... existing code ...
  
  const impactAnalysis = await analyzeDelayImpact(
    extractedDelays,
    scheduleSummary,
    {
      // Force TIA if available
      preferredStrategy: 'Time Impact Analysis',
      
      // TIA-specific options
      statusDate: new Date(body.statusDate || Date.now()),
      analyzeConcurrentDelays: true,
      
      // Progress tracking for UI
      onProgress: (progress, message) => {
        // Could send SSE updates here
      }
    }
  );
  
  // ... rest of the code ...
}
```

### 3. UI Enhancement

Add strategy selection to the UI:

```typescript
// components/analysis/delay-analysis-options.tsx
'use client';

import { useState, useEffect } from 'react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Calendar } from '@/components/ui/calendar';
import { getAvailableStrategies } from '@/lib/services/analysis/impact-analyzer';

interface DelayAnalysisOptionsProps {
  extractedData: any;
  scheduleSummary: any;
  onOptionsChange: (options: any) => void;
}

export function DelayAnalysisOptions({ 
  extractedData, 
  scheduleSummary,
  onOptionsChange 
}: DelayAnalysisOptionsProps) {
  const [strategies, setStrategies] = useState<string[]>([]);
  const [selectedStrategy, setSelectedStrategy] = useState<string>('');
  const [statusDate, setStatusDate] = useState<Date>(new Date());

  useEffect(() => {
    // Get available strategies
    const available = getAvailableStrategies(extractedData, scheduleSummary);
    setStrategies(available);
    setSelectedStrategy(available[0] || '');
  }, [extractedData, scheduleSummary]);

  useEffect(() => {
    onOptionsChange({
      preferredStrategy: selectedStrategy,
      statusDate: selectedStrategy === 'Time Impact Analysis' ? statusDate : undefined
    });
  }, [selectedStrategy, statusDate]);

  return (
    <div className="space-y-4">
      <div>
        <label className="text-sm font-medium">Analysis Method</label>
        <Select value={selectedStrategy} onValueChange={setSelectedStrategy}>
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {strategies.map(strategy => (
              <SelectItem key={strategy} value={strategy}>
                {strategy}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {selectedStrategy === 'Time Impact Analysis' && (
        <div>
          <label className="text-sm font-medium">Status Date</label>
          <Calendar
            mode="single"
            selected={statusDate}
            onSelect={(date) => date && setStatusDate(date)}
            className="rounded-md border"
          />
        </div>
      )}
    </div>
  );
}
```

## Benefits of This Approach

1. **Backward Compatible**: Existing code continues to work without changes
2. **Automatic Selection**: System chooses the best analysis method
3. **Extensible**: Easy to add new analysis strategies
4. **Configurable**: Can override strategy selection when needed
5. **Progressive Enhancement**: Falls back gracefully when data is insufficient

## Adding New Strategies

To add a new analysis strategy:

1. Create a new strategy class:

```typescript
// lib/services/analysis/strategies/window-analysis-strategy.ts
import { ImpactAnalysisStrategy } from './interface';

export class WindowAnalysisStrategy implements ImpactAnalysisStrategy {
  name = 'Window Analysis';

  isApplicable(extractedData, scheduleSummary): boolean {
    // Check if data supports window analysis
    return scheduleSummary.activities.length > 100;
  }

  async analyze(extractedData, scheduleSummary, options?): Promise<ImpactAnalysis> {
    // Implement window analysis logic
  }
}
```

2. Register it in the strategy selector:

```typescript
// lib/services/analysis/strategies/strategy-selector.ts
constructor() {
  this.registerStrategy(new TIAImpactAnalysisStrategy());
  this.registerStrategy(new AIImpactAnalysisStrategy());
  this.registerStrategy(new WindowAnalysisStrategy()); // New!
}
```

## Testing

Run the strategy tests:

```bash
pnpm test lib/services/analysis/__tests__/impact-analyzer.test.ts
```

## Monitoring Strategy Usage

Add logging to track which strategies are being used:

```typescript
// In your API route
const impactAnalysis = await analyzeDelayImpact(extractedDelays, scheduleSummary, {
  onProgress: (progress, message) => {
    console.log(`[Analysis Progress] ${progress}%: ${message}`);
  }
});

// Log which strategy was used
console.log('Analysis completed using strategy:', 
  impactAnalysis.criticalPathImpact.includes('CPM') ? 'TIA' : 'AI');
```

## Future Enhancements

1. **Strategy Analytics**: Track which strategies are used most
2. **Strategy Comparison**: Run multiple strategies and compare results
3. **Hybrid Strategies**: Combine TIA with AI for enhanced insights
4. **User Preferences**: Save preferred strategies per user/project
5. **Strategy Confidence**: Return confidence scores with results

## Troubleshooting

### TIA Not Available

If TIA is not being selected:
1. Check that activities have durations
2. Verify predecessor/successor relationships exist
3. Ensure delay dates are properly formatted
4. Review console logs for strategy selection

### Fallback to AI

The system falls back to AI when:
- No relationships in schedule
- No durations on activities  
- Invalid delay dates
- TIA calculation errors

### Performance

For large schedules (>1000 activities):
- TIA may take longer but provides more accurate results
- Consider implementing progress callbacks
- Use caching for repeated analyses
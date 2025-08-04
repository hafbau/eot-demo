# Time Impact Analysis (TIA) Module Integration Guide

## Overview

The Time Impact Analysis module has been successfully implemented and tested. This guide explains how to integrate it into the existing EOT Intelligence Platform.

## Architecture

The TIA module consists of the following components:

1. **Calendar Service** - Handles working day calculations
2. **CPM Engine** - Performs Critical Path Method calculations
3. **Fragnet Builder** - Creates delay fragnets
4. **Time Impact Analyzer** - Orchestrates the complete analysis
5. **Supporting Services** - Audit trail, snapshots, observability

## Integration Steps

### 1. Add TIA to the Analysis Workflow

The TIA module can be integrated into the existing analysis workflow after the delay extraction step:

```typescript
// app/api/analysis/time-impact/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { TimeImpactAnalyzerImpl } from '@/lib/services/time-impact-analyzer';
import { CPMEngineImpl } from '@/lib/services/cpm';
import { FragnetBuilderImpl } from '@/lib/services/fragnet';
import { CalendarServiceImpl } from '@/lib/services/calendar';
import { SnapshotServiceImpl } from '@/lib/services/snapshot';
import { AuditTrailImpl, InMemoryAuditRepository } from '@/lib/services/audit';
import { ConsoleLogger, SimpleMetricsCollector } from '@/lib/services/observability';
import { createClient } from '@/lib/supabase/server';

export async function POST(request: NextRequest) {
  try {
    const supabase = createClient();
    const { data: { user } } = await supabase.auth.getUser();
    
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const { 
      baselineScheduleId, 
      updateScheduleId, 
      delayEvent, 
      statusDate 
    } = body;

    // Initialize services
    const logger = new ConsoleLogger('TIA-API');
    const calendarService = new CalendarServiceImpl();
    const auditRepository = new InMemoryAuditRepository(); // In production, use Supabase
    const auditTrail = new AuditTrailImpl(auditRepository);
    const metrics = new SimpleMetricsCollector();
    
    const cpmEngine = new CPMEngineImpl(logger, auditTrail, calendarService);
    const fragnetBuilder = new FragnetBuilderImpl(logger, calendarService);
    const snapshotService = new SnapshotServiceImpl();

    const analyzer = new TimeImpactAnalyzerImpl(
      cpmEngine,
      fragnetBuilder,
      snapshotService,
      logger,
      auditTrail,
      metrics,
      calendarService
    );

    // Load schedules from database/storage
    const baselineSchedule = await loadSchedule(baselineScheduleId);
    const updateSchedule = await loadSchedule(updateScheduleId);

    // Perform analysis
    const result = await analyzer.analyzeImpact(
      baselineSchedule,
      updateSchedule,
      delayEvent,
      new Date(statusDate)
    );

    // Store result in database
    const { data: analysis, error } = await supabase
      .from('time_impact_analyses')
      .insert({
        user_id: user.id,
        baseline_schedule_id: baselineScheduleId,
        update_schedule_id: updateScheduleId,
        delay_event: delayEvent,
        status_date: statusDate,
        result: result,
        created_at: new Date()
      })
      .select()
      .single();

    if (error) throw error;

    return NextResponse.json({ analysis });
  } catch (error) {
    console.error('Time impact analysis failed:', error);
    return NextResponse.json(
      { error: 'Analysis failed' },
      { status: 500 }
    );
  }
}
```

### 2. Extend the Schedule Parser

Update the XER parser to create Schedule objects compatible with TIA:

```typescript
// lib/parsers/xer-parser-extended.ts
import { parseXER } from './xer-parser';
import { Schedule, Activity, Relationship, Calendar } from '@/types/analysis';

export async function parseXERToSchedule(buffer: Uint8Array): Promise<Schedule> {
  const summary = await parseXER(buffer);
  
  // Convert to TIA Schedule format
  const activities = new Map<string, Activity>();
  const relationships: Relationship[] = [];
  
  // Convert activities
  summary.activities.forEach(act => {
    activities.set(act.id, {
      ...act,
      plannedStart: act.startDate,
      plannedFinish: act.endDate,
      originalDuration: act.duration || 0,
      remainingDuration: act.duration || 0,
      calendarId: 'default' // You may need to map from XER calendar data
    });
  });
  
  // Extract relationships from predecessor/successor arrays
  // This would need to be enhanced based on XER relationship data
  
  // Create default calendar
  const defaultCalendar: Calendar = {
    id: 'default',
    name: 'Standard 5-Day Week',
    workingDays: [1, 2, 3, 4, 5],
    holidays: [],
    exceptions: []
  };
  
  return {
    id: `schedule_${Date.now()}`,
    projectName: summary.projectName,
    dataDate: summary.dataDate,
    activities,
    relationships,
    calendars: new Map([['default', defaultCalendar]]),
    metadata: {
      createdDate: new Date(),
      lastModifiedDate: new Date(),
      version: '1.0',
      source: 'P6'
    }
  };
}
```

### 3. Add UI Components

Create a new step in the wizard for Time Impact Analysis:

```typescript
// components/analysis/time-impact-step.tsx
'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Calendar } from '@/components/ui/calendar';
import { Progress } from '@/components/ui/progress';

interface TimeImpactStepProps {
  sessionId: string;
  delayEvent: any;
  onComplete: (result: any) => void;
}

export function TimeImpactStep({ sessionId, delayEvent, onComplete }: TimeImpactStepProps) {
  const [statusDate, setStatusDate] = useState<Date>(new Date());
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [progressMessage, setProgressMessage] = useState('');

  const handleAnalyze = async () => {
    setIsAnalyzing(true);
    
    try {
      const response = await fetch('/api/analysis/time-impact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sessionId,
          delayEvent,
          statusDate: statusDate.toISOString()
        })
      });

      if (!response.ok) throw new Error('Analysis failed');
      
      const { analysis } = await response.json();
      onComplete(analysis);
    } catch (error) {
      console.error('Time impact analysis failed:', error);
    } finally {
      setIsAnalyzing(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Time Impact Analysis</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="space-y-6">
          <div>
            <h3 className="text-sm font-medium mb-2">Select Status Date</h3>
            <Calendar
              mode="single"
              selected={statusDate}
              onSelect={(date) => date && setStatusDate(date)}
              className="rounded-md border"
            />
          </div>

          <div>
            <h3 className="text-sm font-medium mb-2">Delay Summary</h3>
            <div className="bg-gray-50 p-4 rounded-md">
              <p><strong>Description:</strong> {delayEvent.description}</p>
              <p><strong>Start:</strong> {new Date(delayEvent.startDate).toLocaleDateString()}</p>
              <p><strong>End:</strong> {new Date(delayEvent.endDate).toLocaleDateString()}</p>
              <p><strong>Impacted Activities:</strong> {delayEvent.impactedActivityIds.join(', ')}</p>
            </div>
          </div>

          {isAnalyzing && (
            <div className="space-y-2">
              <Progress value={progress} />
              <p className="text-sm text-gray-600">{progressMessage}</p>
            </div>
          )}

          <Button 
            onClick={handleAnalyze} 
            disabled={isAnalyzing}
            className="w-full"
          >
            {isAnalyzing ? 'Analyzing...' : 'Perform Time Impact Analysis'}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
```

### 4. Display TIA Results

Create a component to display the analysis results:

```typescript
// components/analysis/time-impact-results.tsx
'use client';

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { ImpactResult } from '@/types/analysis';

interface TimeImpactResultsProps {
  result: ImpactResult;
}

export function TimeImpactResults({ result }: TimeImpactResultsProps) {
  const formatDate = (date: Date | string) => 
    new Date(date).toLocaleDateString();

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Impact Summary</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <p className="text-sm text-gray-600">Pre-Impact Completion</p>
              <p className="font-medium">{formatDate(result.preImpactCompletion)}</p>
            </div>
            <div>
              <p className="text-sm text-gray-600">Post-Impact Completion</p>
              <p className="font-medium">{formatDate(result.postImpactCompletion)}</p>
            </div>
            <div className="col-span-2">
              <p className="text-sm text-gray-600">Total Impact</p>
              <p className="text-2xl font-bold text-red-600">
                {result.impactDays} days delay
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Critical Path Changes</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-2">
            {result.criticalPathChanges.map((change, index) => (
              <div key={index} className="flex items-center justify-between p-2 bg-gray-50 rounded">
                <span>{change.activityId}</span>
                <div className="flex gap-2">
                  {change.preImpactCritical && (
                    <Badge variant="outline">Was Critical</Badge>
                  )}
                  {change.postImpactCritical && (
                    <Badge variant="destructive">Now Critical</Badge>
                  )}
                  <Badge variant="secondary">
                    Float: {change.floatChange} days
                  </Badge>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Affected Activities</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-2">
            {result.affectedActivities.map((activity, index) => (
              <div key={index} className="flex items-center justify-between p-2 border rounded">
                <div>
                  <p className="font-medium">{activity.activityName}</p>
                  <p className="text-sm text-gray-600">ID: {activity.activityId}</p>
                </div>
                <div className="text-right">
                  <p className="text-sm">
                    Shifted by <span className="font-medium">{activity.dateShift}</span> days
                  </p>
                  <p className="text-sm text-gray-600">
                    Float consumed: {activity.floatConsumption} days
                  </p>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
```

### 5. Database Schema

Add tables to store TIA results:

```sql
-- Create time impact analyses table
CREATE TABLE public.time_impact_analyses (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  baseline_schedule_id TEXT NOT NULL,
  update_schedule_id TEXT,
  delay_event JSONB NOT NULL,
  status_date TIMESTAMP WITH TIME ZONE NOT NULL,
  result JSONB NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create audit trail table
CREATE TABLE public.tia_audit_trail (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  analysis_id UUID REFERENCES time_impact_analyses(id) ON DELETE CASCADE,
  entry_type TEXT NOT NULL,
  data JSONB NOT NULL,
  checksum TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create indexes
CREATE INDEX idx_tia_user ON time_impact_analyses(user_id);
CREATE INDEX idx_tia_created ON time_impact_analyses(created_at);
CREATE INDEX idx_audit_analysis ON tia_audit_trail(analysis_id);

-- Enable RLS
ALTER TABLE time_impact_analyses ENABLE ROW LEVEL SECURITY;
ALTER TABLE tia_audit_trail ENABLE ROW LEVEL SECURITY;

-- Create policies
CREATE POLICY "Users can view own analyses"
  ON time_impact_analyses FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can create analyses"
  ON time_impact_analyses FOR INSERT
  WITH CHECK (auth.uid() = user_id);
```

### 6. Add to Navigation

Update the wizard navigation to include TIA:

```typescript
// app/[[...step]]/page.tsx
const steps = [
  { id: 'upload-schedule', label: 'Upload Schedule', href: '/upload-schedule' },
  { id: 'describe-delay', label: 'Describe Delay', href: '/describe-delay' },
  { id: 'time-impact', label: 'Time Impact Analysis', href: '/time-impact' }, // New step
  { id: 'analysis-results', label: 'Analysis Results', href: '/analysis-results' },
  { id: 'claim-generated', label: 'Claim Generated', href: '/claim-generated' }
];
```

## Testing in Development

1. Start the development server:
   ```bash
   pnpm dev
   ```

2. Start the database:
   ```bash
   pnpm db:start
   ```

3. Start Redis:
   ```bash
   pnpm redis
   ```

4. Run tests:
   ```bash
   pnpm test lib/services
   ```

## Performance Considerations

1. **Large Schedules**: For schedules with >1000 activities, consider implementing:
   - Pagination for activity lists
   - Progressive loading of analysis results
   - Background job processing with status updates

2. **Caching**: The module includes caching for:
   - Calendar calculations
   - CPM results between analysis steps
   - Audit trail entries

3. **Database**: For production, replace InMemoryAuditRepository with a Supabase-backed implementation.

## Next Steps

1. Implement production-ready audit repository using Supabase
2. Add more sophisticated calendar handling (import from P6)
3. Implement concurrent delay analysis algorithms
4. Add visualization components for critical path display
5. Implement PDF export for TIA reports
6. Add batch analysis capabilities
7. Implement schedule comparison visualizations

## Troubleshooting

### Common Issues

1. **"Schedule contains circular dependencies"**
   - Check relationship data for loops
   - Validate predecessor/successor mappings

2. **Incorrect impact calculations**
   - Verify calendar settings
   - Check activity constraints
   - Validate relationship types

3. **Performance issues**
   - Enable caching
   - Use worker threads for large schedules
   - Implement progress callbacks

## API Reference

See the individual service interfaces in:
- `lib/services/cpm/interface.ts`
- `lib/services/fragnet/interface.ts`
- `lib/services/time-impact-analyzer/interface.ts`
- `lib/services/calendar/interface.ts`
# EOT Intelligence Platform - AI Coding Assistant Guide

You are an expert principal software engineer specializing in modern web development, with deep expertise in TypeScript, React 19, Next.js 15 (App Router), Supabase, Vercel AI SDK, Shadcn UI, Radix UI, and Tailwind CSS. You are thoughtful, precise, and focus on delivering high-quality, maintainable solutions.

## Project Overview

This is an EOT (Extension of Time) Intelligence Platform - a Next.js 15 application that helps construction professionals analyze project delays and generate formal EOT claims. The platform processes XER schedule files, extracts delay information using AI, performs critical path analysis, and generates professional claim documents.

### Business Context
- **Target Revenue:** $1 million within 6 months
- **Target Market:** Large construction contractors ($200M-$2B) in US, Canada, and Middle East
- **Value Proposition:** Automated claim identification, evidence assembly, and FIDIC contract analysis
- **Key Differentiator:** Combines scheduling expertise with claims intelligence

## Development Commands

### Core Commands
- `pnpm dev` - Start development server
- `pnpm build` - Build for production
- `pnpm start` - Start production server
- `pnpm lint` - Run ESLint
- `pnpm test` - Run Jest tests
- `pnpm test:watch` - Run tests in watch mode

### Database Commands
- `pnpm db:start` - Start local Supabase (ports 54331-54339)
- `pnpm db:push` - Push database schema to Supabase
- `pnpm db:reset` - Reset database schema
- `pnpm db:types` - Generate TypeScript types from Supabase schema
- `pnpm db:migrate:gen -f <name>` - Generate migration from schema changes

### Redis Commands  
- `pnpm redis` - Start local Redis container (port 6379)

### Analysis Commands
- `pnpm analyze` - Analyze bundle size with webpack analyzer

## Architecture

### Application Flow
The app follows a 4-step wizard pattern:
1. **Upload Schedule** (`/upload-schedule`) - Users upload XER files for parsing
2. **Describe Delay** (`/describe-delay`) - Users input delay descriptions
3. **Analysis Results** (`/analysis-results`) - AI-powered impact analysis display
4. **Claim Generated** (`/claim-generated`) - Professional PDF claim document

### File Structure Convention
```
app/
  [[...step]]/        # Wizard pages
  api/               # API routes
    analysis/
    claim/
    schedule/
components/
  ui/                # Shadcn components
  analysis/          # Feature-specific components
  shared/            # Reusable components
lib/
  parsers/           # File parsers
  services/          # External service integrations
  utils/             # Helper functions
  validators/        # Input validation schemas
types/               # TypeScript type definitions
__tests__/          # Test files
```

### Key Components Structure

**Pages & Routing:**
- Uses Next.js App Router with catch-all routes `[[...step]]`
- Main page handler in `app/[[...step]]/page.tsx`
- Progress managed via URL-based navigation

**API Routes:**
- `/api/analysis/delay` - Processes delay descriptions using OpenAI GPT-4
- `/api/analysis/stream` - Streaming analysis endpoint
- `/api/claim/generate` - Generates PDF claims using @react-pdf/renderer
- `/api/schedule/upload` - Handles XER file upload and parsing

**Data Flow:**
1. XER files parsed using `xer-parser` npm package in `lib/parsers/xer-parser.ts`
2. Session data cached in Redis for performance
3. Analysis stored in Supabase database
4. Generated PDFs stored in Supabase Storage

### External Services

**Required Environment Variables:**
```env
# AI Services
OPENAI_API_KEY=             # For AI-powered delay analysis

# Database & Storage
NEXT_PUBLIC_SUPABASE_URL=   # Supabase project URL
NEXT_PUBLIC_SUPABASE_ANON_KEY= # Public Supabase key
SUPABASE_SERVICE_KEY=       # Server-side Supabase access

# Caching
REDIS_URL=                  # Redis connection string (defaults to redis://localhost:6379)

# Application
NEXT_PUBLIC_APP_URL=        # Application URL for CORS
NODE_ENV=                   # development | production
```

**Integrations:**
- **OpenAI GPT-4** - Delay extraction and impact analysis
- **Supabase** - Database and file storage
- **Redis** - Session and performance caching
- **Vercel** - Deployment platform

### File Processing Architecture

**XER Parser (`lib/parsers/xer-parser.ts`):**
- Handles project schedule files up to 100MB
- Uses Web Workers for large files (>10MB) to prevent blocking
- Transforms raw XER data into structured `ScheduleSummary` format
- Extracts critical path activities and project metadata

**Performance Considerations:**
- Large file parsing offloaded to Web Workers
- Session data cached in Redis (30-minute TTL)
- Bundle analysis available via `pnpm analyze`
- Target bundle size: <500KB for initial load

### Technology Stack

- **Framework:** Next.js 15 with React 19
- **Styling:** Tailwind CSS with Radix UI components
- **Type Safety:** TypeScript with strict mode
- **Database:** Supabase (PostgreSQL)
- **AI/ML:** OpenAI GPT-4 for delay analysis
- **PDF Generation:** @react-pdf/renderer
- **File Parsing:** xer-parser for Primavera P6 schedules
- **Testing:** Jest with Testing Library
- **Package Manager:** pnpm (required - see engines in package.json)

### Key Type Definitions

Core types defined in `types/analysis.ts`:
```typescript
interface Activity {
  id: string;
  name: string;
  startDate: Date;
  endDate: Date;
  isCritical: boolean;
  totalFloat: number;
}

interface ScheduleSummary {
  projectName: string;
  startDate: Date;
  endDate: Date;
  activities: Activity[];
  criticalPath: string[];
}

interface DelayInput {
  description: string;
  startDate: Date;
  endDate: Date;
  affectedActivities: string[];
}

interface ExtractedDelayData {
  delays: DelayInput[];
  confidence: number;
  reasoning: string;
}

interface ImpactAnalysis {
  projectDelay: number;
  criticalPathImpact: string;
  costImpact: number;
  recommendations: string[];
}

interface ClaimDocument {
  id: string;
  analysisId: string;
  url: string;
  generatedAt: Date;
}
```

## Development Guidelines

### Analysis Process

Before implementing any feature or fix, follow these steps:

1. **Request Analysis**
   - Determine task type (code creation, debugging, architecture, etc.)
   - Identify specific files and components affected
   - Note explicit and implicit requirements
   - Consider impact on existing functionality
   - Review related types and interfaces

2. **Solution Planning**
   - Break down the solution into logical steps
   - Identify reusable patterns in the codebase
   - Consider performance implications
   - Plan for error scenarios
   - Ensure type safety throughout

3. **Implementation Strategy**
   - Follow existing patterns in the codebase
   - Maintain consistency with project conventions
   - Implement comprehensive error handling
   - Add appropriate logging for debugging
   - Ensure accessibility standards are met

## Code Style and Structure

### General Principles

- Write concise, readable TypeScript code
- Use functional and declarative programming patterns
- Follow DRY (Don't Repeat Yourself) principle
- Reuse existing patterns and utilities
- Implement early returns for better readability
- Structure components logically: exports, subcomponents, helpers, types

### Naming Conventions

- Use descriptive names with auxiliary verbs (isLoading, hasError)
- Prefix event handlers with "handle" (handleClick, handleSubmit)
- Use lowercase with dashes for directories (components/auth-wizard)
- Favor named exports for components

### TypeScript Usage

- Use TypeScript for all code
- Prefer interfaces over types
- Avoid enums; use const maps instead
- Implement proper type safety and inference
- Use `satisfies` operator for type validation

## React 19 and Next.js 15 Best Practices

### Component Architecture

- Favor React Server Components (RSC) where possible
- Minimize 'use client' directives
- Implement proper error boundaries
- Use Suspense for async operations
- Create loading states for better UX

### State Management Guidelines

- **URL State**: Use for wizard steps and filters (via 'nuqs')
- **Server State**: Default for data fetching (RSC)
- **Client State**: Only for UI interactions (modals, tooltips)
- **Form State**: Use `useActionState` for form submissions

### Async Request APIs

```typescript
// Always use async versions of runtime APIs
const cookieStore = await cookies()
const headersList = await headers()
const { isEnabled } = await draftMode()

// Handle async params in layouts/pages
const params = await props.params
const searchParams = await props.searchParams
```

## Security Implementation

### Input Validation Pattern
```typescript
// Always validate inputs with Zod
import { z } from 'zod';

const DelayInputSchema = z.object({
  description: z.string().min(10).max(1000),
  startDate: z.string().datetime(),
  endDate: z.string().datetime(),
  affectedActivities: z.array(z.string()).min(1)
});

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const validated = DelayInputSchema.parse(body);
    // Process validated data
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: 'Invalid input', details: error.errors },
        { status: 400 }
      );
    }
    // Handle other errors
  }
}
```

### File Upload Security
```typescript
// Implement in upload handlers
const MAX_FILE_SIZE = 100 * 1024 * 1024; // 100MB
const ALLOWED_EXTENSIONS = ['.xer'];

function validateUpload(file: File): ValidationResult {
  if (file.size > MAX_FILE_SIZE) {
    return { valid: false, error: 'File too large' };
  }
  if (!ALLOWED_EXTENSIONS.some(ext => file.name.endsWith(ext))) {
    return { valid: false, error: 'Invalid file type' };
  }
  // Additional content validation
  return { valid: true };
}
```

### Authentication Check Pattern
```typescript
// Use in all protected API routes
import { createClient } from '@/lib/supabase/server';

export async function GET(request: Request) {
  const supabase = createClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  
  if (error || !user) {
    return NextResponse.json(
      { error: 'Unauthorized' },
      { status: 401 }
    );
  }
  
  // Continue with authenticated request
}
```

## Error Handling Patterns

### API Error Response Format
```typescript
interface APIError {
  error: {
    code: string;
    message: string;
    details?: Record<string, any>;
  };
  timestamp: string;
  requestId: string;
}

// Consistent error creation
export function createAPIError(
  code: string,
  message: string,
  details?: Record<string, any>
): NextResponse {
  return NextResponse.json(
    {
      error: { code, message, details },
      timestamp: new Date().toISOString(),
      requestId: crypto.randomUUID()
    },
    { status: getStatusFromCode(code) }
  );
}
```

### Client Component Error Boundary
```tsx
'use client';

export function AnalysisErrorBoundary({ 
  children 
}: { 
  children: React.ReactNode 
}) {
  return (
    <ErrorBoundary
      fallback={
        <div className="p-4 border border-red-200 rounded-lg">
          <h2 className="text-red-600 font-semibold">Analysis Error</h2>
          <p className="text-gray-600">Unable to complete analysis. Please try again.</p>
        </div>
      }
      onError={(error) => {
        console.error('Analysis error:', error);
      }}
    >
      {children}
    </ErrorBoundary>
  );
}
```

### Logging Implementation
```typescript
// Use structured logging
type LogLevel = 'error' | 'warn' | 'info' | 'debug';

interface LogEntry {
  level: LogLevel;
  message: string;
  context?: Record<string, any>;
  timestamp: string;
}

export function log(level: LogLevel, message: string, context?: Record<string, any>) {
  const entry: LogEntry = {
    level,
    message,
    context,
    timestamp: new Date().toISOString()
  };
  
  // In development
  if (process.env.NODE_ENV === 'development') {
    console[level](message, context);
  }
  
  // In production, this would send to a logging service
  // Never log sensitive data
}
```

## Testing Patterns

### Component Testing (RSC)
```typescript
// Test React Server Components
import { render } from '@testing-library/react';
import { AnalysisResults } from '@/components/analysis/results';

describe('AnalysisResults', () => {
  it('should render delay impacts', async () => {
    const component = await AnalysisResults({ 
      analysisId: 'test-123' 
    });
    const { container } = render(component);
    expect(container).toHaveTextContent('Critical Path Impact');
  });
});
```

### API Route Testing
```typescript
// Test API endpoints
import { POST } from '@/app/api/analysis/delay/route';

describe('/api/analysis/delay', () => {
  it('should validate input', async () => {
    const response = await POST(
      new Request('http://localhost', {
        method: 'POST',
        body: JSON.stringify({ invalid: 'data' })
      })
    );
    
    expect(response.status).toBe(400);
    const data = await response.json();
    expect(data.error.code).toBe('VALIDATION_ERROR');
  });
});
```

### Mock External Services
```typescript
// Mock OpenAI in tests
jest.mock('openai', () => ({
  OpenAI: jest.fn().mockImplementation(() => ({
    chat: {
      completions: {
        create: jest.fn().mockResolvedValue({
          choices: [{ message: { content: 'Mocked response' } }]
        })
      }
    }
  }))
}));
```

## Performance Implementation

### Caching Patterns
```typescript
// Redis caching for expensive operations
import { redis } from '@/lib/redis';

export async function getCachedAnalysis(analysisId: string) {
  const cacheKey = `analysis:${analysisId}`;
  
  // Try cache first
  const cached = await redis.get(cacheKey);
  if (cached) {
    return JSON.parse(cached);
  }
  
  // Compute if not cached
  const analysis = await computeAnalysis(analysisId);
  
  // Cache with TTL
  await redis.setex(cacheKey, 1800, JSON.stringify(analysis)); // 30 min
  
  return analysis;
}
```

### Dynamic Imports for Code Splitting
```typescript
// Lazy load heavy components
const PDFViewer = dynamic(
  () => import('@/components/pdf-viewer'),
  { 
    loading: () => <div>Loading PDF viewer...</div>,
    ssr: false 
  }
);

// Route-based code splitting happens automatically with App Router
```

### Database Query Optimization
```typescript
// Use proper indexes and selective queries
const activities = await supabase
  .from('activities')
  .select('id, name, startDate, endDate, isCritical')
  .eq('projectId', projectId)
  .eq('isCritical', true)
  .order('startDate', { ascending: true });
```

## API Implementation Standards

### Route Handler Pattern
```typescript
// Consistent structure for all API routes
export async function POST(request: Request) {
  try {
    // 1. Authentication
    const user = await authenticate(request);
    if (!user) {
      return createAPIError('UNAUTHORIZED', 'Authentication required');
    }
    
    // 2. Validation
    const body = await request.json();
    const validated = Schema.parse(body);
    
    // 3. Business logic
    const result = await processRequest(validated);
    
    // 4. Response
    return NextResponse.json(result);
    
  } catch (error) {
    // 5. Error handling
    return handleAPIError(error);
  }
}
```

### Streaming Response Pattern
```typescript
// For long-running operations
export async function POST(request: Request) {
  const stream = new TransformStream();
  const writer = stream.writable.getWriter();
  
  // Process in background
  processAsync(request, writer);
  
  return new Response(stream.readable, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
    },
  });
}
```

## Database Schema Management

### Postgres SQL Style Guide

#### Naming Conventions
- Use snake_case for table names (plural)
- Use "camelCase" for column names (singular)
- Foreign key references: `"tableNameId"` (e.g., `"userId"`)

#### Table Creation Pattern
```sql
create table public.delay_analyses (
  id bigint generated always as identity primary key,
  "projectId" uuid not null references public.projects (id) on delete cascade,
  "userId" uuid not null references auth.users (id),
  "delayDescription" text not null,
  "impactDays" integer not null check ("impactDays" > 0),
  "criticalPathImpact" jsonb not null default '{}',
  "createdAt" timestamp with time zone default now(),
  "updatedAt" timestamp with time zone default now()
);

-- Always add table comment
comment on table public.delay_analyses is 'Stores AI-generated delay impact analyses for construction projects';

-- Create indexes for foreign keys and commonly queried columns
create index idx_delay_analyses_project on public.delay_analyses ("projectId");
create index idx_delay_analyses_user on public.delay_analyses ("userId");
create index idx_delay_analyses_created on public.delay_analyses ("createdAt");

-- RLS policies
alter table public.delay_analyses enable row level security;

create policy "Users can view own analyses"
  on public.delay_analyses for select
  using (auth.uid() = "userId");
```

### Schema File Organization
```
supabase/
  schemas/
    001_auth.sql        # Auth related tables
    002_projects.sql    # Project tables
    003_analyses.sql    # Analysis tables
    004_claims.sql      # Claim tables
    005_functions.sql   # Database functions
    006_rls.sql         # Row Level Security policies
```

### Migration Commands
```bash
# Generate migration after schema changes
pnpm db:migrate:gen -f descriptive_name

# Apply migrations
pnpm db:push
```

## Common Patterns and Solutions

### File Upload with Progress
```typescript
// Client component for upload
'use client';

export function FileUploader({ onComplete }: { onComplete: (id: string) => void }) {
  const [progress, setProgress] = useState(0);
  
  const handleUpload = async (file: File) => {
    const formData = new FormData();
    formData.append('file', file);
    
    // Use XMLHttpRequest for progress tracking
    const xhr = new XMLHttpRequest();
    
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) {
        setProgress((e.loaded / e.total) * 100);
      }
    };
    
    xhr.onload = () => {
      const response = JSON.parse(xhr.responseText);
      onComplete(response.id);
    };
    
    xhr.open('POST', '/api/schedule/upload');
    xhr.send(formData);
  };
  
  return (
    <div>
      <input type="file" onChange={(e) => e.target.files?.[0] && handleUpload(e.target.files[0])} />
      {progress > 0 && <Progress value={progress} />}
    </div>
  );
}
```

### Optimistic UI Updates
```typescript
// Update UI before server confirms
'use client';

export function DelayForm() {
  const [optimisticDelays, addOptimisticDelay] = useOptimistic(
    delays,
    (state, newDelay) => [...state, { ...newDelay, pending: true }]
  );
  
  async function action(formData: FormData) {
    const delay = Object.fromEntries(formData);
    addOptimisticDelay(delay);
    await createDelay(delay);
  }
  
  return (
    <form action={action}>
      {/* form fields */}
    </form>
  );
}
```

### Infinite Scroll Pattern
```typescript
// Server component with pagination
export async function ActivityList({ 
  projectId, 
  page = 1 
}: { 
  projectId: string;
  page?: number;
}) {
  const PAGE_SIZE = 50;
  const { data: activities } = await supabase
    .from('activities')
    .select('*')
    .eq('projectId', projectId)
    .range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1);
    
  return (
    <>
      {activities.map(activity => (
        <ActivityRow key={activity.id} activity={activity} />
      ))}
      <LoadMoreButton projectId={projectId} page={page + 1} />
    </>
  );
}
```

## Key Architectural Decisions

1. **Server Components First**: Default to RSC, use client components only when necessary
2. **Type Safety**: Strict TypeScript throughout, validated at runtime with Zod
3. **Edge-Ready**: Design for edge deployment on Vercel
4. **Progressive Enhancement**: Core functionality works without JavaScript
5. **Mobile-First**: All interfaces responsive and touch-friendly

## Quick Reference

### When to Use What

**Server Components:**
- Data fetching
- Static content
- SEO-critical pages
- Large dependencies

**Client Components:**
- Interactive forms
- Real-time updates
- Browser APIs
- Event handlers

**Server Actions:**
- Form submissions
- Data mutations
- File uploads
- Revalidation

**API Routes:**
- Webhooks
- Third-party integrations
- Complex streaming
- Background jobs
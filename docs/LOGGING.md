# Structured Logging

## Overview
The EOT Intelligence Platform now uses a structured logging system to provide consistent, searchable, and secure logging across the application.

## Usage

### Basic Logger
```typescript
import { logger } from '@/lib/logger';

// Basic logging
logger.info('Operation completed successfully');
logger.warn('Something unexpected happened');
logger.error('Operation failed', error);
logger.debug('Debug information'); // Only in development

// With context
logger.info('User action performed', {
  userId: 'user-123',
  action: 'file-upload',
  fileSize: 1024000
});
```

### Module-Specific Logger
```typescript
import { createModuleLogger } from '@/lib/logger';

const log = createModuleLogger('xer-parser');

log.info('Starting XER parsing', { fileSize: buffer.length });
log.error('Parsing failed', error, { taskId: 'A1000' });
```

### Specialized Logging Methods
```typescript
import { logger } from '@/lib/logger';

// API requests
logger.apiRequest('POST', '/api/schedule/upload', { userId: 'user-123' });
logger.apiError('POST', '/api/schedule/upload', error, { fileSize: 1024 });

// File processing
logger.fileProcessing('parse', 'schedule.xer', { fileSize: 1024000 });

// Performance tracking
logger.performance('xer-parsing', 1500, { activitiesProcessed: 500 });

// Parse errors
logger.parseError('XER Parser', error, { fileName: 'schedule.xer' });
```

## Log Levels

- **debug**: Detailed information for debugging (development only)
- **info**: General information about application flow
- **warn**: Warning conditions that don't stop execution
- **error**: Error conditions that may affect functionality

## Log Format

### Development
Logs are formatted for human readability:
```
[INFO] XER parsing completed successfully {
  "module": "xer-parser",
  "projectName": "Construction Project",
  "totalActivities": 1500,
  "duration": 2300
}
```

### Production
Logs are JSON formatted for log aggregation services:
```json
{
  "level": "info",
  "message": "XER parsing completed successfully",
  "context": {
    "module": "xer-parser",
    "projectName": "Construction Project",
    "totalActivities": 1500,
    "duration": 2300
  },
  "timestamp": "2024-01-15T10:30:00.000Z",
  "requestId": "550e8400-e29b-41d4-a716-446655440000"
}
```

## Security & Privacy

### Automatic Data Sanitization
The logger automatically removes sensitive information:
- `password`, `apiKey`, `token` fields are removed
- Large strings (>1000 chars) are truncated
- File content is never logged, only metadata

### Safe Context Data
Include only necessary debugging information:
```typescript
// ✅ Good - metadata only
log.info('File uploaded', {
  fileName: 'schedule.xer',
  fileSize: 1024000,
  userId: 'user-123'
});

// ❌ Bad - contains file content
log.info('File uploaded', {
  fileName: 'schedule.xer',
  content: fileBuffer // Don't do this
});
```

## Performance Considerations

### Context Size
Keep context objects small to avoid performance impact:
```typescript
// ✅ Good - essential info only
log.info('Processing complete', {
  duration: 1500,
  itemsProcessed: 100
});

// ❌ Bad - too much data
log.info('Processing complete', {
  allProcessedItems: largeArray, // Avoid large objects
  fullConfiguration: config
});
```

### Log Level Usage
- Use `debug` for verbose information (automatically filtered in production)
- Use `info` for important application events
- Use `warn` for recoverable issues
- Use `error` for failures that need attention

## Integration with Monitoring

### Request IDs
All logs include a `requestId` for tracing requests across services:
```typescript
// Logs automatically include request context
logger.info('API request started', { endpoint: '/api/schedule/upload' });
// Result: { ..., "requestId": "550e8400-e29b-41d4-a716-446655440000" }
```

### Performance Tracking
Use the performance logger for monitoring:
```typescript
const startTime = Date.now();
// ... perform operation ...
const duration = Date.now() - startTime;

logger.performance('operation-name', duration, {
  recordsProcessed: count
});
```

## Migration from Console Logging

### Before
```typescript
console.log('Parsing XER file');
console.error('Parse failed:', error);
```

### After
```typescript
const log = createModuleLogger('module-name');
log.info('Parsing XER file', { fileSize: buffer.length });
log.error('Parse failed', error, { fileName: 'schedule.xer' });
```

## Best Practices

1. **Use module loggers** for consistent context
2. **Include relevant metadata** in context objects
3. **Don't log sensitive information** (passwords, API keys, file contents)
4. **Use appropriate log levels** based on severity
5. **Keep context objects small** for performance
6. **Use performance logging** for monitoring critical operations
7. **Include error objects** when logging errors for stack traces
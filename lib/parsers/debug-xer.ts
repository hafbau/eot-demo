// Debug script for XER parsing issues
// This helps identify where the parsing fails

export function debugXERContent(content: string): {
  isValid: boolean;
  issues: string[];
  stats: {
    size: number;
    lines: number;
    hasERMHDR: boolean;
    hasTables: boolean;
    lineEndings: string;
    firstLine: string;
    sampleLines: string[];
  };
} {
  const issues: string[] = [];
  
  if (!content) {
    issues.push('Content is null or undefined');
    return {
      isValid: false,
      issues,
      stats: {
        size: 0,
        lines: 0,
        hasERMHDR: false,
        hasTables: false,
        lineEndings: 'none',
        firstLine: '',
        sampleLines: []
      }
    };
  }

  // Detect line endings
  let lineEndings = 'unknown';
  if (content.includes('\r\n')) {
    lineEndings = 'Windows (\\r\\n)';
  } else if (content.includes('\n')) {
    lineEndings = 'Unix (\\n)';
  } else if (content.includes('\r')) {
    lineEndings = 'Mac (\\r)';
  }

  // Split into lines
  const lines = content.split(/\r\n|\r|\n/);
  const nonEmptyLines = lines.filter(line => line.trim().length > 0);

  // Check for ERMHDR
  const hasERMHDR = lines.some(line => line.startsWith('ERMHDR'));
  if (!hasERMHDR) {
    issues.push('No ERMHDR line found - this may not be a valid XER file');
  }

  // Check for table markers
  const hasTables = lines.some(line => line.startsWith('%T'));
  if (!hasTables) {
    issues.push('No table markers (%T) found - file structure may be invalid');
  }

  // Check for tab-separated values
  const hasTabSeparation = lines.some(line => line.includes('\t'));
  if (!hasTabSeparation) {
    issues.push('No tab characters found - XER files should be tab-separated');
  }

  // Sample problematic lines
  const sampleLines: string[] = [];
  for (let i = 0; i < Math.min(10, lines.length); i++) {
    if (lines[i].trim()) {
      sampleLines.push(`Line ${i + 1}: "${lines[i].substring(0, 100)}${lines[i].length > 100 ? '...' : ''}"`);
    }
  }

  return {
    isValid: issues.length === 0,
    issues,
    stats: {
      size: content.length,
      lines: lines.length,
      hasERMHDR,
      hasTables,
      lineEndings,
      firstLine: lines[0] || '',
      sampleLines
    }
  };
}
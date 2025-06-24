'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';

export function UploadDebug() {
  const [file, setFile] = useState<File | null>(null);
  const [result, setResult] = useState<string>('');
  const [loading, setLoading] = useState(false);

  const testUpload = async () => {
    if (!file) {
      setResult('No file selected');
      return;
    }

    setLoading(true);
    setResult('Starting upload...');

    try {
      // Test with simple fetch first
      const formData = new FormData();
      formData.append('file', file);

      console.log('Testing upload with fetch...');
      
      const response = await fetch('/api/schedule/upload', {
        method: 'POST',
        body: formData
      });

      console.log('Response received:', {
        status: response.status,
        statusText: response.statusText,
        headers: Object.fromEntries(response.headers.entries())
      });

      const text = await response.text();
      console.log('Response body:', text);

      if (response.ok) {
        try {
          const data = JSON.parse(text);
          setResult(`SUCCESS!\n${JSON.stringify(data, null, 2)}`);
        } catch (e) {
          setResult(`SUCCESS but invalid JSON:\n${text}`);
        }
      } else {
        setResult(`FAILED (${response.status}):\n${text}`);
      }
    } catch (error) {
      console.error('Upload error:', error);
      setResult(`ERROR: ${error instanceof Error ? error.message : 'Unknown error'}`);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="p-6 border rounded">
      <h2 className="text-lg font-bold mb-4">Upload Debug Tool</h2>
      
      <div className="mb-4">
        <input
          type="file"
          accept=".xer"
          onChange={(e) => setFile(e.target.files?.[0] || null)}
          className="block w-full"
        />
      </div>

      <div className="mb-4">
        <Button 
          onClick={testUpload} 
          disabled={!file || loading}
          className="mr-2"
        >
          {loading ? 'Testing...' : 'Test Upload'}
        </Button>
        
        <Button 
          onClick={() => setResult('')} 
          variant="outline"
        >
          Clear
        </Button>
      </div>

      {file && (
        <div className="mb-4 p-2 bg-gray-100 rounded">
          <strong>File:</strong> {file.name} ({Math.round(file.size / 1024)}KB)
        </div>
      )}

      {result && (
        <div className="p-4 bg-gray-50 rounded">
          <pre className="text-sm whitespace-pre-wrap">{result}</pre>
        </div>
      )}
    </div>
  );
}
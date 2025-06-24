// XER Parser Worker for processing large files
// This worker processes XER files in a separate thread to avoid blocking the main UI

// Since we can't use ES6 imports in a worker, we need to duplicate the parsing logic
// or load the parser library using importScripts if it's available as a UMD bundle

self.onmessage = async function(e) {
  try {
    const { buffer } = e.data;
    const text = new TextDecoder().decode(buffer);
    
    // For now, we'll send back a message that the worker needs the XER parser to be bundled
    // In a production setup, you would either:
    // 1. Bundle the XER parser as a UMD module and use importScripts
    // 2. Use a build tool to create a worker bundle with all dependencies
    // 3. Implement a simplified parser directly in the worker
    
    self.postMessage({ 
      error: 'Worker-based parsing requires the XER parser to be bundled for web worker usage. Please process this file in the main thread.' 
    });
    
  } catch (error) {
    self.postMessage({ 
      error: 'Failed to parse XER file: ' + (error instanceof Error ? error.message : 'Unknown error') 
    });
  }
};

// Helper function for generating activity IDs
function generateActivityId() {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c) {
    const r = Math.random() * 16 | 0;
    const v = c === 'x' ? r : (r & 0x3 | 0x8);
    return v.toString(16);
  });
}
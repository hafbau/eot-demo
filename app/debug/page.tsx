import { UploadDebug } from '@/components/debug/upload-debug';

export default function DebugPage() {
  return (
    <div className="container mx-auto p-8">
      <h1 className="text-2xl font-bold mb-8">Debug Tools</h1>
      <UploadDebug />
    </div>
  );
}
import { createAdminClient } from '@/lib/supabase/server';

export async function uploadFile(
  file: File,
  bucket: string = 'project-files'
): Promise<{ url: string; path: string }> {
  const supabase = await createAdminClient();
  
  const fileName = `${Date.now()}-${file.name}`;
  const filePath = `uploads/${fileName}`;

  const { data, error } = await supabase.storage
    .from(bucket)
    .upload(filePath, file, {
      cacheControl: '3600',
      upsert: false
    });

  if (error) {
    throw new Error(`Failed to upload file: ${error.message}`);
  }

  const { data: { publicUrl } } = supabase.storage
    .from(bucket)
    .getPublicUrl(filePath);

  return {
    url: publicUrl,
    path: filePath
  };
}

export async function deleteFile(
  path: string,
  bucket: string = 'project-files'
): Promise<void> {
  const supabase = await createAdminClient();
  
  const { error } = await supabase.storage
    .from(bucket)
    .remove([path]);

  if (error) {
    throw new Error(`Failed to delete file: ${error.message}`);
  }
}

export async function getSignedUrl(
  path: string,
  expiresIn: number = 3600,
  bucket: string = 'project-files'
): Promise<string> {
  const supabase = await createAdminClient();
  
  const { data, error } = await supabase.storage
    .from(bucket)
    .createSignedUrl(path, expiresIn);

  if (error) {
    throw new Error(`Failed to create signed URL: ${error.message}`);
  }

  return data.signedUrl;
}
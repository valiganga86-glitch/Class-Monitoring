import { getStore } from '@netlify/blobs';

export default async (req: Request) => {
  const url = new URL(req.url);
  const filename = url.searchParams.get('file');
  
  if (!filename) return new Response('File parameter missing', { status: 400 });

  const store = getStore('reports');
  
  try {
    const blob = await store.get(filename);

    if (!blob) return new Response('Report has not been generated yet', { status: 404 });

    // Convert Blob to ArrayBuffer for safe binary transfer
    const arrayBuffer = await blob.arrayBuffer();

    return new Response(arrayBuffer, {
      headers: {
        'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition': `attachment; filename="${filename}"`
      }
    });
  } catch (error) {
    console.error("Download error:", error);
    return new Response('Failed to download file', { status: 500 });
  }
};
import { getStore } from '@netlify/blobs';

export default async (req: Request) => {
  const url = new URL(req.url);
  const filename = url.searchParams.get('file');
  
  if (!filename) return new Response('File not found', { status: 404 });

  const store = getStore('reports');
  const blob = await store.get(filename);

  if (!blob) return new Response('Report has not been generated yet', { status: 404 });

  return new Response(blob, {
    headers: {
      'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': `attachment; filename="${filename}"`
    }
  });
};
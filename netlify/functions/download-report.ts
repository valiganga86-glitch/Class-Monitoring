import { getStore } from '@netlify/blobs';

export default async (req: Request) => {
  const url = new URL(req.url);
  const filename = url.searchParams.get('file');

  if (!filename) return new Response('File parameter missing', { status: 400 });

  const store = getStore('reports');

  try {
    const blob = await store.get(filename);
    if (!blob) return new Response('Report not generated yet', { status: 404 });

    let arrayBuffer: ArrayBuffer;

    if (typeof (blob as any).arrayBuffer === 'function') {
      arrayBuffer = await (blob as Blob).arrayBuffer();
    } else if (blob instanceof ArrayBuffer) {
      arrayBuffer = blob;
    } else if (ArrayBuffer.isView(blob)) {
      arrayBuffer = blob.buffer.slice(
        blob.byteOffset,
        blob.byteOffset + blob.byteLength
      ) as ArrayBuffer;
    } else {
      arrayBuffer = new TextEncoder().encode(String(blob)).buffer;
    }

    return new Response(arrayBuffer, {
      headers: {
        'Content-Type':
          'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition': `attachment; filename="${filename}"`,
        'Cache-Control': 'no-store'
      }
    });
  } catch (error) {
    console.error('Download error:', error);
    return new Response('Failed to download file', { status: 500 });
  }
};
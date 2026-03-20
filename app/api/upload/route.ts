import { NextRequest, NextResponse } from 'next/server';
import { writeFile, readFile, unlink } from 'fs/promises';
import path from 'path';

const UPLOAD_DIR = path.join(process.cwd(), 'public', 'uploads');
const METADATA_FILE = path.join(process.cwd(), 'data.json');

interface UploadItem {
  id: string;
  filename: string;
  description: string;
  type: string;
  uploadedAt: string;
}

async function readMetadata(): Promise<UploadItem[]> {
  try {
    const data = await readFile(METADATA_FILE, 'utf-8');
    return JSON.parse(data);
  } catch {
    return [];
  }
}

async function writeMetadata(metadata: UploadItem[]) {
  await writeFile(METADATA_FILE, JSON.stringify(metadata, null, 2));
}

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const file = formData.get('file') as File;
    const description = formData.get('description') as string;

    if (!file) {
      return NextResponse.json({ error: 'No file provided' }, { status: 400 });
    }

    const filename = `${Date.now()}-${file.name}`;
    const filepath = path.join(UPLOAD_DIR, filename);

    // Save file
    const bytes = await file.arrayBuffer();
    await writeFile(filepath, Buffer.from(bytes));

    // Read existing metadata
    let metadata: UploadItem[] = [];
    try {
      const data = await readFile(METADATA_FILE, 'utf-8');
      metadata = JSON.parse(data);
    } catch {
      // File doesn't exist, start with empty array
    }

    // Add new item
    const newItem: UploadItem = {
      id: Date.now().toString(),
      filename,
      description: description || '',
      type: file.type,
      uploadedAt: new Date().toISOString(),
    };
    metadata.push(newItem);

    // Save metadata
    await writeMetadata(metadata);

    return NextResponse.json({ success: true, item: newItem });
  } catch (error) {
    console.error('Upload error:', error);
    return NextResponse.json({ error: 'Upload failed' }, { status: 500 });
  }
}

export async function GET() {
  const metadata = await readMetadata();
  return NextResponse.json(metadata);
}

export async function DELETE(request: NextRequest) {
  const id = request.nextUrl.searchParams.get('id');
  if (!id) {
    return NextResponse.json({ error: 'Missing id' }, { status: 400 });
  }

  const metadata = await readMetadata();
  const itemIndex = metadata.findIndex((item) => item.id === id);

  if (itemIndex === -1) {
    return NextResponse.json({ error: 'File not found' }, { status: 404 });
  }

  const [removed] = metadata.splice(itemIndex, 1);
  await writeMetadata(metadata);

  try {
    await unlink(path.join(UPLOAD_DIR, removed.filename));
  } catch {
    // ignore missing file
  }

  return NextResponse.json({ success: true });
}

export async function PATCH(request: NextRequest) {
  try {
    const body = await request.json();
    const id = body.id as string;
    const description = body.description as string;

    if (!id || description === undefined) {
      return NextResponse.json({ error: 'Invalid request' }, { status: 400 });
    }

    const metadata = await readMetadata();
    const index = metadata.findIndex((item) => item.id === id);
    if (index === -1) {
      return NextResponse.json({ error: 'File not found' }, { status: 404 });
    }

    metadata[index].description = description;
    await writeMetadata(metadata);

    return NextResponse.json({ success: true, item: metadata[index] });
  } catch (error) {
    console.error('Update error:', error);
    return NextResponse.json({ error: 'Update failed' }, { status: 500 });
  }
}

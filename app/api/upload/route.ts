import { NextRequest, NextResponse } from 'next/server';
import { writeFile, unlink } from 'fs/promises';
import path from 'path';
import { createClient } from '@supabase/supabase-js';

const UPLOAD_DIR = path.join(process.cwd(), 'public', 'uploads');

const supabaseUrl = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseServiceRoleKey =
  process.env.SUPABASE_SERVICE_ROLE_KEY ||
  process.env.SUPABASE_SECRET_KEY ||
  process.env.POSTGRES_PRISMA_URL;

if (!supabaseUrl || !supabaseServiceRoleKey) {
  throw new Error('Supabase environment variables are not set: SUPABASE_URL/SUPABASE_SERVICE_ROLE_KEY');
}

const supabase = createClient(supabaseUrl, supabaseServiceRoleKey, {
  auth: { persistSession: false },
});

interface UploadItem {
  id: string;
  filename: string;
  description: string;
  type: string;
  uploaded_at: string;
}

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const file = formData.get('file') as File;
    const description = (formData.get('description') as string) || '';

    if (!file) {
      return NextResponse.json({ error: 'No file provided' }, { status: 400 });
    }

    const filename = `${Date.now()}-${file.name}`;
    const filepath = path.join(UPLOAD_DIR, filename);

    const bytes = await file.arrayBuffer();
    await writeFile(filepath, Buffer.from(bytes));

    const { data, error } = await supabase
      .from('uploads')
      .insert([{ filename, description, type: file.type, uploaded_at: new Date().toISOString() }])
      .select()
      .single();

    if (error) {
      console.error('Supabase insert error:', error);
      return NextResponse.json({ error: 'Metadata insert failed' }, { status: 500 });
    }

    return NextResponse.json({ success: true, item: data });
  } catch (error) {
    console.error('Upload error:', error);
    return NextResponse.json({ error: 'Upload failed' }, { status: 500 });
  }
}

export async function GET() {
  try {
    const { data, error } = await supabase
      .from('uploads')
      .select('*')
      .order('uploaded_at', { ascending: false });

    if (error) {
      console.error('Supabase select error:', error);
      return NextResponse.json({ error: error.message || 'Failed to fetch uploads' }, { status: 500 });
    }

    return NextResponse.json(data);
  } catch (error) {
    console.error('GET upload error:', error);
    return NextResponse.json({ error: 'Unexpected error fetching uploads' }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const id = request.nextUrl.searchParams.get('id');
    if (!id) {
      return NextResponse.json({ error: 'Missing id' }, { status: 400 });
    }

    const { data: found, error: fetchError } = await supabase
      .from('uploads')
      .select('filename')
      .eq('id', id)
      .single();

    if (fetchError || !found) {
      return NextResponse.json({ error: 'File not found' }, { status: 404 });
    }

    const { error: deleteError } = await supabase.from('uploads').delete().eq('id', id);

    if (deleteError) {
      console.error('Supabase delete error:', deleteError);
      return NextResponse.json({ error: 'Delete failed' }, { status: 500 });
    }

    try {
      await unlink(path.join(UPLOAD_DIR, found.filename));
    } catch {
      // ignore if file missing locally
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('DELETE upload error:', error);
    return NextResponse.json({ error: 'Unexpected delete error' }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const body = await request.json();
    const id = body.id as string;
    const description = body.description as string;

    if (!id || description === undefined) {
      return NextResponse.json({ error: 'Invalid request' }, { status: 400 });
    }

    const { data, error } = await supabase
      .from('uploads')
      .update({ description })
      .eq('id', id)
      .select()
      .single();

    if (error) {
      console.error('Supabase update error:', error);
      return NextResponse.json({ error: 'Update failed' }, { status: 500 });
    }

    return NextResponse.json({ success: true, item: data });
  } catch (error) {
    console.error('Update error:', error);
    return NextResponse.json({ error: 'Update failed' }, { status: 500 });
  }
}


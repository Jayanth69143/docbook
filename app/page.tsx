'use client';

import { useState, useEffect } from 'react';

interface UploadItem {
  id: string;
  filename: string;
  description: string;
  type: string;
  uploadedAt: string;
}

export default function Home() {
  const [uploads, setUploads] = useState<UploadItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const [droppedFile, setDroppedFile] = useState<File | null>(null);

  async function fetchUploads() {
    try {
      const res = await fetch('/api/upload');
      if (!res.ok) {
        console.error('Failed to fetch uploads:', res.status);
        setUploads([]);
        return;
      }
      const data = await res.json();
      setUploads(Array.isArray(data) ? data : []);
    } catch (error) {
      console.error('Error fetching uploads:', error);
      setUploads([]);
    }
  }

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    fetchUploads();
  }, []);

  const handleDrag = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setDragActive(true);
    } else if (e.type === 'dragleave') {
      setDragActive(false);
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      setDroppedFile(e.dataTransfer.files[0]);
      e.dataTransfer.clearData();
    }
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setLoading(true);

    const form = e.currentTarget;
    const descriptionInput = form.elements.namedItem('description') as HTMLTextAreaElement;
    const fileInput = form.elements.namedItem('file') as HTMLInputElement;
    const file = (fileInput.files && fileInput.files.length > 0) ? fileInput.files[0] : droppedFile;

    if (!file) {
      alert('Please select or drop a file');
      setLoading(false);
      return;
    }

    const formData = new FormData();
    formData.append('file', file);
    formData.append('description', descriptionInput.value);

    const res = await fetch('/api/upload', {
      method: 'POST',
      body: formData,
    });

    if (res.ok) {
      await fetchUploads();
      form.reset();
      setDroppedFile(null);
    } else {
      alert('Upload failed');
    }
    setLoading(false);
  };

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDescription, setEditDescription] = useState('');
  const [searchTerm, setSearchTerm] = useState('');

  const isImage = (type: string) => type.startsWith('image/');

  const previewFile = (item: UploadItem) => {
    window.open(`/uploads/${item.filename}`, '_blank');
  };

  const deleteFile = async (id: string) => {
    if (!confirm('Delete this file forever?')) return;

    const res = await fetch(`/api/upload?id=${id}`, { method: 'DELETE' });
    if (res.ok) {
      await fetchUploads();
    } else {
      alert('Delete failed');
    }
  };

  const startEdit = (item: UploadItem) => {
    setEditingId(item.id);
    setEditDescription(item.description);
  };

  const cancelEdit = () => {
    setEditingId(null);
    setEditDescription('');
  };

  const saveEdit = async (id: string) => {
    const res = await fetch('/api/upload', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, description: editDescription }),
    });

    if (res.ok) {
      cancelEdit();
      await fetchUploads();
    } else {
      alert('Update failed');
    }
  };

  const filteredUploads = uploads.filter((item) => {
    const q = searchTerm.toLowerCase();
    return (
      item.filename.toLowerCase().includes(q) ||
      item.description.toLowerCase().includes(q)
    );
  });

  return (
    <div className="min-h-screen bg-gray-100">
      <header className="bg-blue-600 text-white">
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="text-2xl font-bold">DocBook.online</div>
          {/* No login/registration buttons per request */}
        </div>
      </header>

      <main className="max-w-7xl mx-auto p-6 text-gray-900">
        <h1 className="text-3xl font-bold mb-4 text-black">Public Files</h1>

        <div className="mb-6">
          <input
            type="text"
            placeholder="Search files..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full max-w-lg rounded border border-gray-300 px-4 py-2 focus:outline-none focus:border-blue-500"
          />
        </div>

        <form onSubmit={handleSubmit} className="bg-white p-6 rounded-lg shadow-md mb-8">
          <div
            onDragEnter={handleDrag}
            onDragOver={handleDrag}
            onDragLeave={handleDrag}
            onDrop={handleDrop}
            className={`mb-4 border-dashed border-2 rounded p-6 text-center ${
              dragActive ? 'border-blue-500 bg-blue-50' : 'border-gray-300 bg-white'
            }`}
          >
            <label className="block text-sm font-medium mb-2">File</label>
            <p className="text-sm text-gray-600 mb-2">
              Drag and drop a file here, or click to choose a file.
            </p>
            <input
              type="file"
              name="file"
              accept="image/*,.pdf,.doc,.docx,.txt"
              className="w-full p-2 border rounded"
            />
            {droppedFile && (
              <p className="text-sm text-green-600 mt-2">Dropped: {droppedFile.name}</p>
            )}
          </div>
          <div className="mb-4">
            <label className="block text-sm font-medium mb-2">Description</label>
            <textarea
              name="description"
              rows={3}
              className="w-full p-2 border rounded"
              placeholder="Add a description..."
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="bg-blue-500 text-white px-4 py-2 rounded hover:bg-blue-600 disabled:opacity-50"
          >
            {loading ? 'Uploading...' : 'Upload'}
          </button>
        </form>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredUploads.length === 0 ? (
            <p className="text-gray-500">No files found.</p>
          ) : (
            filteredUploads.map((item) => (
              <div key={item.id} className="bg-white p-4 rounded-lg shadow-md">
                {isImage(item.type) ? (
                  <img
                    src={`/uploads/${item.filename}`}
                    alt={item.description}
                    className="w-full h-48 object-cover rounded mb-4"
                  />
                ) : (
                  <div className="w-full h-48 bg-gray-200 rounded mb-4 flex items-center justify-center">
                    <span className="text-gray-500">Document</span>
                  </div>
                )}

                {editingId === item.id ? (
                  <>
                    <textarea
                      value={editDescription}
                      onChange={(e) => setEditDescription(e.target.value)}
                      className="w-full p-2 border rounded mb-3"
                    />
                    <div className="flex gap-2">
                      <button
                        onClick={() => saveEdit(item.id)}
                        className="bg-green-500 text-white px-3 py-1 rounded hover:bg-green-600"
                      >
                        Save
                      </button>
                      <button
                        onClick={cancelEdit}
                        className="bg-gray-300 text-black px-3 py-1 rounded hover:bg-gray-400"
                      >
                        Cancel
                      </button>
                    </div>
                  </>
                ) : (
                  <>
                    <p className="text-sm text-gray-600 mb-2">{item.description || 'No description'}</p>
                    <div className="flex items-center gap-2 mb-3">
                      <button
                        onClick={() => startEdit(item)}
                        className="text-sm text-blue-500 hover:underline"
                      >
                        Edit
                      </button>
                      <button
                        onClick={() => deleteFile(item.id)}
                        className="text-sm text-red-500 hover:underline"
                      >
                        Delete
                      </button>
                      <button
                        onClick={() => previewFile(item)}
                        className="text-sm text-indigo-500 hover:underline"
                      >
                        Preview
                      </button>
                    </div>
                  </>
                )}

                <a
                  href={`/uploads/${item.filename}`}
                  download
                  className="text-blue-500 hover:underline"
                >
                  Download
                </a>
                <p className="text-xs text-gray-400 mt-2">
                  Uploaded: {new Date(item.uploadedAt).toLocaleString()}
                </p>
              </div>
            ))
          )}
        </div>
      </main>
    </div>
  );
}

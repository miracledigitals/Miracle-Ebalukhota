import React, { useState, useCallback } from 'react';
import { UploadCloud, AlertCircle } from 'lucide-react';

interface FileUploadProps {
  onFileChange: (file: File | null) => void;
}

const SUPPORTED_MIME_TYPES = [
  'text/plain',
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'text/markdown',
  'application/rtf',
  'text/rtf',
];
const SUPPORTED_EXTENSIONS = ['.txt', '.doc', '.docx', '.md', '.rtf', '.pdf'];
const MAX_FILE_SIZE_MB = 15;
const MAX_FILE_SIZE_BYTES = MAX_FILE_SIZE_MB * 1024 * 1024;


const FileUpload: React.FC<FileUploadProps> = ({ onFileChange }) => {
  const [isDragging, setIsDragging] = useState(false);
  const [fileName, setFileName] = useState('');
  const [error, setError] = useState<string>('');

  const validateFile = (file: File): { valid: boolean; error?: string } => {
    if (file.size > MAX_FILE_SIZE_BYTES) {
        return { valid: false, error: `File is too large. Please select a file smaller than ${MAX_FILE_SIZE_MB}MB.` };
    }

    const fileExtension = '.' + file.name.split('.').pop()?.toLowerCase();
    if (SUPPORTED_MIME_TYPES.includes(file.type) || SUPPORTED_EXTENSIONS.includes(fileExtension)) {
      return { valid: true };
    }

    return { valid: false, error: 'Unsupported file type. Please upload a TXT, DOC, DOCX, PDF, RTF, or MD file.' };
  };

  const handleFile = useCallback((file: File | null) => {
    if (!file) {
      setFileName('');
      setError('');
      onFileChange(null);
      return;
    }

    const validationResult = validateFile(file);
    if (validationResult.valid) {
      setFileName(file.name);
      setError('');
      onFileChange(file);
    } else {
      setFileName('');
      setError(validationResult.error || 'Invalid file.');
      onFileChange(null);
    }
  }, [onFileChange]);

  const handleDrag = useCallback((e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setIsDragging(true);
    } else if (e.type === 'dragleave') {
      setIsDragging(false);
    }
  }, []);

  const handleDrop = useCallback((e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFile(e.dataTransfer.files[0]);
    }
  }, [handleFile]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      handleFile(e.target.files[0]);
    } else {
      handleFile(null);
    }
  };

  return (
    <div
      onDragEnter={handleDrag}
      onDragOver={handleDrag}
      onDragLeave={handleDrag}
      onDrop={handleDrop}
      className={`border-2 border-dashed rounded-xl p-8 text-center transition-colors duration-300 ${isDragging ? 'border-blue-500 bg-slate-700/50' : 'border-slate-600 bg-slate-800/50 hover:border-slate-500'}`}
    >
      <input
        type="file"
        id="file-upload"
        className="hidden"
        onChange={handleChange}
        accept=".txt,.doc,.docx,.md,.rtf,.pdf"
      />
      <label htmlFor="file-upload" className="cursor-pointer flex flex-col items-center justify-center gap-4">
        <UploadCloud className={`w-12 h-12 transition-colors ${isDragging ? 'text-blue-400' : 'text-slate-500'}`} />
        <p className="text-slate-300">
          <span className="font-semibold text-blue-400">Click to upload</span> or drag and drop
        </p>
        <p className="text-xs text-slate-500">Supported: TXT, DOC, DOCX, PDF (including scans), RTF, MD (Max {MAX_FILE_SIZE_MB}MB)</p>
        
        {fileName && !error && <p className="text-sm text-green-400 mt-2">Selected: {fileName}</p>}

        {error && (
            <div className="flex items-center gap-2 text-red-400 bg-red-900/50 p-3 rounded-lg mt-2">
                <AlertCircle size={20}/>
                <p className="text-sm">{error}</p>
            </div>
        )}
      </label>
    </div>
  );
};

export default FileUpload;
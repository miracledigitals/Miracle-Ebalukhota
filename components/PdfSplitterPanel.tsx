import React, { useState, useCallback } from 'react';
import SinglePdfUpload from './SinglePdfUpload';
import Loader from './Loader';
import { Scissors, File, AlertCircle } from 'lucide-react';

type SplitMode = 'range' | 'extract' | 'single';

const PdfSplitterPanel: React.FC = () => {
    const [file, setFile] = useState<File | null>(null);
    const [pageCount, setPageCount] = useState<number>(0);
    const [splitMode, setSplitMode] = useState<SplitMode>('range');
    const [rangeInput, setRangeInput] = useState<string>('');
    const [extractInput, setExtractInput] = useState<string>('');
    const [isLoading, setIsLoading] = useState<boolean>(false);
    const [error, setError] = useState<string>('');
    const [loaderText, setLoaderText] = useState<string>('');
    const [previewUrl, setPreviewUrl] = useState<string>('');


    const handleFileChange = useCallback(async (selectedFile: File | null) => {
        setFile(selectedFile);
        setPageCount(0);
        setError('');
        setRangeInput('');
        setExtractInput('');
        setPreviewUrl('');
        if (selectedFile) {
            setIsLoading(true);
            setLoaderText('Analyzing PDF...');
            try {
                // @ts-ignore
                const { PDFDocument } = window.PDFLib;
                const arrayBuffer = await selectedFile.arrayBuffer();
                const pdf = await PDFDocument.load(arrayBuffer, { ignoreEncryption: true });
                setPageCount(pdf.getPageCount());

                // Generate preview
                // @ts-ignore
                const { pdfjsLib } = window;
                if (!pdfjsLib) throw new Error("PDF rendering library not available.");
                pdfjsLib.GlobalWorkerOptions.workerSrc = `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.5.136/pdf.worker.mjs`;

                const loadingTask = pdfjsLib.getDocument(arrayBuffer);
                const pdfForPreview = await loadingTask.promise;
                const firstPage = await pdfForPreview.getPage(1);
                
                const scale = 0.5; // Small scale for thumbnail
                const viewport = firstPage.getViewport({ scale });
                
                const canvas = document.createElement('canvas');
                const context = canvas.getContext('2d');
                if (!context) throw new Error("Could not create canvas context for preview.");

                canvas.height = viewport.height;
                canvas.width = viewport.width;

                await firstPage.render({ canvasContext: context, viewport }).promise;

                setPreviewUrl(canvas.toDataURL('image/jpeg'));

            } catch (err) {
                setError("Could not read PDF. It may be corrupted or password-protected.");
                setFile(null);
            } finally {
                setIsLoading(false);
            }
        }
    }, []);
    
    const triggerDownload = (blob: Blob, filename: string) => {
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    };

    const parsePageSelection = (): number[] => {
        const indices = new Set<number>();
        if (splitMode === 'range') {
            if (!rangeInput.trim()) throw new Error("Please enter a page range.");
            const parts = rangeInput.split('-').map(p => p.trim());
            if (parts.length > 2) throw new Error("Invalid range format. Use 'start-end'.");
            const start = parseInt(parts[0], 10);
            const end = parts[1] ? parseInt(parts[1], 10) : start;
            if (isNaN(start) || isNaN(end)) throw new Error("Page numbers must be numeric.");
            if (start <= 0 || end <= 0 || start > pageCount || end > pageCount) throw new Error(`Page numbers must be between 1 and ${pageCount}.`);
            if (start > end) throw new Error("Start page cannot be greater than end page.");
            for (let i = start; i <= end; i++) {
                indices.add(i - 1);
            }
        } else if (splitMode === 'extract') {
            if (!extractInput.trim()) throw new Error("Please enter page numbers or ranges to extract.");
            const segments = extractInput.split(',').map(s => s.trim());
            for (const segment of segments) {
                if (segment.includes('-')) {
                    const parts = segment.split('-').map(p => p.trim());
                    if (parts.length !== 2) throw new Error(`Invalid range format: '${segment}'.`);
                    const start = parseInt(parts[0], 10);
                    const end = parseInt(parts[1], 10);
                    if (isNaN(start) || isNaN(end)) throw new Error(`Non-numeric page in range: '${segment}'.`);
                    if (start <= 0 || end <= 0 || start > pageCount || end > pageCount) throw new Error(`Page numbers must be between 1 and ${pageCount}.`);
                    if (start > end) throw new Error(`Invalid range: start > end in '${segment}'.`);
                    for (let i = start; i <= end; i++) {
                        indices.add(i - 1);
                    }
                } else {
                    const page = parseInt(segment, 10);
                    if (isNaN(page)) throw new Error(`Non-numeric page number: '${segment}'.`);
                    if (page <= 0 || page > pageCount) throw new Error(`Page number ${page} is out of bounds (1-${pageCount}).`);
                    indices.add(page - 1);
                }
            }
        }
        if (indices.size === 0) throw new Error("No pages were selected for extraction.");
        return Array.from(indices).sort((a, b) => a - b);
    };

    const handleSplit = useCallback(async () => {
        if (!file) return;
        setIsLoading(true);
        setError('');
        setLoaderText('Preparing to split...');
        try {
            // @ts-ignore
            const { PDFDocument } = window.PDFLib;
            // @ts-ignore
            const { JSZip } = window;
            const fileName = file.name.replace(/\.pdf$/i, '');
            const originalPdfBytes = await file.arrayBuffer();
            
            if (splitMode === 'single') {
                const zip = new JSZip();
                const originalPdf = await PDFDocument.load(originalPdfBytes);
                for (let i = 0; i < originalPdf.getPageCount(); i++) {
                    setLoaderText(`Processing page ${i + 1} of ${pageCount}...`);
                    const newPdf = await PDFDocument.create();
                    const [copiedPage] = await newPdf.copyPages(originalPdf, [i]);
                    newPdf.addPage(copiedPage);
                    const pdfBytes = await newPdf.save();
                    zip.file(`${fileName}_page_${i + 1}.pdf`, pdfBytes);
                }
                setLoaderText('Creating ZIP file...');
                const zipBlob = await zip.generateAsync({ type: 'blob' });
                triggerDownload(zipBlob, `${fileName}_split_pages.zip`);
            } else {
                const pageIndices = parsePageSelection();
                const originalPdf = await PDFDocument.load(originalPdfBytes);
                const newPdf = await PDFDocument.create();
                const copiedPages = await newPdf.copyPages(originalPdf, pageIndices);
                copiedPages.forEach(page => newPdf.addPage(page));
                const pdfBytes = await newPdf.save();
                const blob = new Blob([pdfBytes], { type: 'application/pdf' });
                triggerDownload(blob, `${fileName}_extracted.pdf`);
            }
        } catch (err: any) {
            setError(err.message || "An unexpected error occurred during splitting.");
        } finally {
            setIsLoading(false);
        }
    }, [file, splitMode, rangeInput, extractInput, pageCount]);

    const isSplitDisabled = () => {
        if (isLoading || !file || pageCount === 0) return true;
        if (splitMode === 'range' && !rangeInput.trim()) return true;
        if (splitMode === 'extract' && !extractInput.trim()) return true;
        return false;
    };

    return (
        <div className="space-y-8">
            <div>
                <h2 className="text-2xl font-bold text-slate-100">PDF Splitter</h2>
                <p className="mt-2 text-slate-400">Extract pages or split your entire PDF into separate files. Fast, secure, and client-side.</p>
            </div>

            <SinglePdfUpload onFileChange={handleFileChange} fileName={file?.name || ''} />

            {isLoading && !file && <Loader text={loaderText} />}
            
            {file && pageCount > 0 && (
                <div className="bg-slate-800 p-6 rounded-lg border border-slate-700 space-y-6 animate-fade-in">
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-start">
                        <div className="md:col-span-2">
                            <h3 className="font-semibold text-slate-200">File Ready to Split:</h3>
                            <p className="text-sm text-slate-400 truncate flex items-center gap-2 mt-2">
                               <File size={14}/> {file.name} ({pageCount} pages)
                            </p>
                        </div>
                        {previewUrl && (
                            <div className="md:col-span-1">
                                <h4 className="font-semibold text-slate-300 text-sm mb-2">Page 1 Preview:</h4>
                                <img 
                                    src={previewUrl} 
                                    alt="First page preview" 
                                    className="rounded-md border border-slate-600 shadow-lg w-full max-w-[150px] md:max-w-full mx-auto"
                                />
                            </div>
                        )}
                    </div>

                    <div className="bg-slate-900/50 p-4 rounded-lg border border-slate-700 space-y-4">
                        <h4 className="font-semibold text-slate-300 mb-3">Split Options</h4>
                        <div className="flex flex-col gap-4">
                            {/* Split by Range */}
                            <label className="flex items-center gap-3 p-3 bg-slate-800/50 rounded-lg border border-slate-700 has-[:checked]:border-blue-500 has-[:checked]:bg-blue-900/20">
                                <input type="radio" name="splitMode" value="range" checked={splitMode === 'range'} onChange={() => setSplitMode('range')} className="form-radio h-4 w-4 text-blue-600 bg-slate-700 border-slate-600 focus:ring-blue-500"/>
                                <div className="flex-grow">
                                    <p className="font-medium text-slate-300">Extract page range</p>
                                    <input type="text" placeholder="e.g., 2-5 or 7" value={rangeInput} onChange={(e) => setRangeInput(e.target.value)} disabled={splitMode !== 'range'} className="mt-2 w-full p-2 bg-slate-800 border border-slate-600 rounded-md focus:ring-2 focus:ring-blue-500 disabled:opacity-50" />
                                </div>
                            </label>

                            {/* Extract specific pages */}
                            <label className="flex items-center gap-3 p-3 bg-slate-800/50 rounded-lg border border-slate-700 has-[:checked]:border-blue-500 has-[:checked]:bg-blue-900/20">
                                <input type="radio" name="splitMode" value="extract" checked={splitMode === 'extract'} onChange={() => setSplitMode('extract')} className="form-radio h-4 w-4 text-blue-600 bg-slate-700 border-slate-600 focus:ring-blue-500"/>
                                <div className="flex-grow">
                                    <p className="font-medium text-slate-300">Select pages or ranges</p>
                                    <input type="text" placeholder="e.g., 1, 3, 5-7" value={extractInput} onChange={(e) => setExtractInput(e.target.value)} disabled={splitMode !== 'extract'} className="mt-2 w-full p-2 bg-slate-800 border border-slate-600 rounded-md focus:ring-2 focus:ring-blue-500 disabled:opacity-50" />
                                </div>
                            </label>

                            {/* Split into single pages */}
                            <label className="flex items-center gap-3 p-3 bg-slate-800/50 rounded-lg border border-slate-700 has-[:checked]:border-blue-500 has-[:checked]:bg-blue-900/20">
                                <input type="radio" name="splitMode" value="single" checked={splitMode === 'single'} onChange={() => setSplitMode('single')} className="form-radio h-4 w-4 text-blue-600 bg-slate-700 border-slate-600 focus:ring-blue-500"/>
                                <p className="font-medium text-slate-300">Split into single-page PDFs</p>
                            </label>
                        </div>
                    </div>

                    {isLoading && <Loader text={loaderText} />}

                    {error && (
                        <div className="flex items-center gap-2 text-red-400 bg-red-900/50 p-3 rounded-lg">
                            <AlertCircle size={20}/>
                            <p>{error}</p>
                        </div>
                    )}

                    <div className="pt-2">
                        <button
                            onClick={handleSplit}
                            disabled={isSplitDisabled()}
                            className="w-full flex items-center justify-center gap-2 bg-green-600 text-white font-semibold px-4 py-3 rounded-lg hover:bg-green-700 transition-colors disabled:bg-slate-600 disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                            <Scissors size={20} />
                            {isLoading ? 'Splitting...' : 'Split PDF'}
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
};

export default PdfSplitterPanel;

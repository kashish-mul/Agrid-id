import React, { useState, useRef, useEffect } from 'react';
import { Camera, Leaf, AlertCircle, Loader, X } from 'lucide-react';

// Main App Component
export default function App() {
    const [stream, setStream] = useState(null);
    const [error, setError] = useState(null);
    const [isLoading, setIsLoading] = useState(false);
    const [result, setResult] = useState(null);
    const [isCameraReady, setIsCameraReady] = useState(false);

    const videoRef = useRef(null);
    const canvasRef = useRef(null);

    // --- 1. Camera Setup Effect ---
    useEffect(() => {
        // Only run if the stream isn't already set up
        if (!stream && !error) {
            setupCamera();
        }

        // Cleanup function to stop the camera stream when the component unmounts
        return () => {
            if (stream) {
                stream.getTracks().forEach(track => track.stop());
            }
        };
    }, []); // Empty dependency array means this runs once on mount

    const setupCamera = async () => {
        try {
            const mediaStream = await navigator.mediaDevices.getUserMedia({
                video: { facingMode: 'environment' } // Prefer the rear camera
            });
            setStream(mediaStream);
            if (videoRef.current) {
                videoRef.current.srcObject = mediaStream;
            }
        } catch (err) {
            console.error("Camera Error:", err);
            if (err.name === 'NotAllowedError') {
                 setError('Camera access was denied. Please enable camera permissions in your browser settings and refresh.');
            } else if (err.name === 'NotFoundError') {
                setError('No camera found. Please ensure a camera is connected and enabled.');
            } else {
                setError('Could not access the camera. Please try again.');
            }
        }
    };

    // --- 2. Image Capture & API Call ---
    const handleCaptureAndIdentify = async () => {
        if (!videoRef.current) return;
        
        setIsLoading(true);
        setResult(null);

        const video = videoRef.current;
        const canvas = canvasRef.current;

        // Set canvas dimensions to match video stream
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;

        // Draw video frame to canvas
        const context = canvas.getContext('2d');
        context.drawImage(video, 0, 0, canvas.width, canvas.height);

        // Get base64 image data
        const base64ImageData = canvas.toDataURL('image/png').split(',')[1];
        
        // --- Gemini API Call ---
        try {
            const apiKey = ""; // Canvas will provide the key
            const apiUrl = https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-preview-05-20:generateContent?key=${apiKey};
            
            const payload = {
                contents: [{
                    parts: [
                        { text: "You are an agricultural expert named Agri-Id. Identify the object in this image with a focus on agriculture (plants, pests, diseases, tools). Provide a clear title, a brief description, and 2-3 bullet points with key information or advice. Format your response with markdown." },
                        { inlineData: { mimeType: "image/png", data: base64ImageData } }
                    ]
                }],
            };

            const response = await fetch(apiUrl, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });

            if (!response.ok) {
                throw new Error(API request failed with status ${response.status});
            }

            const data = await response.json();
            const text = data.candidates?.[0]?.content?.parts?.[0]?.text;

            if (text) {
                setResult(text);
            } else {
                setResult("Could not get a valid identification. The AI response was empty. Please try again.");
            }

        } catch (apiError) {
            console.error("API Error:", apiError);
            setResult(Failed to identify the image. Please check your internet connection. Error: ${apiError.message});
        } finally {
            setIsLoading(false);
        }
    };
    
    // --- 3. UI Rendering ---
    return (
        <div className="w-full h-full min-h-screen bg-gray-900 flex items-center justify-center font-sans">
            <div className="relative w-full max-w-sm h-[80vh] max-h-[900px] bg-black rounded-[40px] shadow-2xl overflow-hidden border-4 border-gray-700">
                
                {/* --- Camera View --- */}
                <div className="absolute inset-0 bg-gray-800 flex items-center justify-center">
                    {error && <CameraError message={error} />}
                    {!error && (
                        <video 
                            ref={videoRef} 
                            autoPlay 
                            playsInline 
                            className={w-full h-full object-cover transition-opacity duration-500 ${isCameraReady ? 'opacity-100' : 'opacity-0'}}
                            onCanPlay={() => setIsCameraReady(true)}
                        />
                    )}
                     {!isCameraReady && !error && (
                        <div className="absolute inset-0 flex flex-col items-center justify-center text-white bg-black bg-opacity-50">
                            <Loader className="animate-spin h-12 w-12 text-lime-400" />
                            <p className="mt-4 text-lg">Starting Camera...</p>
                        </div>
                    )}
                </div>

                {/* --- Header --- */}
                <header className="absolute top-0 left-0 right-0 flex items-center justify-center p-5 bg-gradient-to-b from-black/60 to-transparent">
                    <Leaf className="w-7 h-7 text-lime-400 mr-2" />
                    <h1 className="text-2xl font-bold text-white tracking-wider">Agri-Id</h1>
                </header>

                {/* --- Capture Button --- */}
                <footer className="absolute bottom-0 left-0 right-0 flex justify-center p-6 bg-gradient-to-t from-black/70 to-transparent">
                    <button
                        onClick={handleCaptureAndIdentify}
                        disabled={!isCameraReady || isLoading}
                        className="w-20 h-20 bg-white rounded-full flex items-center justify-center border-4 border-white/50 transition-transform duration-200 active:scale-90 disabled:opacity-50 disabled:cursor-not-allowed group"
                        aria-label="Capture and Identify"
                    >
                        <div className="w-16 h-16 bg-white rounded-full border-2 border-black group-hover:bg-lime-200 transition-colors"></div>
                    </button>
                </footer>
                
                {/* --- Results Modal --- */}
                <ResultsSheet result={result} isLoading={isLoading} onClose={() => setResult(null)} />

                 {/* Hidden canvas for processing */}
                <canvas ref={canvasRef} className="hidden"></canvas>
            </div>
        </div>
    );
}

// --- Sub-components ---

const CameraError = ({ message }) => (
    <div className="p-8 text-center text-white flex flex-col items-center justify-center">
        <AlertCircle className="w-16 h-16 text-red-500 mb-4" />
        <h2 className="text-xl font-bold mb-2">Camera Error</h2>
        <p className="text-gray-300">{message}</p>
    </div>
);

const ResultsSheet = ({ result, isLoading, onClose }) => {
    const isActive = isLoading || result;

    // A simple markdown to HTML converter
    const formatResult = (text) => {
        if (!text) return '';
        return text
            .replace(/\\(.?)\\*/g, '<strong>$1</strong>') // Bold
            .replace(/\* (.?)(?=\n\ |\n\n|$)/g, '<li class="ml-4 mb-1 list-disc">$1</li>') // List items
            .replace(/(\n|^)(?!<li|<\/ul>)(.*?)(?=\n|$)/g, (match, p1, p2) => {
                 // Wrap non-list items in paragraphs, avoiding empty ones
                 return p2.trim() ? <p>${p2}</p> : '';
            })
            .replace(/<\/li>(\s*)<li/g, '</li><li') // Clean up spacing between LIs
            .replace(/<li/g, '<ul><li') // Start UL
            .replace(/<\/li>(?!<li)/g, '</li></ul>'); // End UL
    };

    return (
        <div className={absolute inset-x-0 bottom-0 bg-white rounded-t-[32px] shadow-2xl transition-transform duration-500 ease-in-out ${isActive ? 'translate-y-0' : 'translate-y-full'}}>
            <div className="h-full max-h-[60vh] flex flex-col">
                <div className="flex-shrink-0 p-4 border-b border-gray-200 flex items-center justify-between">
                    <h2 className="text-xl font-bold text-gray-800">Identification Result</h2>
                    <button onClick={onClose} className="p-2 rounded-full hover:bg-gray-200" aria-label="Close">
                        <X className="w-6 h-6 text-gray-600" />
                    </button>
                </div>

                <div className="flex-grow p-6 overflow-y-auto">
                    {isLoading && (
                        <div className="flex flex-col items-center justify-center text-center h-full">
                            <Loader className="w-12 h-12 text-lime-600 animate-spin mb-4" />
                            <p className="text-lg text-gray-600">Analyzing image...</p>
                            <p className="text-sm text-gray-500">Please wait a moment.</p>
                        </div>
                    )}
                    {result && !isLoading && (
                        <div className="prose prose-sm max-w-none" dangerouslySetInnerHTML={{ __html: formatResult(result) }}></div>
                    )}
                </div>
            </div>
        </div>
    );
};
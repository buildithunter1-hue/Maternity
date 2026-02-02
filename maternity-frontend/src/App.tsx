import { useState, useEffect, useCallback } from 'react'
import { Button } from '@/components/ui/button'
import { Progress } from '@/components/ui/progress'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Upload, Download, Trash2, Sparkles, Heart, Star, ChevronRight, X } from 'lucide-react'

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000'

interface Style {
  id: number
  name: string
  description: string
}

interface Photo {
  id: string
  status: string
  created_at: string
  has_transformed: boolean
}

interface PhotoDetails {
  id: string
  status: string
  created_at: string
  prompt_used: string | null
  has_original: boolean
  has_transformed: boolean
  error: string | null
  note: string | null
}

function App() {
  const [styles, setStyles] = useState<Style[]>([])
  const [selectedStyle, setSelectedStyle] = useState<number>(0)
  const [photos, setPhotos] = useState<Photo[]>([])
  const [selectedPhoto, setSelectedPhoto] = useState<string | null>(null)
  const [photoDetails, setPhotoDetails] = useState<PhotoDetails | null>(null)
  const [uploading, setUploading] = useState(false)
  const [transforming, setTransforming] = useState(false)
  const [dragActive, setDragActive] = useState(false)
  const [showModal, setShowModal] = useState(false)

  const fetchStyles = useCallback(async () => {
    try {
      const res = await fetch(`${API_URL}/api/styles`)
      const data = await res.json()
      setStyles(data.styles)
    } catch (err) {
      console.error('Failed to fetch styles:', err)
    }
  }, [])

  const fetchGallery = useCallback(async () => {
    try {
      const res = await fetch(`${API_URL}/api/gallery`)
      const data = await res.json()
      setPhotos(data.photos)
    } catch (err) {
      console.error('Failed to fetch gallery:', err)
    }
  }, [])

  const fetchPhotoDetails = useCallback(async (photoId: string) => {
    try {
      const res = await fetch(`${API_URL}/api/photos/${photoId}`)
      const data = await res.json()
      setPhotoDetails(data)
      if (data.status === 'processing') {
        setTimeout(() => fetchPhotoDetails(photoId), 2000)
      }
      if (data.status === 'completed') {
        fetchGallery()
      }
    } catch (err) {
      console.error('Failed to fetch photo details:', err)
    }
  }, [fetchGallery])

  useEffect(() => {
    fetchStyles()
    fetchGallery()
  }, [fetchStyles, fetchGallery])

  useEffect(() => {
    if (selectedPhoto) {
      fetchPhotoDetails(selectedPhoto)
      setShowModal(true)
    }
  }, [selectedPhoto, fetchPhotoDetails])

  const handleUpload = async (file: File) => {
    setUploading(true)
    try {
      const formData = new FormData()
      formData.append('file', file)
      const res = await fetch(`${API_URL}/api/upload`, {
        method: 'POST',
        body: formData,
      })
      const data = await res.json()
      setSelectedPhoto(data.id)
      fetchGallery()
    } catch (err) {
      console.error('Failed to upload:', err)
    } finally {
      setUploading(false)
    }
  }

  const handleTransform = async () => {
    if (!selectedPhoto) return
    setTransforming(true)
    try {
      await fetch(`${API_URL}/api/transform`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          photo_id: selectedPhoto,
          style_index: selectedStyle,
        }),
      })
      fetchPhotoDetails(selectedPhoto)
    } catch (err) {
      console.error('Failed to transform:', err)
    } finally {
      setTransforming(false)
    }
  }

  const handleDelete = async (photoId: string) => {
    try {
      await fetch(`${API_URL}/api/photos/${photoId}`, { method: 'DELETE' })
      if (selectedPhoto === photoId) {
        setSelectedPhoto(null)
        setPhotoDetails(null)
        setShowModal(false)
      }
      fetchGallery()
    } catch (err) {
      console.error('Failed to delete:', err)
    }
  }

  const handleDownload = async (photoId: string, type: 'original' | 'transformed') => {
    const url = `${API_URL}/api/photos/${photoId}/${type}`
    const link = document.createElement('a')
    link.href = url
    link.download = `maternity-${type}-${photoId}.jpg`
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
  }

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setDragActive(true)
    } else if (e.type === 'dragleave') {
      setDragActive(false)
    }
  }

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    setDragActive(false)
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleUpload(e.dataTransfer.files[0])
    }
  }

  const handleFileInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      handleUpload(e.target.files[0])
    }
  }

  const closeModal = () => {
    setShowModal(false)
    setSelectedPhoto(null)
    setPhotoDetails(null)
  }

  return (
    <div className="min-h-screen bg-white">
      <header className="bg-white border-b border-gray-100 sticky top-0 z-40">
        <div className="max-w-6xl mx-auto px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-10 h-10 bg-rose-400 rounded-xl flex items-center justify-center">
              <Heart className="w-5 h-5 text-white fill-white" />
            </div>
            <span className="text-xl font-semibold text-slate-700">Maternity Studio</span>
          </div>
          <Button 
            className="bg-rose-400 hover:bg-rose-500 text-white rounded-full px-6"
            onClick={() => document.getElementById('file-upload')?.click()}
          >
            Get Started
          </Button>
        </div>
      </header>

      <section className="bg-gradient-to-b from-rose-50 to-white py-16 px-4">
        <div className="max-w-4xl mx-auto text-center">
          <h1 className="text-4xl md:text-5xl font-bold text-slate-700 mb-6 leading-tight">
            The easiest way to turn your photos into{' '}
            <span className="text-rose-400">studio-quality</span> maternity portraits.
          </h1>
          <p className="text-lg text-slate-500 mb-8 max-w-2xl mx-auto">
            AI Maternity Studio transforms your everyday photos into beautiful, professional maternity portraits while preserving your unique identity.
          </p>
          
          <div
            className={`max-w-md mx-auto border-2 border-dashed rounded-2xl p-8 transition-all cursor-pointer ${
              dragActive
                ? 'border-rose-400 bg-rose-50'
                : 'border-gray-200 hover:border-rose-300 hover:bg-rose-50/50'
            }`}
            onDragEnter={handleDrag}
            onDragLeave={handleDrag}
            onDragOver={handleDrag}
            onDrop={handleDrop}
            onClick={() => document.getElementById('file-upload')?.click()}
          >
            <input
              type="file"
              accept="image/*"
              onChange={handleFileInput}
              className="hidden"
              id="file-upload"
              disabled={uploading}
            />
            <div className="w-16 h-16 mx-auto mb-4 bg-rose-100 rounded-full flex items-center justify-center">
              <Upload className="w-7 h-7 text-rose-400" />
            </div>
            <p className="text-slate-600 font-medium mb-1">
              {uploading ? 'Uploading your photo...' : 'Drop your photo here'}
            </p>
            <p className="text-sm text-slate-400">or click to browse</p>
          </div>
        </div>
      </section>

      {photos.length > 0 && (
        <section className="py-12 px-4 bg-white">
          <div className="max-w-6xl mx-auto">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-2xl font-bold text-slate-700">Your Photos</h2>
              <span className="text-sm text-slate-400">{photos.length} photo{photos.length !== 1 ? 's' : ''}</span>
            </div>
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
              {photos.map((photo) => (
                <div
                  key={photo.id}
                  className="relative group cursor-pointer rounded-xl overflow-hidden bg-gray-100 aspect-square shadow-sm hover:shadow-lg transition-all"
                  onClick={() => setSelectedPhoto(photo.id)}
                >
                  <img
                    src={`${API_URL}/api/photos/${photo.id}/original`}
                    alt="Gallery item"
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/50 to-transparent opacity-0 group-hover:opacity-100 transition-all" />
                  <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between opacity-0 group-hover:opacity-100 transition-all">
                    <span className="text-white text-sm font-medium">
                      {photo.has_transformed ? 'Transformed' : 'Original'}
                    </span>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="w-8 h-8 bg-white/20 hover:bg-red-500 text-white rounded-full"
                      onClick={(e) => {
                        e.stopPropagation()
                        handleDelete(photo.id)
                      }}
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>
                  {photo.has_transformed && (
                    <div className="absolute top-2 right-2 w-6 h-6 bg-rose-400 rounded-full flex items-center justify-center">
                      <Sparkles className="w-3 h-3 text-white" />
                    </div>
                  )}
                  {photo.status === 'processing' && (
                    <div className="absolute inset-0 bg-white/80 flex items-center justify-center">
                      <div className="w-8 h-8 border-4 border-rose-200 border-t-rose-400 rounded-full animate-spin" />
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      <section className="py-16 px-4 bg-rose-50">
        <div className="max-w-6xl mx-auto">
          <h2 className="text-3xl font-bold text-slate-700 text-center mb-12">How It Works</h2>
          <div className="grid md:grid-cols-3 gap-8">
            <div className="bg-white rounded-2xl p-6 text-center shadow-sm">
              <div className="w-14 h-14 mx-auto mb-4 bg-rose-100 rounded-full flex items-center justify-center">
                <Upload className="w-6 h-6 text-rose-400" />
              </div>
              <h3 className="text-lg font-semibold text-slate-700 mb-2">1. Upload Photo</h3>
              <p className="text-slate-500 text-sm">Upload any photo of yourself - no professional equipment needed</p>
            </div>
            <div className="bg-white rounded-2xl p-6 text-center shadow-sm">
              <div className="w-14 h-14 mx-auto mb-4 bg-rose-100 rounded-full flex items-center justify-center">
                <Sparkles className="w-6 h-6 text-rose-400" />
              </div>
              <h3 className="text-lg font-semibold text-slate-700 mb-2">2. Choose Style</h3>
              <p className="text-slate-500 text-sm">Select from beautiful maternity studio styles and themes</p>
            </div>
            <div className="bg-white rounded-2xl p-6 text-center shadow-sm">
              <div className="w-14 h-14 mx-auto mb-4 bg-rose-100 rounded-full flex items-center justify-center">
                <Download className="w-6 h-6 text-rose-400" />
              </div>
              <h3 className="text-lg font-semibold text-slate-700 mb-2">3. Download</h3>
              <p className="text-slate-500 text-sm">Get your studio-quality portrait with your face preserved</p>
            </div>
          </div>
        </div>
      </section>

      <section className="py-16 px-4 bg-white">
        <div className="max-w-6xl mx-auto">
          <h2 className="text-3xl font-bold text-slate-700 text-center mb-12">What Moms Say</h2>
          <div className="grid md:grid-cols-3 gap-6">
            {[
              { name: 'Sarah M.', text: 'I was amazed at how natural the photos look! It preserved my face perfectly while giving me that professional studio look.' },
              { name: 'Emily R.', text: 'So easy to use! I uploaded a simple selfie and got back a gorgeous maternity portrait. Highly recommend!' },
              { name: 'Jessica L.', text: 'The AI transformation is incredible. My friends thought I actually went to a professional studio!' },
            ].map((review, i) => (
              <div key={i} className="bg-rose-50 rounded-2xl p-6">
                <div className="flex gap-1 mb-3">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <Star key={star} className="w-4 h-4 text-amber-400 fill-amber-400" />
                  ))}
                </div>
                <p className="text-slate-600 mb-4 text-sm">{review.text}</p>
                <p className="text-slate-700 font-medium text-sm">{review.name}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="py-16 px-4 bg-gradient-to-r from-rose-400 to-pink-400">
        <div className="max-w-2xl mx-auto text-center">
          <h2 className="text-3xl font-bold text-white mb-4">Ready to Transform Your Photos?</h2>
          <p className="text-white/90 mb-8">Create beautiful maternity memories in seconds</p>
          <Button 
            className="bg-white text-rose-500 hover:bg-gray-100 rounded-full px-8 py-6 text-lg font-semibold"
            onClick={() => document.getElementById('file-upload')?.click()}
          >
            Upload Your Photo <ChevronRight className="w-5 h-5 ml-2" />
          </Button>
        </div>
      </section>

      <footer className="py-8 px-4 bg-slate-800">
        <div className="max-w-6xl mx-auto flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 bg-rose-400 rounded-lg flex items-center justify-center">
              <Heart className="w-4 h-4 text-white fill-white" />
            </div>
            <span className="text-white font-medium">Maternity Studio</span>
          </div>
          <p className="text-slate-400 text-sm">Transform your memories into art</p>
        </div>
      </footer>

      {showModal && selectedPhoto && photoDetails && (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4" onClick={closeModal}>
          <div 
            className="bg-white rounded-2xl max-w-4xl w-full max-h-screen overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="sticky top-0 bg-white border-b border-gray-100 px-6 py-4 flex items-center justify-between">
              <h3 className="text-lg font-semibold text-slate-700">Transform Your Photo</h3>
              <Button variant="ghost" size="icon" onClick={closeModal}>
                <X className="w-5 h-5" />
              </Button>
            </div>
            
            <div className="p-6">
              <div className="mb-4 flex items-center gap-2">
                <span className="text-sm text-slate-500">Status:</span>
                <span className={`text-sm font-medium px-2 py-1 rounded-full ${
                  photoDetails.status === 'completed' ? 'bg-green-100 text-green-600' :
                  photoDetails.status === 'processing' ? 'bg-amber-100 text-amber-600' :
                  photoDetails.status === 'failed' ? 'bg-red-100 text-red-600' : 'bg-gray-100 text-gray-600'
                }`}>
                  {photoDetails.status}
                </span>
                {photoDetails.note && <span className="text-xs text-slate-400">({photoDetails.note})</span>}
              </div>

              <div className="grid md:grid-cols-2 gap-6 mb-6">
                <div>
                  <p className="text-sm font-medium text-slate-600 mb-2">Original</p>
                  <div className="aspect-square bg-gray-100 rounded-xl overflow-hidden">
                    <img
                      src={`${API_URL}/api/photos/${selectedPhoto}/original`}
                      alt="Original"
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    className="w-full mt-3 rounded-full"
                    onClick={() => handleDownload(selectedPhoto, 'original')}
                  >
                    <Download className="w-4 h-4 mr-2" />
                    Download Original
                  </Button>
                </div>
                <div>
                  <p className="text-sm font-medium text-slate-600 mb-2">Transformed</p>
                  <div className="aspect-square bg-gray-100 rounded-xl overflow-hidden flex items-center justify-center">
                    {photoDetails.status === 'processing' ? (
                      <div className="text-center p-4">
                        <div className="w-12 h-12 mx-auto mb-3 border-4 border-rose-200 border-t-rose-400 rounded-full animate-spin" />
                        <p className="text-sm text-slate-500">Creating your portrait...</p>
                        <Progress value={33} className="mt-3 h-2" />
                      </div>
                    ) : photoDetails.has_transformed ? (
                      <img
                        src={`${API_URL}/api/photos/${selectedPhoto}/transformed`}
                        alt="Transformed"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="text-center p-4">
                        <Sparkles className="w-12 h-12 mx-auto mb-3 text-gray-300" />
                        <p className="text-sm text-slate-400">Select a style and transform</p>
                      </div>
                    )}
                  </div>
                  {photoDetails.has_transformed && (
                    <Button
                      variant="outline"
                      size="sm"
                      className="w-full mt-3 rounded-full"
                      onClick={() => handleDownload(selectedPhoto, 'transformed')}
                    >
                      <Download className="w-4 h-4 mr-2" />
                      Download Transformed
                    </Button>
                  )}
                </div>
              </div>

              {photoDetails.error && (
                <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-xl">
                  <p className="text-sm text-red-600">{photoDetails.error}</p>
                </div>
              )}

              <div className="bg-rose-50 rounded-xl p-4">
                <label className="text-sm font-medium text-slate-600 block mb-2">Select Style</label>
                <Select
                  value={selectedStyle.toString()}
                  onValueChange={(v) => setSelectedStyle(parseInt(v))}
                >
                  <SelectTrigger className="bg-white rounded-xl">
                    <SelectValue placeholder="Select a style" />
                  </SelectTrigger>
                  <SelectContent>
                    {styles.map((style) => (
                      <SelectItem key={style.id} value={style.id.toString()}>
                        <div>
                          <span className="font-medium">{style.name}</span>
                          <span className="text-slate-400 ml-2 text-xs">{style.description}</span>
                        </div>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Button
                  className="w-full mt-4 bg-rose-400 hover:bg-rose-500 rounded-full"
                  onClick={handleTransform}
                  disabled={transforming || photoDetails.status === 'processing'}
                >
                  <Sparkles className="w-4 h-4 mr-2" />
                  {transforming || photoDetails.status === 'processing' ? 'Transforming...' : 'Transform Photo'}
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default App

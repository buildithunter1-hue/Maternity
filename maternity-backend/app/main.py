from fastapi import FastAPI, UploadFile, File, HTTPException, BackgroundTasks
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from pydantic import BaseModel
from typing import Optional
import os
import uuid
import base64
import aiofiles
from datetime import datetime
from dotenv import load_dotenv
from PIL import Image, ImageEnhance
import io

load_dotenv()

app = FastAPI(title="AI Maternity Studio")

# Disable CORS. Do not remove this for full-stack development.
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # Allows all origins
    allow_credentials=True,
    allow_methods=["*"],  # Allows all methods
    allow_headers=["*"],  # Allows all headers
)

# Storage paths - use local tmp directory
UPLOAD_DIR = "/tmp/maternity-studio/uploads"
OUTPUT_DIR = "/tmp/maternity-studio/outputs"
os.makedirs(UPLOAD_DIR, exist_ok=True)
os.makedirs(OUTPUT_DIR, exist_ok=True)

# In-memory database for photos (ephemeral - data lost on restart)
photos_db: dict = {}

def save_photos_db():
    """Placeholder for persistence - currently in-memory only"""
    pass

# Maternity studio style prompts
MATERNITY_PROMPTS = [
    "Professional maternity studio photo, soft lighting, elegant white flowing dress, pregnant woman, beautiful backdrop, high-end photography studio quality",
    "Artistic maternity portrait, golden hour lighting, nature backdrop, flowing fabric, professional photography",
    "Elegant maternity photo shoot, studio lighting, minimalist white background, silk dress, professional quality",
    "Romantic maternity portrait, soft pink tones, flower backdrop, professional studio lighting",
    "Modern maternity photography, dramatic lighting, artistic pose, high fashion style",
]


class PhotoResponse(BaseModel):
    id: str
    original_url: str
    transformed_url: Optional[str]
    status: str
    created_at: str
    prompt_used: Optional[str]


class TransformRequest(BaseModel):
    photo_id: str
    style_index: int = 0
    custom_prompt: Optional[str] = None


@app.get("/healthz")
async def healthz():
    return {"status": "ok"}


@app.get("/api/styles")
async def get_styles():
    """Get available maternity photo styles"""
    return {
        "styles": [
            {"id": 0, "name": "Classic Studio", "description": "Professional studio with soft lighting and white dress"},
            {"id": 1, "name": "Golden Hour", "description": "Artistic portrait with golden hour lighting"},
            {"id": 2, "name": "Minimalist", "description": "Clean, minimalist white background"},
            {"id": 3, "name": "Romantic Floral", "description": "Soft pink tones with flower backdrop"},
            {"id": 4, "name": "High Fashion", "description": "Dramatic lighting with artistic pose"},
        ]
    }


@app.post("/api/upload")
async def upload_photo(file: UploadFile = File(...)):
    """Upload a raw photo for transformation"""
    if not file.content_type or not file.content_type.startswith("image/"):
        raise HTTPException(status_code=400, detail="File must be an image")
    
    photo_id = str(uuid.uuid4())
    file_ext = file.filename.split(".")[-1] if file.filename else "jpg"
    filename = f"{photo_id}.{file_ext}"
    filepath = os.path.join(UPLOAD_DIR, filename)
    
    async with aiofiles.open(filepath, "wb") as f:
        content = await file.read()
        await f.write(content)
    
    photos_db[photo_id] = {
        "id": photo_id,
        "original_path": filepath,
        "original_filename": filename,
        "transformed_path": None,
        "status": "uploaded",
        "created_at": datetime.utcnow().isoformat(),
        "prompt_used": None,
    }
    save_photos_db()
    
    return {
        "id": photo_id,
        "message": "Photo uploaded successfully",
        "status": "uploaded"
    }


async def transform_with_replicate(photo_id: str, prompt: str):
    """Transform photo using Replicate API (InstantID for face preservation)"""
    replicate_api_token = os.getenv("REPLICATE_API_TOKEN")
    
    if not replicate_api_token:
        # Mock transformation - just copy the original with a filter
        photo = photos_db.get(photo_id)
        if not photo:
            return
        
        try:
            img = Image.open(photo["original_path"])
            # Apply a simple enhancement as mock transformation
            enhancer = ImageEnhance.Brightness(img)
            img = enhancer.enhance(1.1)
            enhancer = ImageEnhance.Contrast(img)
            img = enhancer.enhance(1.1)
            enhancer = ImageEnhance.Color(img)
            img = enhancer.enhance(1.2)
            
            output_filename = f"{photo_id}_transformed.jpg"
            output_path = os.path.join(OUTPUT_DIR, output_filename)
            img.convert("RGB").save(output_path, "JPEG", quality=95)
            
            photos_db[photo_id]["transformed_path"] = output_path
            photos_db[photo_id]["status"] = "completed"
            photos_db[photo_id]["prompt_used"] = prompt
            photos_db[photo_id]["note"] = "Mock transformation (add REPLICATE_API_TOKEN for real AI)"
            save_photos_db()
        except Exception as e:
            photos_db[photo_id]["status"] = "failed"
            photos_db[photo_id]["error"] = str(e)
            save_photos_db()
        return
    
    # Real Replicate API transformation
    import replicate
    import httpx
    
    photo = photos_db.get(photo_id)
    if not photo:
        return
    
    try:
        # Read the image and convert to base64
        with open(photo["original_path"], "rb") as f:
            image_data = base64.b64encode(f.read()).decode("utf-8")
        
        # Use InstantID model for face-preserving transformation
        output = replicate.run(
            "zsxkib/instant-id:6af8583c541261472e92155d87bba80d5ad98461665802c6d74a8b5e8d5f7a65",
            input={
                "image": f"data:image/jpeg;base64,{image_data}",
                "prompt": prompt,
                "negative_prompt": "blurry, low quality, distorted face, ugly, deformed",
                "num_inference_steps": 30,
                "guidance_scale": 5,
                "ip_adapter_scale": 0.8,
                "controlnet_conditioning_scale": 0.8,
            }
        )
        
        # Download the output image
        if output and len(output) > 0:
            output_url = output[0] if isinstance(output, list) else output
            async with httpx.AsyncClient() as client:
                response = await client.get(str(output_url))
                output_filename = f"{photo_id}_transformed.jpg"
                output_path = os.path.join(OUTPUT_DIR, output_filename)
                async with aiofiles.open(output_path, "wb") as f:
                    await f.write(response.content)
                
                photos_db[photo_id]["transformed_path"] = output_path
                photos_db[photo_id]["status"] = "completed"
                photos_db[photo_id]["prompt_used"] = prompt
                save_photos_db()
        else:
            photos_db[photo_id]["status"] = "failed"
            photos_db[photo_id]["error"] = "No output from model"
            save_photos_db()
            
    except Exception as e:
        photos_db[photo_id]["status"] = "failed"
        photos_db[photo_id]["error"] = str(e)
        save_photos_db()


@app.post("/api/transform")
async def transform_photo(request: TransformRequest, background_tasks: BackgroundTasks):
    """Transform a photo with AI while preserving face identity"""
    photo = photos_db.get(request.photo_id)
    if not photo:
        raise HTTPException(status_code=404, detail="Photo not found")
    
    if photo["status"] == "processing":
        raise HTTPException(status_code=400, detail="Photo is already being processed")
    
    # Select prompt
    if request.custom_prompt:
        prompt = request.custom_prompt
    else:
        style_index = min(request.style_index, len(MATERNITY_PROMPTS) - 1)
        prompt = MATERNITY_PROMPTS[style_index]
    
    photos_db[request.photo_id]["status"] = "processing"
    
    # Run transformation in background
    background_tasks.add_task(transform_with_replicate, request.photo_id, prompt)
    
    return {
        "id": request.photo_id,
        "status": "processing",
        "message": "Transformation started"
    }


@app.get("/api/photos/{photo_id}")
async def get_photo(photo_id: str):
    """Get photo details and status"""
    photo = photos_db.get(photo_id)
    if not photo:
        raise HTTPException(status_code=404, detail="Photo not found")
    
    return {
        "id": photo["id"],
        "status": photo["status"],
        "created_at": photo["created_at"],
        "prompt_used": photo.get("prompt_used"),
        "has_original": photo["original_path"] is not None,
        "has_transformed": photo.get("transformed_path") is not None,
        "error": photo.get("error"),
        "note": photo.get("note"),
    }


@app.get("/api/photos/{photo_id}/original")
async def get_original_photo(photo_id: str):
    """Get the original uploaded photo"""
    photo = photos_db.get(photo_id)
    if not photo:
        raise HTTPException(status_code=404, detail="Photo not found")
    
    if not photo["original_path"] or not os.path.exists(photo["original_path"]):
        raise HTTPException(status_code=404, detail="Original photo file not found")
    
    return FileResponse(photo["original_path"], media_type="image/jpeg")


@app.get("/api/photos/{photo_id}/transformed")
async def get_transformed_photo(photo_id: str):
    """Get the transformed photo"""
    photo = photos_db.get(photo_id)
    if not photo:
        raise HTTPException(status_code=404, detail="Photo not found")
    
    if photo["status"] != "completed":
        raise HTTPException(status_code=400, detail=f"Photo transformation status: {photo['status']}")
    
    if not photo.get("transformed_path") or not os.path.exists(photo["transformed_path"]):
        raise HTTPException(status_code=404, detail="Transformed photo file not found")
    
    return FileResponse(photo["transformed_path"], media_type="image/jpeg")


@app.get("/api/gallery")
async def get_gallery():
    """Get all photos in the gallery"""
    gallery = []
    for photo_id, photo in photos_db.items():
        gallery.append({
            "id": photo["id"],
            "status": photo["status"],
            "created_at": photo["created_at"],
            "has_transformed": photo.get("transformed_path") is not None,
        })
    
    # Sort by created_at descending
    gallery.sort(key=lambda x: x["created_at"], reverse=True)
    return {"photos": gallery}


@app.delete("/api/photos/{photo_id}")
async def delete_photo(photo_id: str):
    """Delete a photo and its transformed version"""
    photo = photos_db.get(photo_id)
    if not photo:
        raise HTTPException(status_code=404, detail="Photo not found")
    
    # Delete files
    if photo["original_path"] and os.path.exists(photo["original_path"]):
        os.remove(photo["original_path"])
    if photo.get("transformed_path") and os.path.exists(photo["transformed_path"]):
        os.remove(photo["transformed_path"])
    
    del photos_db[photo_id]
    save_photos_db()
    
    return {"message": "Photo deleted successfully"}

from app.api.endpoints import app

if __name__ == "__main__":
    import uvicorn
    from app.core.config import settings
    uvicorn.run(app, host=settings.API_HOST, port=settings.API_PORT)
# PDF Merger Tool

A beautiful and modern PDF merger tool built with Angular and Node.js. Features include page selection, drag-and-drop upload, and an animated UI.

Demo - https://www.youtube.com/watch?v=bCXp8dyBxkQ

## Features

- 📄 **PDF Upload**: Drag and drop or browse to upload multiple PDF files
- 🖼️ **Page Thumbnails**: Visual preview of all pages with thumbnail generation
- ✅ **Page Selection**: Select specific pages from each PDF to merge
- 🔄 **Merge & Download**: Combine selected pages into a single PDF
- ✨ **Animated UI**: Smooth transitions and loading states
- 📱 **Responsive Design**: Works on desktop and mobile devices

## Tech Stack

### Backend
- **Node.js** with Express
- **pdf-lib** for PDF manipulation
- **pdf2pic** for thumbnail generation
- **Sharp** for image processing
- **Multer** for file uploads

### Frontend
- **Angular 18** with standalone components
- **RxJS** for reactive programming
- **Angular Animations** for smooth UI transitions
- **SCSS** for styling

## Setup Instructions

### Prerequisites
- Node.js 18+ 
- npm

### Installation

1. **Clone and setup the project:**
   ```bash
   cd pdf-merger-tool
   ```

2. **Install backend dependencies:**
   ```bash
   cd backend
   npm install
   ```

3. **Install frontend dependencies:**
   ```bash
   cd ../frontend
   npm install
   ```

### Running the Application

1. **Start the backend server:**
   ```bash
   cd backend
   npm run dev
   ```
   The API will be available at `http://localhost:3000`

2. **Start the frontend development server:**
   ```bash
   cd frontend
   ng serve
   # or
   npm start
   ```
   The app will be available at `http://localhost:4200`

## How to Use

1. **Upload PDFs**: Drag and drop PDF files or click "Choose Files"
2. **Wait for Thumbnails**: The app will generate thumbnails for all pages
3. **Select Pages**: Click on page thumbnails or checkboxes to select/deselect them
4. **Preview**: Click "Preview Order" to see the merge order (optional)
5. **Merge**: Click "Merge PDFs" when you're ready
6. **Download**: Download your merged PDF

## API Endpoints

- `POST /api/upload` - Upload PDF files
- `GET /api/thumbnails/:fileId` - Generate page thumbnails
- `GET /api/thumbnail-image/:fileId/:imageName` - Serve thumbnail images
- `POST /api/merge` - Merge selected pages
- `GET /api/download/:filename` - Download merged PDF

## Architecture

The application follows a clean architecture pattern:

```
pdf-merger-tool/
├── backend/
│   ├── server.js          # Express server with all routes
│   ├── uploads/           # Uploaded PDF files
│   ├── thumbnails/        # Generated thumbnails
│   └── outputs/           # Merged PDF files
└── frontend/
    └── src/
        └── app/
            ├── app.ts     # Main component with logic
            ├── app.html   # Template
            └── app.scss   # Styles with animations
```

## Development Notes

- Files are automatically cleaned up after 24 hours
- The app includes comprehensive error handling
- All animations use CSS transitions and Angular animations
- Responsive design works on mobile devices
- Security measures include CORS, rate limiting, and file validation

## Performance Optimizations

- Thumbnail generation is done asynchronously
- Images are optimized using Sharp
- Progress indicators for long operations
- Efficient memory usage with streaming

## Browser Support

- Chrome 90+
- Firefox 88+
- Safari 14+
- Edge 90+

## License

MIT License - feel free to use and modify as needed.
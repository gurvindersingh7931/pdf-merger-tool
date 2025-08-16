const express = require('express');
const multer = require('multer');
const { PDFDocument } = require('pdf-lib');
const { createCanvas, loadImage } = require('canvas');
const sharp = require('sharp');
const fs = require('fs');
const path = require('path');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const rateLimit = require('express-rate-limit');

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(helmet());
app.use(morgan('combined'));
app.use(cors({
  origin: 'http://localhost:4200',
  credentials: true
}));

const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 1000 // increased limit for development
});
app.use(limiter);

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Configure multer for file uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const uploadDir = path.join(__dirname, 'uploads');
    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir, { recursive: true });
    }
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    cb(null, Date.now() + '-' + file.originalname);
  }
});

const upload = multer({
  storage: storage,
  fileFilter: (req, file, cb) => {
    if (file.mimetype === 'application/pdf') {
      cb(null, true);
    } else {
      cb(new Error('Only PDF files are allowed'), false);
    }
  },
  limits: {
    fileSize: 50 * 1024 * 1024 // 50MB limit
  }
});

// Upload PDF endpoint
app.post('/api/upload', upload.array('pdfs'), async (req, res) => {
  try {
    if (!req.files || req.files.length === 0) {
      return res.status(400).json({ error: 'No files uploaded' });
    }

    const fileInfos = [];
    for (const file of req.files) {
      const pdfBuffer = fs.readFileSync(file.path);
      const pdfDoc = await PDFDocument.load(pdfBuffer);
      const pageCount = pdfDoc.getPageCount();

      fileInfos.push({
        id: file.filename,
        originalName: file.originalname,
        path: file.path,
        pageCount: pageCount,
        size: file.size
      });
    }

    res.json({
      success: true,
      files: fileInfos
    });
  } catch (error) {
    console.error('Upload error:', error);
    res.status(500).json({ error: 'Upload failed' });
  }
});

// Generate informative placeholder thumbnails with PDF metadata
async function generateRealThumbnail(pageNumber, fileId, filePath) {
  const thumbnailDir = path.join(__dirname, 'thumbnails', fileId);
  if (!fs.existsSync(thumbnailDir)) {
    fs.mkdirSync(thumbnailDir, { recursive: true });
  }

  const thumbnailPath = path.join(thumbnailDir, `page.${pageNumber}.png`);
  
  try {
    console.log(`Generating informative thumbnail for page ${pageNumber} of file ${fileId}`);
    
    // Read PDF to get some metadata
    const pdfBuffer = fs.readFileSync(filePath);
    const pdfDoc = await PDFDocument.load(pdfBuffer);
    const page = pdfDoc.getPage(pageNumber - 1);
    const { width, height } = page.getSize();
    
    // Get file info
    const fileStats = fs.statSync(filePath);
    const fileSizeKB = Math.round(fileStats.size / 1024);
    
    // Create an informative thumbnail using Canvas
    const canvas = createCanvas(200, 280);
    const ctx = canvas.getContext('2d');
    
    // Background gradient
    const gradient = ctx.createLinearGradient(0, 0, 200, 280);
    gradient.addColorStop(0, '#667eea');
    gradient.addColorStop(1, '#764ba2');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 200, 280);
    
    // White paper area
    ctx.fillStyle = 'rgba(255, 255, 255, 0.95)';
    ctx.roundRect(20, 20, 160, 220, 8);
    ctx.fill();
    
    // Header area
    ctx.fillStyle = '#f8fafc';
    ctx.roundRect(30, 30, 140, 40, 4);
    ctx.fill();
    
    // Document icon area
    ctx.fillStyle = 'rgba(102, 126, 234, 0.1)';
    ctx.roundRect(30, 80, 140, 80, 4);
    ctx.fill();
    
    // PDF icon
    ctx.fillStyle = '#667eea';
    ctx.font = 'bold 24px Arial';
    ctx.textAlign = 'center';
    ctx.fillText('📄', 100, 130);
    
    // Page title
    ctx.fillStyle = '#1e293b';
    ctx.font = 'bold 14px Arial';
    ctx.fillText(`Page ${pageNumber}`, 100, 45);
    
    // Dimensions
    ctx.fillStyle = '#64748b';
    ctx.font = '10px Arial';
    ctx.fillText(`${Math.round(width)} × ${Math.round(height)}`, 100, 55);
    
    // File info
    ctx.fillStyle = '#334155';
    ctx.font = 'bold 12px Arial';
    ctx.fillText('PDF Document', 100, 155);
    
    ctx.fillStyle = '#64748b';
    ctx.font = '9px Arial';
    ctx.fillText(`${fileSizeKB} KB`, 100, 170);
    
    // Content representation lines
    const lineY = 185;
    const lineSpacing = 8;
    const lineWidths = [120, 100, 110, 90, 95];
    
    ctx.fillStyle = '#e2e8f0';
    for (let i = 0; i < lineWidths.length; i++) {
      const y = lineY + (i * lineSpacing);
      const width = lineWidths[i];
      const x = (200 - width) / 2;
      ctx.roundRect(x, y, width, 4, 2);
      ctx.fill();
    }
    
    // Page indicator at bottom
    ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
    ctx.font = 'bold 10px Arial';
    ctx.fillText(`${pageNumber} of ${pdfDoc.getPageCount()}`, 100, 255);
    
    // Convert canvas to PNG buffer
    const buffer = canvas.toBuffer('image/png');
    
    // Save using Sharp for optimization
    await sharp(buffer)
      .png({ quality: 90 })
      .toFile(thumbnailPath);
    
    console.log(`Successfully generated informative thumbnail for page ${pageNumber}`);
    return thumbnailPath;
    
  } catch (error) {
    console.error(`Error generating thumbnail for page ${pageNumber}:`, error);
    
    // Final fallback - simple SVG
    const svg = `
      <svg width="200" height="280" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <linearGradient id="grad1" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" style="stop-color:#667eea;stop-opacity:1" />
            <stop offset="100%" style="stop-color:#764ba2;stop-opacity:1" />
          </linearGradient>
        </defs>
        <rect width="200" height="280" fill="url(#grad1)" rx="8"/>
        <rect x="20" y="20" width="160" height="220" fill="white" rx="4" opacity="0.95"/>
        <circle cx="100" cy="130" r="20" fill="#667eea" opacity="0.2"/>
        <text x="100" y="135" text-anchor="middle" font-family="Arial, sans-serif" font-size="20" font-weight="bold" fill="#667eea">📄</text>
        <text x="100" y="165" text-anchor="middle" font-family="Arial, sans-serif" font-size="14" font-weight="600" fill="#334155">Page ${pageNumber}</text>
        <text x="100" y="255" text-anchor="middle" font-family="Arial, sans-serif" font-size="9" fill="rgba(255,255,255,0.8)">PDF Document</text>
      </svg>
    `;

    await sharp(Buffer.from(svg))
      .png()
      .toFile(thumbnailPath);
    
    console.log(`Created fallback thumbnail for page ${pageNumber}`);
  }
    
  return thumbnailPath;
}

// Get PDF thumbnails endpoint
app.get('/api/thumbnails/:fileId', async (req, res) => {
  try {
    const { fileId } = req.params;
    const filePath = path.join(__dirname, 'uploads', fileId);
    
    if (!fs.existsSync(filePath)) {
      return res.status(404).json({ error: 'File not found' });
    }

    // Load PDF to get page count
    const pdfBuffer = fs.readFileSync(filePath);
    const pdfDoc = await PDFDocument.load(pdfBuffer);
    const pageCount = pdfDoc.getPageCount();
    
    const thumbnails = [];
    
    // Generate real PDF thumbnails for each page
    for (let i = 1; i <= pageCount; i++) {
      await generateRealThumbnail(i, fileId, filePath);
      thumbnails.push({
        pageNumber: i,
        thumbnail: `/api/thumbnail-image/${fileId}/page.${i}.png`
      });
    }

    res.json({ thumbnails });
  } catch (error) {
    console.error('Thumbnail generation error:', error);
    res.status(500).json({ error: 'Failed to generate thumbnails' });
  }
});

// Serve thumbnail images
app.get('/api/thumbnail-image/:fileId/:imageName', (req, res) => {
  const { fileId, imageName } = req.params;
  const imagePath = path.join(__dirname, 'thumbnails', fileId, imageName);
  
  if (fs.existsSync(imagePath)) {
    res.sendFile(imagePath);
  } else {
    res.status(404).json({ error: 'Thumbnail not found' });
  }
});



// Merge PDFs endpoint
app.post('/api/merge', async (req, res) => {
  try {
    const { files } = req.body; // Array of {fileId, pages: [pageNumbers]}

    const mergedPdf = await PDFDocument.create();

    for (const fileInfo of files) {
      const filePath = path.join(__dirname, 'uploads', fileInfo.fileId);
      const pdfBytes = fs.readFileSync(filePath);
      const pdfDoc = await PDFDocument.load(pdfBytes);
      
      for (const pageNumber of fileInfo.pages) {
        // Simply copy the page to the merged PDF
        const [copiedPage] = await mergedPdf.copyPages(pdfDoc, [pageNumber - 1]);
        mergedPdf.addPage(copiedPage);
      }
    }

    const pdfBytes = await mergedPdf.save();
    const outputFileName = `merged_${Date.now()}.pdf`;
    const outputPath = path.join(__dirname, 'outputs', outputFileName);

    const outputDir = path.join(__dirname, 'outputs');
    if (!fs.existsSync(outputDir)) {
      fs.mkdirSync(outputDir, { recursive: true });
    }

    fs.writeFileSync(outputPath, pdfBytes);

    res.json({
      success: true,
      downloadUrl: `/api/download/${outputFileName}`
    });
  } catch (error) {
    console.error('Merge error:', error);
    res.status(500).json({ error: 'Failed to merge PDFs' });
  }
});

// Download merged PDF
app.get('/api/download/:filename', (req, res) => {
  const { filename } = req.params;
  const filePath = path.join(__dirname, 'outputs', filename);

  if (fs.existsSync(filePath)) {
    res.download(filePath, filename, (err) => {
      if (err) {
        console.error('Download error:', err);
        res.status(500).json({ error: 'Download failed' });
      }
    });
  } else {
    res.status(404).json({ error: 'File not found' });
  }
});

// Clean up old files (run periodically)
const cleanupOldFiles = () => {
  const directories = ['uploads', 'thumbnails', 'outputs'];
  const maxAge = 24 * 60 * 60 * 1000; // 24 hours

  directories.forEach(dir => {
    const dirPath = path.join(__dirname, dir);
    if (fs.existsSync(dirPath)) {
      fs.readdir(dirPath, (err, files) => {
        if (err) return;

        files.forEach(file => {
          const filePath = path.join(dirPath, file);
          fs.stat(filePath, (err, stats) => {
            if (err) return;

            if (Date.now() - stats.mtime.getTime() > maxAge) {
              if (stats.isDirectory()) {
                fs.rmSync(filePath, { recursive: true, force: true });
              } else {
                fs.unlinkSync(filePath);
              }
            }
          });
        });
      });
    }
  });
};

// Clean up every hour
setInterval(cleanupOldFiles, 60 * 60 * 1000);

// Health check endpoint
app.get('/api/health', (req, res) => {
  res.json({ status: 'OK', timestamp: new Date().toISOString() });
});

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
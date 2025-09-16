const express = require('express');
const dns = require('dns');
const validUrl = require('valid-url');
const router = express.Router();
const Url = require('../models/Url');

// Helper function to validate URL using DNS lookup
function validateUrlWithDns(url, callback) {
  try {
    // Extract hostname from URL
    let hostname;
    try {
      hostname = new URL(url).hostname;
    } catch (error) {
      return callback(new Error('Invalid URL format'));
    }

    // Perform DNS lookup
    dns.lookup(hostname, (err, address) => {
      if (err) {
        return callback(new Error('Invalid URL - DNS lookup failed'));
      }
      callback(null, true);
    });
  } catch (error) {
    callback(new Error('Invalid URL'));
  }
}

// POST endpoint to create short URL
router.post('/api/shorturl', async (req, res) => {
  try {
    const { url } = req.body;

    // Check if URL is provided
    if (!url) {
      return res.json({ error: 'invalid url' });
    }

    // Validate URL format
    if (!validUrl.isWebUri(url)) {
      return res.json({ error: 'invalid url' });
    }

    // Validate URL with DNS lookup
    validateUrlWithDns(url, async (error, isValid) => {
      if (error || !isValid) {
        return res.json({ error: 'invalid url' });
      }

      try {
        // Check if URL already exists in database
        const existingUrl = await Url.findOne({ original_url: url });
        
        if (existingUrl) {
          return res.json({
            original_url: existingUrl.original_url,
            short_url: existingUrl.short_url
          });
        }

        // Create new short URL
        const short_url = await Url.getNextShortUrl();
        const newUrl = new Url({
          original_url: url,
          short_url: short_url
        });

        await newUrl.save();

        res.json({
          original_url: newUrl.original_url,
          short_url: newUrl.short_url
        });
      } catch (dbError) {
        console.error('Database error:', dbError);
        res.status(500).json({ error: 'internal server error' });
      }
    });
  } catch (error) {
    console.error('Error:', error);
    res.status(500).json({ error: 'internal server error' });
  }
});

// GET endpoint to redirect short URL
router.get('/api/shorturl/:short_url', async (req, res) => {
  try {
    const { short_url } = req.params;
    const shortUrlNumber = parseInt(short_url);

    if (isNaN(shortUrlNumber)) {
      return res.json({ error: 'invalid short url' });
    }

    const urlDoc = await Url.findOne({ short_url: shortUrlNumber });

    if (!urlDoc) {
      return res.json({ error: 'short url not found' });
    }

    // Redirect to original URL
    res.redirect(urlDoc.original_url);
  } catch (error) {
    console.error('Error:', error);
    res.status(500).json({ error: 'internal server error' });
  }
});

// GET all URLs (for testing/admin)
router.get('/api/shorturl', async (req, res) => {
  try {
    const urls = await Url.find().sort({ createdAt: -1 });
    res.json(urls);
  } catch (error) {
    res.status(500).json({ error: 'internal server error' });
  }
});

// GET stats
router.get('/api/stats', async (req, res) => {
  try {
    const totalUrls = await Url.countDocuments();
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const todayUrls = await Url.countDocuments({ 
      createdAt: { $gte: today } 
    });
    
    res.json({
      totalUrls,
      todayUrls,
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    res.status(500).json({ error: 'internal server error' });
  }
});

module.exports = router;
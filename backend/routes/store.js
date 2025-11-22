const express = require('express');
const path = require('path');
const fs = require('fs');
const db = require('../config/db');
const router = express.Router();

// Get all store items with categories
router.get('/items', (req, res) => {
  try {
    console.log('Store items request received');
    
    // Use the simplest possible query first
    const query = 'SELECT * FROM projects ORDER BY created_at DESC';
    
    console.log('Executing simple store query:', query);

    db.all(query, (err, items) => {
      if (err) {
        console.error('Error fetching store items:', err);
        return res.status(500).json({ message: 'Error fetching store items' });
      }

      console.log(`Successfully fetched ${items.length} store items`);
      
      // Transform the data to match expected format
      const transformedItems = items.map(item => ({
        ...item,
        category_name: item.category || 'template',
        category_icon: '📁'
      }));
      
      res.json(transformedItems);
    });
  } catch (error) {
    console.error('Store items error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Get store categories
router.get('/categories', (req, res) => {
  try {
    db.all('SELECT * FROM categories ORDER BY name', (err, categories) => {
      if (err) {
        console.error('Error fetching categories:', err);
        return res.status(500).json({ message: 'Error fetching categories' });
      }

      res.json(categories);
    });
  } catch (error) {
    console.error('Categories error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Get single store item
router.get('/item/:id', (req, res) => {
  try {
    const { id } = req.params;
    
    db.get(`
      SELECT p.*, c.name as category_name, c.icon as category_icon 
      FROM projects p 
      LEFT JOIN categories c ON p.category = c.name 
      WHERE p.id = ?
    `, [id], (err, item) => {
      if (err) {
        console.error('Error fetching item:', err);
        return res.status(500).json({ message: 'Error fetching item' });
      }

      if (!item) {
        return res.status(404).json({ message: 'Item not found' });
      }

      res.json(item);
    });
  } catch (error) {
    console.error('Store item error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Download item (free or paid)
router.post('/download/:id', authenticateToken, (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user.userId;
    const userAgent = req.headers['user-agent'];
    const ipAddress = req.ip || req.connection.remoteAddress;

    // Get item details
    db.get('SELECT * FROM projects WHERE id = ?', [id], (err, item) => {
      if (err) {
        return res.status(500).json({ message: 'Database error' });
      }

      if (!item) {
        return res.status(404).json({ message: 'Item not found' });
      }

      // Check if user has already purchased this item (if it's paid)
      if (!item.is_free) {
        db.get('SELECT * FROM purchases WHERE user_id = ? AND project_id = ? AND payment_status = "completed"', 
          [userId, id], (err, purchase) => {
          if (err) {
            return res.status(500).json({ message: 'Database error' });
          }

          if (!purchase) {
            return res.status(403).json({ 
              message: 'This item requires purchase before download' 
            });
          }
        });
      }

      // Check if file exists
      const filePath = path.join(__dirname, '..', item.file_path);
      if (!fs.existsSync(filePath)) {
        return res.status(404).json({ message: 'File not found' });
      }

      // Record download
      db.run('INSERT INTO downloads (user_id, project_id, download_type, ip_address, user_agent) VALUES (?, ?, ?, ?, ?)', 
        [userId, id, item.is_free ? 'free' : 'paid', ipAddress, userAgent], function(err) {
        if (err) {
          console.error('Error recording download:', err);
        }
      });

      // Update download count
      db.run('UPDATE projects SET download_count = download_count + 1 WHERE id = ?', [id]);

      // Send file for download
      res.download(filePath, path.basename(item.file_path), (err) => {
        if (err) {
          console.error('Download error:', err);
        }
      });
    });

  } catch (error) {
    console.error('Download error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Purchase item
router.post('/purchase/:id', authenticateToken, async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user.userId;
    const { paymentMethodId } = req.body;

    // Get item details
    db.get('SELECT * FROM projects WHERE id = ?', [id], (err, item) => {
      if (err) {
        return res.status(500).json({ message: 'Database error' });
      }

      if (!item) {
        return res.status(404).json({ message: 'Item not found' });
      }

      if (item.is_free) {
        return res.status(400).json({ message: 'This item is free' });
      }

      // Check if already purchased
      db.get('SELECT * FROM purchases WHERE user_id = ? AND project_id = ? AND payment_status = "completed"', 
        [userId, id], (err, existingPurchase) => {
        if (err) {
          return res.status(500).json({ message: 'Database error' });
        }

        if (existingPurchase) {
          return res.status(400).json({ message: 'Item already purchased' });
        }

        // Here you would integrate with Stripe for payment processing
        // For now, we'll simulate a successful payment
        
        // Record purchase
        db.run('INSERT INTO purchases (user_id, project_id, amount, payment_status, stripe_payment_id) VALUES (?, ?, ?, ?, ?)', 
          [userId, id, item.price, 'completed', 'simulated_payment_' + Date.now()], function(err) {
          if (err) {
            return res.status(500).json({ message: 'Error recording purchase' });
          }

          res.json({ 
            message: 'Purchase successful! You can now download this item.',
            purchaseId: this.lastID
          });
        });
      });
    });

  } catch (error) {
    console.error('Purchase error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Get user's purchased items
router.get('/my-purchases', authenticateToken, (req, res) => {
  try {
    const userId = req.user.userId;

    db.all(`
      SELECT p.*, pu.amount, pu.payment_status, pu.created_at as purchase_date
      FROM purchases pu
      JOIN projects p ON pu.project_id = p.id
      WHERE pu.user_id = ? AND pu.payment_status = 'completed'
      ORDER BY pu.created_at DESC
    `, [userId], (err, purchases) => {
      if (err) {
        console.error('Error fetching purchases:', err);
        return res.status(500).json({ message: 'Error fetching purchases' });
      }

      res.json(purchases);
    });
  } catch (error) {
    console.error('My purchases error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Get user's download history
router.get('/my-downloads', authenticateToken, (req, res) => {
  try {
    const userId = req.user.userId;

    db.all(`
      SELECT p.*, d.download_type, d.created_at as download_date
      FROM downloads d
      JOIN projects p ON d.project_id = p.id
      WHERE d.user_id = ?
      ORDER BY d.created_at DESC
    `, [userId], (err, downloads) => {
      if (err) {
        console.error('Error fetching downloads:', err);
        return res.status(500).json({ message: 'Error fetching downloads' });
      }

      res.json(downloads);
    });
  } catch (error) {
    console.error('My downloads error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Middleware to authenticate JWT token
function authenticateToken(req, res, next) {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    return res.status(401).json({ message: 'Access token required' });
  }

  const jwt = require('jsonwebtoken');
  jwt.verify(token, process.env.JWT_SECRET || 'your-secret-key', (err, user) => {
    if (err) {
      return res.status(403).json({ message: 'Invalid or expired token' });
    }
    req.user = user;
    next();
  });
}

module.exports = router;

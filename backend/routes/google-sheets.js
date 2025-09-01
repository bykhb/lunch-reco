const express = require('express');
const router = express.Router();
const db = require('../config/database');
const fetch = (...args) => import('node-fetch').then(({default: fetch}) => fetch(...args));

// Google Sheets API integration
class GoogleSheetsService {
    constructor() {
        this.apiKey = process.env.GOOGLE_SHEETS_API_KEY || '';
        this.isAvailable = !!this.apiKey;
    }

    async loadSheetData(spreadsheetId, range = 'A:D') {
        if (!this.isAvailable) {
            throw new Error('Google Sheets API key not configured');
        }

        try {
            // Encode the range to handle sheet names with special characters
            const encodedRange = encodeURIComponent(range);
            const url = `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${encodedRange}?key=${this.apiKey}`;
            
            console.log(`📊 Fetching from: ${url}`);
            const response = await fetch(url);
            
            if (!response.ok) {
                const errorData = await response.json().catch(() => ({}));
                throw new Error(`Google Sheets API error: ${response.status} - ${errorData.error?.message || response.statusText}`);
            }

            const data = await response.json();
            return this.parseSheetData(data.values);

        } catch (error) {
            console.error('Google Sheets API Error:', error);
            throw error;
        }
    }

    parseSheetData(values) {
        if (!values || values.length === 0) {
            return [];
        }

        console.log(`📊 Raw sheet data:`, JSON.stringify(values.slice(0, 10), null, 2));

        const meals = [];
        
        // Find header row (look for row containing '날짜', '요일', '이름', '식당')
        let headerRowIndex = -1;
        let headers = [];
        
        for (let i = 0; i < values.length; i++) {
            const row = values[i];
            if (row && row.some(cell => cell && cell.includes('날짜'))) {
                headerRowIndex = i;
                headers = row;
                break;
            }
        }

        if (headerRowIndex === -1) {
            console.log('❌ No header row found with expected Korean headers');
            return [];
        }

        console.log(`📊 Found header row at index ${headerRowIndex}:`, headers);
        
        // Find column indices
        const dateCol = this.findColumnIndex(headers, ['날짜', 'date', '날자']);
        const dayCol = this.findColumnIndex(headers, ['요일', 'day', '요일']);
        const nameCol = this.findColumnIndex(headers, ['이름', 'name', '사람']);
        const dishCol = this.findColumnIndex(headers, ['식당', 'dish', 'restaurant', '메뉴', '음식']);

        console.log(`📊 Found columns - Date: ${dateCol}, Day: ${dayCol}, Name: ${nameCol}, Dish: ${dishCol}`);

        if (dateCol === -1 || dayCol === -1 || nameCol === -1 || dishCol === -1) {
            console.log('❌ Required columns not found');
            return [];
        }

        // Process data rows (start from after header row)
        for (let i = headerRowIndex + 1; i < values.length; i++) {
            const row = values[i];
            
            if (row && row.length > Math.max(dateCol, dayCol, nameCol, dishCol)) {
                const date = this.normalizeDate(row[dateCol]?.trim());
                const day = row[dayCol]?.trim();
                const name = row[nameCol]?.trim();
                const dish = row[dishCol]?.trim();

                console.log(`📝 Processing row ${i}:`, { date, day, name, dish });

                if (date && day && name && dish) {
                    meals.push({
                        date: date,
                        day: day,
                        name: name,
                        dish: dish,
                        dateObj: new Date(date),
                        source: 'google-sheets'
                    });
                }
            }
        }

        console.log(`✅ Parsed ${meals.length} meals from sheet`);
        return meals;
    }

    findColumnIndex(headers, possibleNames) {
        for (let i = 0; i < headers.length; i++) {
            const header = headers[i]?.toLowerCase() || '';
            for (const name of possibleNames) {
                if (header.includes(name.toLowerCase())) {
                    return i;
                }
            }
        }
        return -1;
    }

    normalizeDate(dateStr) {
        if (!dateStr) return null;

        // Handle MM.DD format
        if (dateStr.match(/^\d{2}\.\d{2}$/)) {
            return `2024-${dateStr.replace('.', '-')}`;
        }

        // Handle MM/DD format
        if (dateStr.match(/^\d{1,2}\/\d{1,2}$/)) {
            const [month, day] = dateStr.split('/');
            return `2024-${month.padStart(2, '0')}-${day.padStart(2, '0')}`;
        }

        // Handle YYYY-MM-DD format (already correct)
        if (dateStr.match(/^\d{4}-\d{2}-\d{2}$/)) {
            return dateStr;
        }

        // Try parsing as date and reformatting
        try {
            const parsed = new Date(dateStr);
            if (!isNaN(parsed.getTime())) {
                return parsed.toISOString().split('T')[0];
            }
        } catch (e) {
            console.warn('Could not parse date:', dateStr);
        }

        return null;
    }

    extractSpreadsheetId(url) {
        // Extract spreadsheet ID from Google Sheets URL
        const match = url.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
        return match ? match[1] : url; // Return as-is if not a URL (assume it's already an ID)
    }
}

const sheetsService = new GoogleSheetsService();

// POST /api/google-sheets/import
router.post('/import', async (req, res) => {
    try {
        const { url, range = 'A:D' } = req.body;

        if (!url) {
            return res.status(400).json({
                success: false,
                error: 'Google Sheets URL is required'
            });
        }

        if (!sheetsService.isAvailable) {
            return res.status(500).json({
                success: false,
                error: 'Google Sheets API key not configured'
            });
        }

        // Extract spreadsheet ID
        const spreadsheetId = sheetsService.extractSpreadsheetId(url);
        console.log(`📋 Importing from spreadsheet: ${spreadsheetId}`);

        // Load data from Google Sheets
        const meals = await sheetsService.loadSheetData(spreadsheetId, range);

        if (meals.length === 0) {
            return res.status(400).json({
                success: false,
                error: 'No valid meal data found in the sheet'
            });
        }

        console.log(`📊 Parsed ${meals.length} meals from Google Sheets`);

        // Clear existing data and insert new data
        await db.run('DELETE FROM meals');
        
        // Insert meals into database
        let insertedCount = 0;
        for (const meal of meals) {
            try {
                await db.run(`
                    INSERT INTO meals (date, day_of_week, user_name, restaurant_name, restaurant_category, notes)
                    VALUES (?, ?, ?, ?, ?, ?)
                `, [
                    meal.date,
                    meal.day,
                    meal.name,
                    meal.dish,
                    'Unknown', // category - can be enhanced later
                    `Imported from Google Sheets`
                ]);
                insertedCount++;
            } catch (err) {
                console.warn('Failed to insert meal:', meal, err.message);
            }
        }

        // Update users table
        const uniqueUsers = [...new Set(meals.map(m => m.name))];
        for (const userName of uniqueUsers) {
            try {
                await db.run(`
                    INSERT OR IGNORE INTO users (name)
                    VALUES (?)
                `, [userName]);
            } catch (err) {
                console.warn('Failed to insert user:', userName, err.message);
            }
        }

        console.log(`✅ Successfully imported ${insertedCount} meals from Google Sheets`);

        res.json({
            success: true,
            message: `Successfully imported ${insertedCount} meals from Google Sheets`,
            data: {
                totalMeals: insertedCount,
                users: uniqueUsers,
                dateRange: {
                    start: Math.min(...meals.map(m => m.dateObj.getTime())),
                    end: Math.max(...meals.map(m => m.dateObj.getTime()))
                }
            }
        });

    } catch (error) {
        console.error('Google Sheets import error:', error);
        
        let errorMessage = 'Failed to import from Google Sheets';
        if (error.message.includes('API error: 403')) {
            errorMessage = 'Sheet is not publicly accessible. Please make sure to share it with "Anyone with the link can view"';
        } else if (error.message.includes('API error: 404')) {
            errorMessage = 'Sheet not found. Please check the URL';
        } else if (error.message.includes('API key not configured')) {
            errorMessage = 'Google Sheets API key not configured';
        }

        res.status(500).json({
            success: false,
            error: errorMessage,
            details: error.message
        });
    }
});

// GET /api/google-sheets/status
router.get('/status', (req, res) => {
    res.json({
        success: true,
        data: {
            available: sheetsService.isAvailable,
            configured: !!process.env.GOOGLE_SHEETS_API_KEY
        }
    });
});

// POST /api/google-sheets/test
router.post('/test', async (req, res) => {
    try {
        const { url } = req.body;

        if (!url) {
            return res.status(400).json({
                success: false,
                error: 'Google Sheets URL is required'
            });
        }

        if (!sheetsService.isAvailable) {
            return res.status(500).json({
                success: false,
                error: 'Google Sheets API key not configured'
            });
        }

        const spreadsheetId = sheetsService.extractSpreadsheetId(url);
        
        // Test access by loading just the header row
        const testData = await sheetsService.loadSheetData(spreadsheetId, 'A1:D10');
        
        res.json({
            success: true,
            message: 'Sheet is accessible',
            data: {
                spreadsheetId,
                previewRows: testData.slice(0, 3),
                totalRows: testData.length
            }
        });

    } catch (error) {
        console.error('Google Sheets test error:', error);
        
        let errorMessage = 'Failed to access Google Sheets';
        if (error.message.includes('API error: 403')) {
            errorMessage = 'Sheet is not publicly accessible';
        } else if (error.message.includes('API error: 404')) {
            errorMessage = 'Sheet not found';
        }

        res.status(500).json({
            success: false,
            error: errorMessage
        });
    }
});

module.exports = router;

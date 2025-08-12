const express = require('express');
const puppeteer = require('puppeteer');
const axios = require('axios');

const app = express();
const PORT = process.env.PORT || 3000;

// Self-ping every 10 minutes to keep Render awake
if (process.env.RENDER_EXTERNAL_URL) {
    setInterval(() => {
        axios.get(process.env.RENDER_EXTERNAL_URL)
            .then(() => console.log("Pinged self to stay awake"))
            .catch(err => console.error("Ping error:", err.message));
    }, 10 * 60 * 1000);
}

app.get('/', (req, res) => {
    res.json({ status: 'Google Maps Scraper API is running' });
});

app.get('/scrape', async (req, res) => {
    const query = req.query.query;
    if (!query) {
        return res.status(400).json({ error: 'Missing query parameter' });
    }

    try {
        const browser = await puppeteer.launch({
            headless: true,
            args: ['--no-sandbox', '--disable-setuid-sandbox']
        });
        const page = await browser.newPage();
        await page.goto(`https://www.google.com/maps/search/${encodeURIComponent(query)}`, {
            waitUntil: 'networkidle2'
        });

        await page.waitForTimeout(3000);

        const data = await page.evaluate(() => {
            let results = [];
            document.querySelectorAll('.Nv2PK').forEach(el => {
                const name = el.querySelector('.qBF1Pd')?.textContent || null;
                const category = el.querySelector('.W4Efsd')?.textContent || null;
                const address = el.querySelector('.rllt__details div')?.textContent || null;
                const rating = el.querySelector('.MW4etd')?.textContent || null;
                results.push({ name, category, address, rating });
            });
            return results;
        });

        await browser.close();
        res.json({ query, results: data });

    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Scraping failed', details: err.message });
    }
});

app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
});

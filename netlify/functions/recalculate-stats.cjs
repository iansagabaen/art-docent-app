/**
 * Netlify Function: Recalculate Art Docent Stats
 *
 * Fetches the Google Sheet CSV, parses lesson data, and generates
 * stats JSON with tier structure (3+ times, 2 times, 1 time).
 *
 * Environment variables needed:
 * - GOOGLE_SHEET_ID: Published Google Sheet ID
 * - GOOGLE_SHEET_GID: Sheet tab ID (default 0)
 * - GITHUB_TOKEN: For committing stats updates (optional)
 * - GITHUB_REPO: Repo in format "owner/repo" (optional)
 */

const https = require('https');
const { parse } = require('csv-parse/sync');
const fs = require('fs');
const path = require('path');

// Configuration
const SHEET_ID = process.env.GOOGLE_SHEET_ID || '2PACX-1vQj04ZOaev6TJ1MTMeEphGMNps96WhCnB29JpzUGx1cr3wJjWCsGC2x5cVMDier6PXQNkZzIA_DlmmJ';
const SHEET_GID = process.env.GOOGLE_SHEET_GID || '0';
const LESSON_COLUMN = process.env.LESSON_COLUMN || 'Lesson'; // Column header name
const STATS_FILE = process.env.STATS_FILE || 'data/stats.json';

const MAX_REDIRECTS = 5;

// Only follow redirects to Google's own hosts (docs.google.com publishes the sheet, then
// redirects to a *.googleusercontent.com host that serves the CSV).
function isAllowedHost(hostname) {
  return hostname === 'docs.google.com' ||
    hostname === 'googleusercontent.com' ||
    hostname.endsWith('.googleusercontent.com');
}

/**
 * GET a URL as text, following up to MAX_REDIRECTS redirects to allowed Google hosts.
 */
function getText(url, redirectsLeft) {
  return new Promise((resolve, reject) => {
    let parsed;
    try {
      parsed = new URL(url);
    } catch (err) {
      return reject(new Error(`Sheet fetch bad URL: ${url}`));
    }
    if (parsed.protocol !== 'https:' || !isAllowedHost(parsed.hostname)) {
      return reject(new Error(`Sheet fetch refused host: ${parsed.hostname}`));
    }

    https.get(parsed, (res) => {
      // Follow redirects (Google answers the published URL with a 307)
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
        res.resume();
        if (redirectsLeft <= 0) {
          return reject(new Error('Sheet fetch failed: too many redirects'));
        }
        return resolve(getText(new URL(res.headers.location, parsed).toString(), redirectsLeft - 1));
      }

      if (res.statusCode !== 200) {
        res.resume();
        return reject(new Error(`Sheet fetch failed: ${res.statusCode}`));
      }

      res.setEncoding('utf8');
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => resolve(data));
    }).on('error', reject);
  });
}

/**
 * Fetch Google Sheet CSV from published URL
 */
async function fetchSheetCSV() {
  // Google answers gid=0 with HTTP 400 for this sheet (its first tab is not gid 0), so only send
  // a gid when one other than the default "0" is configured; without it Google serves the first
  // published tab, which is the same CSV the web app (src/App.jsx) reads.
  const gidParam = SHEET_GID && SHEET_GID !== '0' ? `&gid=${SHEET_GID}` : '';
  const url = `https://docs.google.com/spreadsheets/d/e/${SHEET_ID}/pub?output=csv${gidParam}`;
  return getText(url, MAX_REDIRECTS);
}

/**
 * Parse CSV and extract lessons
 */
function parseSheetData(csvData) {
  try {
    const records = parse(csvData, {
      columns: true,
      skip_empty_lines: true,
    });

    return records;
  } catch (error) {
    console.error('CSV Parse Error:', error);
    throw new Error('Failed to parse sheet CSV');
  }
}

/**
 * Calculate stats from lesson data
 */
function calculateStats(records) {
  const lessonCounts = {};
  let totalEntries = 0;

  // Count each lesson occurrence
  records.forEach(record => {
    // Try multiple possible column names
    const lesson = record[LESSON_COLUMN] ||
                  record.Lesson ||
                  record.lesson ||
                  record['Lesson Type'];

    if (lesson && lesson.trim()) {
      const cleanLesson = lesson.trim();
      lessonCounts[cleanLesson] = (lessonCounts[cleanLesson] || 0) + 1;
      totalEntries++;
    }
  });

  // Group into tiers
  const stats = {
    lastUpdated: new Date().toISOString(),
    totalEntries,
    lessons: {
      qualified: [],        // 3+ times
      potential: [],        // 2 times
      single: [],          // 1 time
    },
    byLesson: lessonCounts,
  };

  // Sort lessons into tiers
  Object.entries(lessonCounts).forEach(([lesson, count]) => {
    const item = { lesson, count };

    if (count >= 3) {
      stats.lessons.qualified.push(item);
    } else if (count === 2) {
      stats.lessons.potential.push(item);
    } else {
      stats.lessons.single.push(item);
    }
  });

  // Sort each tier by count (descending)
  stats.lessons.qualified.sort((a, b) => b.count - a.count);
  stats.lessons.potential.sort((a, b) => b.count - a.count);
  stats.lessons.single.sort((a, b) => b.count - a.count);

  return stats;
}

/**
 * Update local stats file (for local preview/testing)
 */
function updateLocalStats(stats) {
  try {
    const dir = path.dirname(STATS_FILE);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(STATS_FILE, JSON.stringify(stats, null, 2));
    console.log(`Stats updated locally: ${STATS_FILE}`);
  } catch (error) {
    console.warn('Local stats update skipped:', error.message);
  }
}

/**
 * Commit stats to GitHub (optional)
 */
async function commitToGitHub(stats) {
  if (!process.env.GITHUB_TOKEN || !process.env.GITHUB_REPO) {
    console.log('GitHub commit skipped (no credentials)');
    return null;
  }

  // This would require implementing GitHub API calls
  // For now, return a placeholder
  console.log('GitHub integration not yet implemented');
  return null;
}

/**
 * Main handler function
 */
exports.handler = async (event, context) => {
  try {
    console.log('Fetching Google Sheet...');
    const csvData = await fetchSheetCSV();

    console.log('Parsing sheet data...');
    const records = parseSheetData(csvData);

    console.log(`Found ${records.length} entries`);
    const stats = calculateStats(records);

    console.log('Updating stats...');
    updateLocalStats(stats);
    await commitToGitHub(stats);

    return {
      statusCode: 200,
      body: JSON.stringify({
        success: true,
        message: 'Stats recalculated successfully',
        stats,
      }),
    };
  } catch (error) {
    console.error('Error:', error);
    return {
      statusCode: 500,
      body: JSON.stringify({
        success: false,
        error: error.message,
      }),
    };
  }
};

/**
 * Webhook handler for Google Apps Script
 */
exports.webhookHandler = async (event, context) => {
  if (event.httpMethod !== 'POST') {
    return { statusCode: 405, body: 'Method not allowed' };
  }

  return exports.handler(event, context);
};
